<?php

namespace App\Http\Controllers;

use App\Enums\TicketPriority;
use App\Enums\TicketStatus;
use App\Http\Requests\Tickets\AssignTicketRequest;
use App\Http\Requests\Tickets\IndexTicketRequest;
use App\Http\Requests\Tickets\StoreCommentRequest;
use App\Http\Requests\Tickets\StoreTicketRequest;
use App\Http\Requests\Tickets\TransitionTicketRequest;
use App\Http\Requests\Tickets\UpdateTicketRequest;
use App\Http\Resources\TicketActivityResource;
use App\Http\Resources\TicketCommentResource;
use App\Http\Resources\TicketDetailResource;
use App\Http\Resources\TicketResource;
use App\Models\Ticket;
use App\Models\User;
use App\Services\TicketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class TicketController extends Controller
{
    public function __construct(private readonly TicketService $tickets) {}

    public function index(IndexTicketRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $user = $request->user();

        $query = Ticket::query()
            ->visibleTo($user)
            ->with(['requester', 'assignee', 'category']);

        if (! empty($filters['status'])) {
            $query->whereIn('status', $filters['status']);
        }

        if (! empty($filters['priority'])) {
            $query->whereIn('priority', $filters['priority']);
        }

        if (! empty($filters['sla_status'])) {
            $query->where('sla_status', $filters['sla_status']);
        }

        if (! empty($filters['assignee_id'])) {
            $query->where('assignee_id', $filters['assignee_id']);
        }

        if (! empty($filters['requester_id'])) {
            $query->where('requester_id', $filters['requester_id']);
        }

        if (! empty($filters['category_id'])) {
            $query->where('category_id', $filters['category_id']);
        }

        if ($request->boolean('unassigned')) {
            $query->whereNull('assignee_id');
        }

        if (! empty($filters['search'])) {
            $query->search($filters['search']);
        }

        $sort = $filters['sort'] ?? 'created_at';
        $direction = $filters['direction'] ?? 'desc';

        if ($sort === 'priority') {
            $query->orderByRaw(
                "CASE priority WHEN 'urgent' THEN 4 WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END {$direction}"
            );
        } else {
            $query->orderBy($sort, $direction);
        }

        $tickets = $query
            ->orderBy('id', $direction)
            ->paginate($filters['per_page'] ?? 15)
            ->withQueryString();

        return TicketResource::collection($tickets);
    }

    public function store(StoreTicketRequest $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $data = $request->validated();

        $data['priority'] = $data['priority'] ?? TicketPriority::Medium;
        $data['requester_id'] = ($user->isStaff() && isset($data['requester_id']))
            ? $data['requester_id']
            : $user->id;

        $ticket = $this->tickets->create($user, $data);

        return (new TicketDetailResource($ticket))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, Ticket $ticket): TicketDetailResource
    {
        Gate::authorize('view', $ticket);

        $ticket->load(['requester', 'assignee', 'category'])
            ->loadCount(['comments', 'activities']);

        return new TicketDetailResource($ticket);
    }

    public function update(UpdateTicketRequest $request, Ticket $ticket): TicketDetailResource
    {
        $ticket = $this->tickets->update($ticket, $request->user(), $request->validated());
        $ticket->loadCount(['comments', 'activities']);

        return new TicketDetailResource($ticket);
    }

    public function destroy(Request $request, Ticket $ticket): JsonResponse
    {
        Gate::authorize('delete', $ticket);

        $ticket->delete();

        return response()->json(status: 204);
    }

    public function assign(AssignTicketRequest $request, Ticket $ticket): TicketDetailResource
    {
        $assignee = $request->validated('assignee_id')
            ? User::query()->findOrFail($request->validated('assignee_id'))
            : null;

        $ticket = $this->tickets->assign($ticket, $request->user(), $assignee);
        $ticket->loadCount(['comments', 'activities']);

        return new TicketDetailResource($ticket);
    }

    public function transition(TransitionTicketRequest $request, Ticket $ticket): TicketDetailResource
    {
        $ticket = $this->tickets->transition(
            $ticket,
            $request->user(),
            TicketStatus::from($request->validated('status')),
        );
        $ticket->loadCount(['comments', 'activities']);

        return new TicketDetailResource($ticket);
    }

    public function comments(Request $request, Ticket $ticket): AnonymousResourceCollection
    {
        Gate::authorize('view', $ticket);

        $comments = $ticket->comments()
            ->with('user')
            ->when(! $request->user()->isStaff(), fn ($query) => $query->where('is_internal', false))
            ->orderBy('created_at')
            ->get();

        return TicketCommentResource::collection($comments);
    }

    public function addComment(StoreCommentRequest $request, Ticket $ticket): JsonResponse
    {
        $comment = $this->tickets->addComment(
            $ticket,
            $request->user(),
            $request->validated('body'),
            $request->boolean('is_internal'),
        );

        return (new TicketCommentResource($comment))
            ->response()
            ->setStatusCode(201);
    }

    public function activities(Request $request, Ticket $ticket): AnonymousResourceCollection
    {
        Gate::authorize('update', $ticket);

        $activities = $ticket->activities()
            ->with('user')
            ->latest()
            ->get();

        return TicketActivityResource::collection($activities);
    }
}
