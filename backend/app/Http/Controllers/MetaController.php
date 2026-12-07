<?php

namespace App\Http\Controllers;

use App\Enums\SlaStatus;
use App\Enums\TicketPriority;
use App\Enums\TicketStatus;
use App\Enums\UserRole;
use Illuminate\Http\JsonResponse;

class MetaController extends Controller
{
    public function index(): JsonResponse
    {
        $statuses = array_map(function (TicketStatus $status): array {
            return [
                'value' => $status->value,
                'label' => $status->label(),
                'staff_transitions' => array_map(
                    fn (TicketStatus $transition) => $transition->value,
                    $status->staffTransitions(),
                ),
                'requester_transitions' => array_map(
                    fn (TicketStatus $transition) => $transition->value,
                    $status->requesterTransitions(),
                ),
            ];
        }, TicketStatus::cases());

        return response()->json([
            'data' => [
                'roles' => array_map(fn (UserRole $role) => [
                    'value' => $role->value,
                    'label' => $role->label(),
                ], UserRole::cases()),
                'statuses' => $statuses,
                'priorities' => array_map(fn (TicketPriority $priority) => [
                    'value' => $priority->value,
                    'label' => $priority->label(),
                ], TicketPriority::cases()),
                'sla_statuses' => array_map(fn (SlaStatus $status) => [
                    'value' => $status->value,
                    'label' => $status->label(),
                ], SlaStatus::cases()),
            ],
        ]);
    }
}
