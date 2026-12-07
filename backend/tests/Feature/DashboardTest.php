<?php

namespace Tests\Feature;

use App\Enums\SlaStatus;
use App\Enums\TicketStatus;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-12-07 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_the_dashboard_returns_the_expected_shape_for_staff(): void
    {
        $agent = User::factory()->agent()->create();
        $requester = User::factory()->requester()->create();

        Ticket::factory()->create([
            'requester_id' => $requester->id,
            'assignee_id' => $agent->id,
            'status' => TicketStatus::Open,
            'priority' => 'urgent',
            'sla_status' => SlaStatus::AtRisk,
        ]);
        Ticket::factory()->create([
            'requester_id' => $requester->id,
            'status' => TicketStatus::Resolved,
            'resolved_at' => Carbon::now()->subDay(),
            'sla_status' => SlaStatus::Met,
            'first_responded_at' => Carbon::now()->subDays(2),
            'created_at' => Carbon::now()->subDays(3),
        ]);
        Ticket::factory()->create([
            'requester_id' => $requester->id,
            'status' => TicketStatus::Resolved,
            'resolved_at' => Carbon::now()->subDay(),
            'sla_status' => SlaStatus::Breached,
        ]);

        Sanctum::actingAs($agent);

        $response = $this->getJson('/api/v1/dashboard/summary')->assertOk();

        $response->assertJsonPath('data.summary.total_tickets', 3)
            ->assertJsonPath('data.summary.open_tickets', 1)
            ->assertJsonPath('data.summary.my_assigned_open', 1)
            ->assertJsonPath('data.summary.sla_at_risk', 1)
            ->assertJsonPath('data.summary.sla_compliance_rate', 50)
            ->assertJsonStructure([
                'data' => [
                    'summary' => [
                        'total_tickets',
                        'open_tickets',
                        'unassigned_tickets',
                        'sla_at_risk',
                        'sla_breached',
                        'resolved_last_30_days',
                        'sla_compliance_rate',
                        'avg_first_response_minutes',
                        'avg_resolution_hours',
                        'my_assigned_open',
                    ],
                    'by_status',
                    'active_by_priority',
                    'volume',
                    'recent_tickets',
                ],
            ]);

        $this->assertCount(14, $response->json('data.volume'));
    }

    public function test_requesters_only_see_their_own_metrics(): void
    {
        $requester = User::factory()->requester()->create();
        $other = User::factory()->requester()->create();

        Ticket::factory()->count(2)->create(['requester_id' => $requester->id]);
        Ticket::factory()->create(['requester_id' => $other->id]);

        Sanctum::actingAs($requester);

        $this->getJson('/api/v1/dashboard/summary')
            ->assertOk()
            ->assertJsonPath('data.summary.total_tickets', 2)
            ->assertJsonPath('data.summary.my_assigned_open', 0);
    }

    public function test_the_dashboard_requires_authentication(): void
    {
        $this->getJson('/api/v1/dashboard/summary')->assertUnauthorized();
    }

    public function test_meta_lists_the_workflow_transitions(): void
    {
        $user = User::factory()->requester()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/meta')
            ->assertOk()
            ->assertJsonPath('data.statuses.0.value', 'open')
            ->assertJsonStructure([
                'data' => [
                    'roles',
                    'statuses' => [['value', 'label', 'staff_transitions', 'requester_transitions']],
                    'priorities',
                    'sla_statuses',
                ],
            ]);
    }
}
