<?php

namespace Tests\Feature;

use App\Enums\SlaStatus;
use App\Enums\TicketStatus;
use App\Models\Ticket;
use App\Models\User;
use Database\Seeders\SlaPolicySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TicketWorkflowTest extends TestCase
{
    use RefreshDatabase;

    private User $requester;

    private User $agent;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-12-07 10:00:00');
        $this->seed(SlaPolicySeeder::class);

        $this->requester = User::factory()->requester()->create();
        $this->agent = User::factory()->agent()->create();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_an_agent_can_move_a_ticket_through_the_workflow(): void
    {
        $ticket = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'status' => TicketStatus::Open,
            'created_at' => Carbon::now()->subHour(),
            'updated_at' => Carbon::now()->subHour(),
            'response_due_at' => Carbon::now()->addHour(),
            'resolution_due_at' => Carbon::now()->addHours(4),
        ]);

        Sanctum::actingAs($this->agent);

        $this->postJson("/api/v1/tickets/{$ticket->id}/transition", [
            'status' => 'in_progress',
        ])->assertOk()->assertJsonPath('data.status', 'in_progress');

        $this->postJson("/api/v1/tickets/{$ticket->id}/transition", [
            'status' => 'resolved',
        ])->assertOk()
            ->assertJsonPath('data.status', 'resolved')
            ->assertJsonPath('data.sla.status', 'met');

        $this->postJson("/api/v1/tickets/{$ticket->id}/transition", [
            'status' => 'closed',
        ])->assertOk()->assertJsonPath('data.status', 'closed');

        $this->assertDatabaseHas('tickets', [
            'id' => $ticket->id,
            'status' => 'closed',
        ]);
    }

    public function test_an_invalid_transition_is_rejected(): void
    {
        $ticket = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'status' => TicketStatus::Open,
        ]);

        Sanctum::actingAs($this->agent);

        $this->postJson("/api/v1/tickets/{$ticket->id}/transition", [
            'status' => 'closed',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        $this->assertDatabaseHas('tickets', [
            'id' => $ticket->id,
            'status' => 'open',
        ]);
    }

    public function test_a_requester_can_close_their_resolved_ticket_but_not_start_work(): void
    {
        $resolved = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'status' => TicketStatus::Resolved,
            'resolved_at' => Carbon::now()->subHour(),
        ]);

        Sanctum::actingAs($this->requester);

        $this->postJson("/api/v1/tickets/{$resolved->id}/transition", [
            'status' => 'closed',
        ])->assertOk()->assertJsonPath('data.status', 'closed');

        $open = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'status' => TicketStatus::Open,
        ]);

        $this->postJson("/api/v1/tickets/{$open->id}/transition", [
            'status' => 'in_progress',
        ])->assertForbidden();
    }

    public function test_reopening_a_resolved_ticket_clears_the_resolution_timestamp(): void
    {
        $ticket = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'status' => TicketStatus::Resolved,
            'resolved_at' => Carbon::now()->subHours(2),
            'resolution_due_at' => Carbon::now()->subHour(),
        ]);

        Sanctum::actingAs($this->requester);

        $this->postJson("/api/v1/tickets/{$ticket->id}/transition", [
            'status' => 'open',
        ])->assertOk()
            ->assertJsonPath('data.resolved_at', null)
            ->assertJsonPath('data.sla.status', SlaStatus::Breached->value);
    }

    public function test_resolving_late_marks_the_sla_as_breached(): void
    {
        $ticket = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'priority' => 'urgent',
            'status' => TicketStatus::InProgress,
            'created_at' => Carbon::now()->subHours(2),
            'updated_at' => Carbon::now()->subHours(2),
            'resolution_due_at' => Carbon::now()->subHour(),
        ]);

        $this->travel(5)->hours();

        Sanctum::actingAs($this->agent);

        $this->postJson("/api/v1/tickets/{$ticket->id}/transition", [
            'status' => 'resolved',
        ])->assertOk()
            ->assertJsonPath('data.sla.status', 'breached');
    }

    public function test_a_status_change_is_recorded_in_the_activity_log(): void
    {
        $ticket = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'status' => TicketStatus::Open,
        ]);

        Sanctum::actingAs($this->agent);

        $this->postJson("/api/v1/tickets/{$ticket->id}/transition", [
            'status' => 'in_progress',
        ])->assertOk();

        $this->assertDatabaseHas('ticket_activities', [
            'ticket_id' => $ticket->id,
            'action' => 'status_changed',
            'user_id' => $this->agent->id,
        ]);
    }
}
