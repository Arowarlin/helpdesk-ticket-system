<?php

namespace App\Http\Controllers;

use App\Enums\SlaStatus;
use App\Enums\TicketPriority;
use App\Enums\TicketStatus;
use App\Http\Resources\TicketResource;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function summary(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $base = Ticket::query()->visibleTo($user);

        $activeStatuses = [TicketStatus::Open, TicketStatus::InProgress, TicketStatus::Pending];
        $since = now()->subDays(30);

        $openTickets = (clone $base)->whereIn('status', $activeStatuses);
        $resolvedLast30 = (clone $base)
            ->whereNotNull('resolved_at')
            ->where('resolved_at', '>=', $since);

        $resolvedCount = (clone $resolvedLast30)->count();
        $metCount = (clone $resolvedLast30)->where('sla_status', SlaStatus::Met->value)->count();

        $responseSamples = (clone $base)
            ->whereNotNull('first_responded_at')
            ->where('created_at', '>=', $since)
            ->get(['created_at', 'first_responded_at'])
            ->map(fn (Ticket $ticket) => $ticket->created_at->diffInMinutes($ticket->first_responded_at, false))
            ->filter(fn (float $minutes) => $minutes >= 0);

        $resolutionSamples = (clone $resolvedLast30)
            ->get(['created_at', 'resolved_at'])
            ->map(fn (Ticket $ticket) => $ticket->created_at->diffInMinutes($ticket->resolved_at, false) / 60)
            ->filter(fn (float $hours) => $hours >= 0);

        $statusCounts = (clone $base)
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $priorityCounts = (clone $openTickets)
            ->selectRaw('priority, COUNT(*) as aggregate')
            ->groupBy('priority')
            ->pluck('aggregate', 'priority');

        $start = now()->subDays(13)->startOfDay();
        $createdVolume = (clone $base)
            ->where('created_at', '>=', $start)
            ->selectRaw('DATE(created_at) as day, COUNT(*) as aggregate')
            ->groupBy('day')
            ->pluck('aggregate', 'day');
        $resolvedVolume = (clone $base)
            ->whereNotNull('resolved_at')
            ->where('resolved_at', '>=', $start)
            ->selectRaw('DATE(resolved_at) as day, COUNT(*) as aggregate')
            ->groupBy('day')
            ->pluck('aggregate', 'day');

        $volume = collect(range(0, 13))->map(function (int $offset) use ($start, $createdVolume, $resolvedVolume): array {
            $day = $start->copy()->addDays($offset)->toDateString();

            return [
                'date' => $day,
                'created' => (int) ($createdVolume[$day] ?? 0),
                'resolved' => (int) ($resolvedVolume[$day] ?? 0),
            ];
        })->all();

        $recent = (clone $base)
            ->with(['requester', 'assignee', 'category'])
            ->latest()
            ->limit(5)
            ->get();

        return response()->json([
            'data' => [
                'summary' => [
                    'total_tickets' => (clone $base)->count(),
                    'open_tickets' => (clone $openTickets)->count(),
                    'unassigned_tickets' => (clone $openTickets)->whereNull('assignee_id')->count(),
                    'sla_at_risk' => (clone $openTickets)->where('sla_status', SlaStatus::AtRisk->value)->count(),
                    'sla_breached' => (clone $openTickets)->where('sla_status', SlaStatus::Breached->value)->count(),
                    'resolved_last_30_days' => $resolvedCount,
                    'sla_compliance_rate' => $resolvedCount > 0 ? round(($metCount / $resolvedCount) * 100, 1) : null,
                    'avg_first_response_minutes' => $responseSamples->isNotEmpty() ? round($responseSamples->avg(), 1) : null,
                    'avg_resolution_hours' => $resolutionSamples->isNotEmpty() ? round($resolutionSamples->avg(), 1) : null,
                    'my_assigned_open' => $user->isStaff()
                        ? (clone $openTickets)->where('assignee_id', $user->id)->count()
                        : 0,
                ],
                'by_status' => collect(TicketStatus::cases())->map(fn (TicketStatus $status) => [
                    'status' => $status->value,
                    'label' => $status->label(),
                    'count' => (int) ($statusCounts[$status->value] ?? 0),
                ])->all(),
                'active_by_priority' => collect(TicketPriority::cases())->map(fn (TicketPriority $priority) => [
                    'priority' => $priority->value,
                    'label' => $priority->label(),
                    'count' => (int) ($priorityCounts[$priority->value] ?? 0),
                ])->all(),
                'volume' => $volume,
                'recent_tickets' => TicketResource::collection($recent)->resolve(),
            ],
        ]);
    }
}
