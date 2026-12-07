<?php

namespace Tests\Feature;

use App\Enums\SlaStatus;
use App\Enums\TicketPriority;
use App\Enums\TicketStatus;
use App\Models\SlaPolicy;
use App\Models\Ticket;
use App\Models\User;
use App\Services\SlaService;
use Database\Seeders\SlaPolicySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SlaTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-12-07 10:00:00');
        $this->seed(SlaPolicySeeder::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_urgent_tickets_receive_the_configured_response_and_resolution_targets(): void
    {
        $requester = User::factory()->requester()->create();
        $agent = User::factory()->agent()->create();
        Sanctum::actingAs($agent);

        $response = $this->postJson('/api/v1/tickets', [
            'subject' => 'Production down',
            'description' => 'The checkout page is unavailable.',
            'priority' => 'urgent',
            'requester_id' => $requester->id,
        ])->assertCreated();

        $response->assertJsonPath('data.sla.response_target_minutes', 30)
            ->assertJsonPath('data.sla.resolution_target_minutes', 240);
    }

    public function test_the_sla_moves_to_at_risk_near_the_deadline(): void
    {
        $ticket = Ticket::factory()->create([
            'priority' => TicketPriority::Urgent,
            'status' => TicketStatus::Open,
            'created_at' => Carbon::now()->subMinutes(200),
            'updated_at' => Carbon::now()->subMinutes(200),
            'response_due_at' => Carbon::now()->addMinutes(10),
            'resolution_due_at' => Carbon::now()->addMinutes(40),
        ]);

        $service = app(SlaService::class);

        $this->assertSame(SlaStatus::AtRisk, $service->evaluate($ticket));
    }

    public function test_overdue_unresolved_tickets_are_breached(): void
    {
        $ticket = Ticket::factory()->create([
            'priority' => TicketPriority::High,
            'status' => TicketStatus::InProgress,
            'created_at' => Carbon::now()->subHours(10),
            'updated_at' => Carbon::now()->subHours(10),
            'response_due_at' => Carbon::now()->subHours(9),
            'resolution_due_at' => Carbon::now()->subHours(2),
        ]);

        $this->assertSame(SlaStatus::Breached, app(SlaService::class)->evaluate($ticket));
    }

    public function test_the_scheduler_command_refreshes_stored_sla_statuses(): void
    {
        $ticket = Ticket::factory()->create([
            'priority' => TicketPriority::High,
            'status' => TicketStatus::InProgress,
            'created_at' => Carbon::now()->subHours(10),
            'updated_at' => Carbon::now()->subHours(10),
            'resolution_due_at' => Carbon::now()->subHour(),
            'sla_status' => SlaStatus::OnTrack,
        ]);

        Artisan::call('tickets:refresh-sla');

        $this->assertSame(SlaStatus::Breached, $ticket->refresh()->sla_status);
    }

    public function test_updating_a_policy_recalculates_active_tickets_and_queues_a_response(): void
    {
        $admin = User::factory()->admin()->create();
        $ticket = Ticket::factory()->create([
            'priority' => TicketPriority::Medium,
            'status' => TicketStatus::Open,
            'created_at' => Carbon::now()->subMinutes(110),
            'updated_at' => Carbon::now()->subMinutes(110),
        ]);
        $policy = SlaPolicy::query()->where('priority', 'medium')->firstOrFail();

        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/sla-policies/{$policy->id}", [
            'response_minutes' => 60,
            'resolution_minutes' => 120,
            'is_active' => true,
        ])->assertOk();

        $ticket->refresh();

        $this->assertTrue($ticket->resolution_due_at->equalTo($ticket->created_at->copy()->addMinutes(120)));
        $this->assertSame(SlaStatus::AtRisk, $ticket->sla_status);
    }

    public function test_only_an_administrator_can_change_sla_policies(): void
    {
        $agent = User::factory()->agent()->create();
        $policy = SlaPolicy::query()->where('priority', 'low')->firstOrFail();

        Sanctum::actingAs($agent);

        $this->patchJson("/api/v1/sla-policies/{$policy->id}", [
            'response_minutes' => 10,
            'resolution_minutes' => 20,
        ])->assertForbidden();
    }
}
