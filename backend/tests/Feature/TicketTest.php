<?php

namespace Tests\Feature;

use App\Enums\TicketPriority;
use App\Enums\TicketStatus;
use App\Models\Category;
use App\Models\Ticket;
use App\Models\User;
use Database\Seeders\SlaPolicySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TicketTest extends TestCase
{
    use RefreshDatabase;

    private User $requester;

    private User $agent;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-12-07 10:00:00');
        $this->seed(SlaPolicySeeder::class);

        $this->requester = User::factory()->requester()->create();
        $this->agent = User::factory()->agent()->create();
        $this->admin = User::factory()->admin()->create();
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_a_requester_can_create_a_ticket_with_an_sla(): void
    {
        Sanctum::actingAs($this->requester);

        $response = $this->postJson('/api/v1/tickets', [
            'subject' => 'VPN keeps disconnecting',
            'description' => 'The VPN drops every few minutes.',
            'priority' => 'high',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.reference', 'TKT-000001')
            ->assertJsonPath('data.status', 'open')
            ->assertJsonPath('data.priority', 'high')
            ->assertJsonPath('data.requester.id', $this->requester->id)
            ->assertJsonPath('data.sla.status', 'on_track');

        $ticket = Ticket::firstOrFail();

        $this->assertTrue($ticket->response_due_at->equalTo(Carbon::now()->addMinutes(60)));
        $this->assertTrue($ticket->resolution_due_at->equalTo(Carbon::now()->addMinutes(480)));
        $this->assertDatabaseHas('ticket_activities', [
            'ticket_id' => $ticket->id,
            'action' => 'created',
        ]);
    }

    public function test_the_default_priority_is_medium(): void
    {
        Sanctum::actingAs($this->requester);

        $this->postJson('/api/v1/tickets', [
            'subject' => 'Printer issue',
            'description' => 'The printer is offline.',
        ])->assertCreated()
            ->assertJsonPath('data.priority', TicketPriority::Medium->value);
    }

    public function test_requesters_cannot_assign_or_impersonate(): void
    {
        Sanctum::actingAs($this->requester);

        $this->postJson('/api/v1/tickets', [
            'subject' => 'Printer issue',
            'description' => 'The printer is offline.',
            'assignee_id' => $this->agent->id,
            'requester_id' => $this->admin->id,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['assignee_id', 'requester_id']);
    }

    public function test_staff_can_create_a_ticket_on_behalf_of_a_requester(): void
    {
        Sanctum::actingAs($this->agent);

        $this->postJson('/api/v1/tickets', [
            'subject' => 'Account locked',
            'description' => 'The customer cannot sign in.',
            'requester_id' => $this->requester->id,
            'assignee_id' => $this->agent->id,
        ])->assertCreated()
            ->assertJsonPath('data.requester.id', $this->requester->id)
            ->assertJsonPath('data.assignee.id', $this->agent->id);
    }

    public function test_requesters_only_see_their_own_tickets(): void
    {
        $other = User::factory()->requester()->create();

        Ticket::factory()->create(['requester_id' => $this->requester->id]);
        Ticket::factory()->create(['requester_id' => $other->id]);

        Sanctum::actingAs($this->requester);

        $this->getJson('/api/v1/tickets')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.requester.id', $this->requester->id);
    }

    public function test_staff_see_all_tickets_and_can_filter_them(): void
    {
        $other = User::factory()->requester()->create();

        Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'status' => TicketStatus::Open,
            'subject' => 'Printer offline',
        ]);
        Ticket::factory()->create([
            'requester_id' => $other->id,
            'status' => TicketStatus::Resolved,
        ]);

        Sanctum::actingAs($this->agent);

        $this->getJson('/api/v1/tickets')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $this->getJson('/api/v1/tickets?status[]=open&search=Printer')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.subject', 'Printer offline');
    }

    public function test_a_requester_cannot_view_someone_elses_ticket(): void
    {
        $ticket = Ticket::factory()->create(['requester_id' => $this->agent->id]);

        Sanctum::actingAs($this->requester);

        $this->getJson("/api/v1/tickets/{$ticket->id}")->assertForbidden();
    }

    public function test_a_requester_cannot_update_ticket_fields(): void
    {
        $ticket = Ticket::factory()->create(['requester_id' => $this->requester->id]);

        Sanctum::actingAs($this->requester);

        $this->patchJson("/api/v1/tickets/{$ticket->id}", [
            'priority' => 'urgent',
        ])->assertForbidden();
    }

    public function test_an_agent_can_update_priority_and_deadlines_are_recalculated(): void
    {
        $ticket = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'priority' => TicketPriority::Low,
            'status' => TicketStatus::Open,
        ]);

        Sanctum::actingAs($this->agent);

        $this->patchJson("/api/v1/tickets/{$ticket->id}", [
            'priority' => 'urgent',
            'category_id' => Category::factory()->create()->id,
        ])->assertOk()
            ->assertJsonPath('data.priority', 'urgent');

        $ticket->refresh();

        $this->assertTrue($ticket->resolution_due_at->equalTo($ticket->created_at->copy()->addMinutes(240)));
        $this->assertDatabaseHas('ticket_activities', [
            'ticket_id' => $ticket->id,
            'action' => 'priority_changed',
        ]);
    }

    public function test_only_an_admin_can_delete_a_ticket(): void
    {
        $ticket = Ticket::factory()->create(['requester_id' => $this->requester->id]);

        Sanctum::actingAs($this->agent);
        $this->deleteJson("/api/v1/tickets/{$ticket->id}")->assertForbidden();

        Sanctum::actingAs($this->admin);
        $this->deleteJson("/api/v1/tickets/{$ticket->id}")->assertNoContent();

        $this->assertDatabaseMissing('tickets', ['id' => $ticket->id]);
    }

    public function test_an_agent_can_assign_and_unassign_a_ticket(): void
    {
        $ticket = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'assignee_id' => null,
        ]);

        Sanctum::actingAs($this->agent);

        $this->postJson("/api/v1/tickets/{$ticket->id}/assign", [
            'assignee_id' => $this->agent->id,
        ])->assertOk()
            ->assertJsonPath('data.assignee.id', $this->agent->id);

        $this->postJson("/api/v1/tickets/{$ticket->id}/assign", [
            'assignee_id' => null,
        ])->assertOk()
            ->assertJsonPath('data.assignee', null);

        $this->assertDatabaseHas('ticket_activities', [
            'ticket_id' => $ticket->id,
            'action' => 'unassigned',
        ]);
    }

    public function test_a_requester_cannot_assign_tickets(): void
    {
        $ticket = Ticket::factory()->create(['requester_id' => $this->requester->id]);

        Sanctum::actingAs($this->requester);

        $this->postJson("/api/v1/tickets/{$ticket->id}/assign", [
            'assignee_id' => $this->agent->id,
        ])->assertForbidden();
    }
}
