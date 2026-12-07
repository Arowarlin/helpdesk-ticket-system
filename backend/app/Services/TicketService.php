<?php

namespace App\Services;

use App\Enums\TicketStatus;
use App\Models\Ticket;
use App\Models\TicketActivity;
use App\Models\TicketComment;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class TicketService
{
    public function __construct(private readonly SlaService $sla) {}

    /**
     * Create a ticket, its reference and its SLA deadlines in one transaction.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(User $actor, array $data): Ticket
    {
        $ticket = DB::transaction(function () use ($actor, $data): Ticket {
            $ticket = Ticket::create([
                'reference' => 'TMP-'.Str::uuid(),
                'subject' => $data['subject'],
                'description' => $data['description'],
                'status' => TicketStatus::Open,
                'priority' => $data['priority'],
                'requester_id' => $data['requester_id'] ?? $actor->id,
                'assignee_id' => $data['assignee_id'] ?? null,
                'category_id' => $data['category_id'] ?? null,
            ]);

            $ticket->reference = 'TKT-'.str_pad((string) $ticket->id, 6, '0', STR_PAD_LEFT);
            $this->sla->applyPolicy($ticket);
            $ticket->save();

            TicketActivity::record($ticket, $actor, 'created', 'Ticket created');

            if ($ticket->assignee_id) {
                TicketActivity::record($ticket, $actor, 'assigned', sprintf(
                    'Assigned to %s',
                    $ticket->assignee?->name ?? 'an agent',
                ));
            }

            return $ticket;
        });

        return $ticket->load(['requester', 'assignee', 'category']);
    }

    /**
     * Update ticket attributes and record the relevant audit entries.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(Ticket $ticket, User $actor, array $data): Ticket
    {
        return DB::transaction(function () use ($ticket, $actor, $data): Ticket {
            $previousPriority = $ticket->priority;
            $previousAssignee = $ticket->assignee_id;
            $previousStatus = $ticket->status;

            $ticket->fill($data);

            $changed = array_keys($ticket->getDirty());
            $ticket->save();

            if (in_array('priority', $changed, true)) {
                $this->sla->applyPolicy($ticket);
                $ticket->save();

                TicketActivity::record($ticket, $actor, 'priority_changed', sprintf(
                    'Priority changed from %s to %s',
                    $previousPriority->label(),
                    $ticket->priority->label(),
                ), [
                    'from' => $previousPriority->value,
                    'to' => $ticket->priority->value,
                ]);
            }

            if (in_array('assignee_id', $changed, true) && $previousAssignee !== $ticket->assignee_id) {
                $ticket->loadMissing('assignee');

                TicketActivity::record(
                    $ticket,
                    $actor,
                    $ticket->assignee_id ? 'assigned' : 'unassigned',
                    $ticket->assignee_id
                        ? 'Assigned to '.$ticket->assignee->name
                        : 'Assignee removed',
                    ['assignee_id' => $ticket->assignee_id],
                );
            }

            if (array_intersect($changed, ['subject', 'description', 'category_id']) !== []) {
                TicketActivity::record($ticket, $actor, 'updated', 'Ticket details updated', [
                    'fields' => array_values(array_intersect($changed, ['subject', 'description', 'category_id'])),
                ]);
            }

            $this->sla->refresh($ticket);

            if ($previousStatus !== $ticket->status) {
                TicketActivity::record($ticket, $actor, 'status_changed', sprintf(
                    'Status changed from %s to %s',
                    $previousStatus->label(),
                    $ticket->status->label(),
                ), [
                    'from' => $previousStatus->value,
                    'to' => $ticket->status->value,
                ]);
            }

            return $ticket;
        })->load(['requester', 'assignee', 'category']);
    }

    public function assign(Ticket $ticket, User $actor, ?User $assignee): Ticket
    {
        return $this->update($ticket, $actor, ['assignee_id' => $assignee?->id]);
    }

    /**
     * Apply a status transition after checking the workflow matrix.
     */
    public function transition(Ticket $ticket, User $actor, TicketStatus $to): Ticket
    {
        $allowed = $actor->isStaff()
            ? $ticket->status->staffTransitions()
            : $ticket->status->requesterTransitions();

        if (! in_array($to, $allowed, true)) {
            throw ValidationException::withMessages([
                'status' => sprintf(
                    'A ticket in "%s" status cannot be moved to "%s" by this user.',
                    $ticket->status->label(),
                    $to->label(),
                ),
            ]);
        }

        return DB::transaction(function () use ($ticket, $actor, $to): Ticket {
            $from = $ticket->status;
            $ticket->status = $to;

            if ($to === TicketStatus::Resolved && ! $ticket->resolved_at) {
                $ticket->resolved_at = now();
            }

            if ($to === TicketStatus::Closed) {
                $ticket->closed_at = now();
            }

            if (in_array($to, [TicketStatus::Open, TicketStatus::InProgress, TicketStatus::Pending], true)) {
                $ticket->resolved_at = null;
                $ticket->closed_at = null;
            }

            $ticket->save();
            $this->sla->refresh($ticket);

            TicketActivity::record($ticket, $actor, 'status_changed', sprintf(
                'Status changed from %s to %s',
                $from->label(),
                $to->label(),
            ), [
                'from' => $from->value,
                'to' => $to->value,
            ]);

            return $ticket;
        })->load(['requester', 'assignee', 'category']);
    }

    public function addComment(Ticket $ticket, User $actor, string $body, bool $isInternal): TicketComment
    {
        if ($isInternal && ! $actor->isStaff()) {
            throw ValidationException::withMessages([
                'is_internal' => 'Only support staff can write internal notes.',
            ]);
        }

        if ($actor->isRequester() && $ticket->status === TicketStatus::Closed) {
            throw ValidationException::withMessages([
                'body' => 'Closed tickets cannot receive new replies from the requester.',
            ]);
        }

        return DB::transaction(function () use ($ticket, $actor, $body, $isInternal): TicketComment {
            $comment = $ticket->comments()->create([
                'user_id' => $actor->id,
                'body' => $body,
                'is_internal' => $isInternal,
            ]);

            if ($actor->isStaff() && ! $isInternal && ! $ticket->first_responded_at) {
                $ticket->first_responded_at = now();
                $ticket->save();
                $this->sla->refresh($ticket);
            }

            TicketActivity::record($ticket, $actor, 'commented', $isInternal
                ? 'Internal note added'
                : 'Reply added');

            return $comment->load('user');
        });
    }
}
