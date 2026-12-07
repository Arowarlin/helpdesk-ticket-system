<?php

namespace App\Services;

use App\Enums\SlaStatus;
use App\Enums\TicketPriority;
use App\Enums\TicketStatus;
use App\Models\SlaPolicy;
use App\Models\Ticket;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

class SlaService
{
    /**
     * How much of the resolution window may remain before a ticket is "at risk".
     */
    private const AT_RISK_THRESHOLD = 0.2;

    /**
     * Assign response and resolution deadlines from the active policy for the
     * ticket priority. Deadlines are measured in calendar minutes from the
     * moment the ticket was created. No active policy means no SLA.
     */
    public function applyPolicy(Ticket $ticket): void
    {
        $policy = SlaPolicy::query()
            ->where('priority', $ticket->priority)
            ->where('is_active', true)
            ->first();

        if (! $policy) {
            $ticket->response_due_at = null;
            $ticket->resolution_due_at = null;
            $ticket->sla_status = SlaStatus::OnTrack;

            return;
        }

        $createdAt = $ticket->created_at instanceof CarbonInterface
            ? $ticket->created_at
            : Carbon::now();

        $ticket->response_due_at = $createdAt->copy()->addMinutes($policy->response_minutes);
        $ticket->resolution_due_at = $createdAt->copy()->addMinutes($policy->resolution_minutes);
        $ticket->sla_status = $this->evaluate($ticket);
    }

    /**
     * Evaluate the resolution SLA as of now (or a supplied moment).
     */
    public function evaluate(Ticket $ticket, ?CarbonInterface $now = null): SlaStatus
    {
        if (! $ticket->resolution_due_at) {
            return SlaStatus::OnTrack;
        }

        if ($ticket->resolved_at) {
            return $ticket->resolved_at->lessThanOrEqualTo($ticket->resolution_due_at)
                ? SlaStatus::Met
                : SlaStatus::Breached;
        }

        $now ??= Carbon::now();

        if ($now->greaterThan($ticket->resolution_due_at)) {
            return SlaStatus::Breached;
        }

        if ($this->isAtRisk($ticket, $now)) {
            return SlaStatus::AtRisk;
        }

        return SlaStatus::OnTrack;
    }

    public function evaluateResponse(Ticket $ticket, ?CarbonInterface $now = null): SlaStatus
    {
        if (! $ticket->response_due_at) {
            return SlaStatus::OnTrack;
        }

        if ($ticket->first_responded_at) {
            return $ticket->first_responded_at->lessThanOrEqualTo($ticket->response_due_at)
                ? SlaStatus::Met
                : SlaStatus::Breached;
        }

        $now ??= Carbon::now();

        if ($now->greaterThan($ticket->response_due_at)) {
            return SlaStatus::Breached;
        }

        if ($this->isAtRisk($ticket, $now, $ticket->response_due_at)) {
            return SlaStatus::AtRisk;
        }

        return SlaStatus::OnTrack;
    }

    /**
     * Persist the current resolution SLA status of a ticket.
     */
    public function refresh(Ticket $ticket): Ticket
    {
        $status = $this->evaluate($ticket);

        if ($ticket->sla_status !== $status) {
            $ticket->sla_status = $status;
            $ticket->saveQuietly();
        }

        return $ticket;
    }

    /**
     * Refresh every unresolved ticket. Invoked by the scheduler so that
     * stored SLA statuses (used for filtering and the dashboard) stay current.
     */
    public function refreshActive(): int
    {
        $updated = 0;

        Ticket::query()
            ->whereNull('resolved_at')
            ->whereIn('status', [TicketStatus::Open, TicketStatus::InProgress, TicketStatus::Pending])
            ->whereNotNull('resolution_due_at')
            ->select(['id', 'status', 'sla_status', 'created_at', 'resolved_at', 'resolution_due_at'])
            ->chunkById(200, function ($tickets) use (&$updated): void {
                foreach ($tickets as $ticket) {
                    $status = $this->evaluate($ticket);

                    if ($ticket->sla_status !== $status) {
                        Ticket::whereKey($ticket->id)->update(['sla_status' => $status->value]);
                    }

                    $updated++;
                }
            });

        return $updated;
    }

    /**
     * Recalculate deadlines for unresolved tickets of a priority after its
     * policy has been changed.
     */
    public function recalculateForPriority(TicketPriority $priority): void
    {
        Ticket::query()
            ->where('priority', $priority)
            ->whereNull('resolved_at')
            ->chunkById(200, function ($tickets): void {
                foreach ($tickets as $ticket) {
                    $this->applyPolicy($ticket);
                    $ticket->saveQuietly();
                }
            });
    }

    /**
     * Shape the SLA data exposed by the API.
     *
     * @return array<string, mixed>
     */
    public function summary(Ticket $ticket): array
    {
        $now = Carbon::now();
        $resolutionReference = $ticket->resolved_at ?? $now;
        $responseReference = $ticket->first_responded_at ?? $now;

        return [
            'status' => $this->evaluate($ticket, $now)->value,
            'response_status' => $this->evaluateResponse($ticket, $now)->value,
            'response_due_at' => $ticket->response_due_at?->toIso8601String(),
            'resolution_due_at' => $ticket->resolution_due_at?->toIso8601String(),
            'response_remaining_minutes' => $this->remainingMinutes($responseReference, $ticket->response_due_at),
            'resolution_remaining_minutes' => $this->remainingMinutes($resolutionReference, $ticket->resolution_due_at),
            'resolution_target_minutes' => $this->targetMinutes($ticket, $ticket->resolution_due_at),
            'response_target_minutes' => $this->targetMinutes($ticket, $ticket->response_due_at),
        ];
    }

    private function isAtRisk(Ticket $ticket, CarbonInterface $now, ?CarbonInterface $dueAt = null): bool
    {
        $dueAt ??= $ticket->resolution_due_at;

        if (! $dueAt || ! $ticket->created_at) {
            return false;
        }

        $window = $dueAt->getTimestamp() - $ticket->created_at->getTimestamp();

        if ($window <= 0) {
            return false;
        }

        $remaining = $dueAt->getTimestamp() - $now->getTimestamp();

        return $remaining > 0 && $remaining <= ($window * self::AT_RISK_THRESHOLD);
    }

    private function remainingMinutes(CarbonInterface $now, ?CarbonInterface $dueAt): ?int
    {
        if (! $dueAt) {
            return null;
        }

        return (int) round($now->diffInMinutes($dueAt, false));
    }

    private function targetMinutes(Ticket $ticket, ?CarbonInterface $dueAt): ?int
    {
        if (! $dueAt || ! $ticket->created_at) {
            return null;
        }

        return (int) round($ticket->created_at->diffInMinutes($dueAt, false));
    }
}
