<?php

namespace Tests\Feature;

use App\Enums\TicketStatus;
use App\Models\Ticket;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\SlaPolicySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CommentTest extends TestCase
{
    use RefreshDatabase;

    private User $requester;

    private User $agent;

    private Ticket $ticket;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-12-07 10:00:00');
        $this->seed(SlaPolicySeeder::class);

        $this->requester = User::factory()->requester()->create();
        $this->agent = User::factory()->agent()->create();

        $this->ticket = Ticket::factory()->create([
            'requester_id' => $this->requester->id,
            'status' => TicketStatus::Open,
            'response_due_at' => Carbon::now()->addMinutes(60),
            'resolution_due_at' => Carbon::now()->addHours(8),
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_an_agent_reply_sets_the_first_response_time(): void
    {
        Sanctum::actingAs($this->agent);

        $this->postJson("/api/v1/tickets/{$this->ticket->id}/comments", [
            'body' => 'I am looking into this now.',
        ])->assertCreated()
            ->assertJsonPath('data.is_internal', false);

        $this->assertNotNull($this->ticket->refresh()->first_responded_at);
    }

    public function test_an_internal_note_does_not_count_as_a_first_response(): void
    {
        Sanctum::actingAs($this->agent);

        $this->postJson("/api/v1/tickets/{$this->ticket->id}/comments", [
            'body' => 'Customer is on the enterprise plan.',
            'is_internal' => true,
        ])->assertCreated()
            ->assertJsonPath('data.is_internal', true);

        $this->assertNull($this->ticket->refresh()->first_responded_at);
    }

    public function test_requesters_do_not_see_internal_notes(): void
    {
        $this->ticket->comments()->create([
            'user_id' => $this->agent->id,
            'body' => 'Internal troubleshooting detail',
            'is_internal' => true,
        ]);
        $this->ticket->comments()->create([
            'user_id' => $this->agent->id,
            'body' => 'Visible reply',
            'is_internal' => false,
        ]);

        Sanctum::actingAs($this->requester);

        $this->getJson("/api/v1/tickets/{$this->ticket->id}/comments")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.body', 'Visible reply');

        Sanctum::actingAs($this->agent);

        $this->getJson("/api/v1/tickets/{$this->ticket->id}/comments")
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_requesters_cannot_write_internal_notes(): void
    {
        Sanctum::actingAs($this->requester);

        $this->postJson("/api/v1/tickets/{$this->ticket->id}/comments", [
            'body' => 'Trying to write an internal note',
            'is_internal' => true,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('is_internal');
    }

    public function test_a_requester_can_reply_to_their_ticket(): void
    {
        Sanctum::actingAs($this->requester);

        $this->postJson("/api/v1/tickets/{$this->ticket->id}/comments", [
            'body' => 'Here is the error message: connection timed out.',
        ])->assertCreated();
    }

    public function test_a_requester_cannot_reply_to_a_closed_ticket(): void
    {
        $this->ticket->update([
            'status' => TicketStatus::Closed,
            'closed_at' => Carbon::now(),
        ]);

        Sanctum::actingAs($this->requester);

        $this->postJson("/api/v1/tickets/{$this->ticket->id}/comments", [
            'body' => 'One more question.',
        ])->assertUnprocessable();
    }

    public function test_another_requester_cannot_read_or_write_comments(): void
    {
        $stranger = User::factory()->requester()->create();

        Sanctum::actingAs($stranger);

        $this->getJson("/api/v1/tickets/{$this->ticket->id}/comments")->assertForbidden();

        $this->postJson("/api/v1/tickets/{$this->ticket->id}/comments", [
            'body' => 'Hello',
        ])->assertForbidden();
    }

    public function test_activity_log_is_visible_to_staff_only(): void
    {
        Sanctum::actingAs($this->requester);

        $this->getJson("/api/v1/tickets/{$this->ticket->id}/activities")->assertForbidden();

        Sanctum::actingAs($this->agent);

        $this->getJson("/api/v1/tickets/{$this->ticket->id}/activities")->assertOk();
    }
}
