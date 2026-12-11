<?php

namespace Database\Seeders;

use App\Enums\TicketPriority;
use App\Enums\TicketStatus;
use App\Models\Category;
use App\Models\SlaPolicy;
use App\Models\Ticket;
use App\Models\TicketActivity;
use App\Models\TicketComment;
use App\Models\User;
use App\Services\SlaService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class DemoDataSeeder extends Seeder
{
    /**
     * Realistic sample data for local evaluation and screenshots. Never runs
     * in production.
     */
    public function run(): void
    {
        $demoFresh = filter_var(env('DEMO_FRESH', false), FILTER_VALIDATE_BOOL);

        if (app()->isProduction() && ! $demoFresh) {
            $this->command?->warn('DemoDataSeeder skipped: demo accounts are disabled in production.');

            return;
        }

        // Faker is a dev dependency; the production image installs --no-dev.
        // Seeding only uses it to make the sample data reproducible.
        if (class_exists(\Faker\Generator::class)) {
            fake()->seed(20261207);
        }

        $password = (string) config('demo.password', 'Password123!');

        $admin = User::factory()->admin()->create([
            'name' => 'Avery Stone',
            'email' => 'admin@helpdesk.test',
            'password' => $password,
        ]);

        $agents = collect([
            ['name' => 'Maya Chen', 'email' => 'agent@helpdesk.test'],
            ['name' => 'Liam Patel', 'email' => 'agent2@helpdesk.test'],
            ['name' => 'Sofia Rossi', 'email' => 'agent3@helpdesk.test'],
        ])->map(fn (array $attributes) => User::factory()->agent()->create([
            ...$attributes,
            'password' => $password,
        ]));

        $requesters = collect([
            ['name' => 'Noah Williams', 'email' => 'requester@helpdesk.test'],
            ['name' => 'Emma Johnson', 'email' => 'requester2@helpdesk.test'],
            ['name' => 'Lucas Garcia', 'email' => 'requester3@helpdesk.test'],
        ])->map(fn (array $attributes) => User::factory()->requester()->create([
            ...$attributes,
            'password' => $password,
        ]));

        $categories = Category::query()->orderBy('name')->get();

        $scenarios = [
            ['Laptop will not charge after the latest update', 'My work laptop stopped charging after the update installed yesterday. The LED on the charger is off and the battery is at 3%. I have an important client presentation tomorrow.'],
            ['VPN disconnects every few minutes', 'The corporate VPN drops every 5-10 minutes when I work from home. Reconnecting works, but it interrupts calls and file uploads.'],
            ['Unable to access the shared finance drive', 'I get an "access denied" message when opening the Finance shared drive. I could open it last week and my colleagues still can.'],
            ['Invoice shows a duplicate charge', 'The November invoice lists the same seat twice. Please confirm the correct amount before it is charged to the company card.'],
            ['Outlook keeps asking for my password', 'Outlook prompts for credentials every time it starts and sometimes shows a disconnected state. Webmail works normally.'],
            ['Conference room printer jams on every job', 'The printer in room 3B jams on the first page of every print job. We have a client workshop on Thursday and need it working.'],
            ['Request a second monitor for my desk', 'I would like a second 27-inch monitor for design work. My current setup has one screen and I constantly switch windows.'],
            ['Suspicious sign-in email received', 'I received an email claiming to be from IT asking me to confirm my password. I did not click, but other teammates may have received it too.'],
            ['CRM export times out for large reports', 'Exporting the quarterly pipeline report times out after about two minutes. Smaller date ranges work. I need the full export for the board pack.'],
            ['New starter account setup for Monday', 'We have a new support analyst starting Monday. Please create their email, Slack and CRM accounts and add them to the Customer Success group.'],
        ];

        $openingReplies = [
            'Thanks for reporting this. I have picked up the ticket and am investigating now.',
            'I can reproduce the issue on my side. I am checking whether a recent change is responsible.',
            'Thanks for the details — could you confirm the asset tag or the exact error message when you have a moment?',
            'I have escalated this to the platform team and will update you as soon as I hear back.',
        ];

        $internalNotes = [
            'Checked the asset record — warranty is still active until next year.',
            'Linked this to the vendor incident. Support case opened.',
            'Verified the account permissions against the finance group. Looks correct on our side.',
            'Reproduced in staging. Likely caused by the cache configuration deployed on Tuesday.',
        ];

        $requesterReplies = [
            'Thanks for looking into this. Let me know if you need anything else from me.',
            'Just tried again — the problem is still happening.',
            'That worked, thank you! I appreciate the quick help.',
            'Adding a screenshot in the next message if that helps.',
        ];

        $sla = app(SlaService::class);

        foreach (range(1, 28) as $index) {
            [$subject, $description] = $scenarios[array_rand($scenarios)];
            $requester = $requesters->random();
            $priority = $this->weightedPriority();
            $status = $this->weightedStatus();
            $policy = SlaPolicy::query()->where('priority', $priority)->first();
            $isActive = in_array($status, [
                TicketStatus::Open,
                TicketStatus::InProgress,
                TicketStatus::Pending,
            ], true);

            $createdAt = $isActive
                ? Carbon::now()
                    ->subMinutes(mt_rand(5, max(15, (int) (($policy?->resolution_minutes ?? 1440) * 1.4))))
                    ->startOfMinute()
                : Carbon::now()
                    ->subDays(mt_rand(1, 13))
                    ->subMinutes(mt_rand(0, 720))
                    ->startOfMinute();

            $ticket = Ticket::factory()->create([
                'subject' => $subject,
                'description' => $description,
                'status' => $status,
                'priority' => $priority,
                'requester_id' => $requester->id,
                'assignee_id' => $status === TicketStatus::Open && $index % 4 === 0
                    ? null
                    : $agents->random()->id,
                'category_id' => $categories->isNotEmpty() ? $categories->random()->id : null,
                'created_at' => $createdAt,
                'updated_at' => $createdAt,
                'first_responded_at' => null,
                'resolved_at' => null,
                'closed_at' => null,
            ]);

            $ticket->reference = 'TKT-'.str_pad((string) $ticket->id, 6, '0', STR_PAD_LEFT);
            $ticket->saveQuietly();

            $canRespond = $policy && $status !== TicketStatus::Open;

            if ($canRespond) {
                $firstResponse = $createdAt->copy()->addMinutes(
                    max(5, (int) ($policy->response_minutes * mt_rand(20, 130) / 100))
                );

                if ($firstResponse->lessThan(Carbon::now())) {
                    $ticket->first_responded_at = $firstResponse;
                }
            }

            if ($policy && in_array($status, [TicketStatus::Resolved, TicketStatus::Closed], true)) {
                $resolvedAt = $createdAt->copy()->addMinutes(
                    max(10, (int) ($policy->resolution_minutes * mt_rand(30, 140) / 100))
                );

                $ticket->resolved_at = $resolvedAt->greaterThan(Carbon::now())
                    ? Carbon::now()->subMinutes(mt_rand(5, 90))
                    : $resolvedAt;

                if ($status === TicketStatus::Closed) {
                    $ticket->closed_at = $ticket->resolved_at->copy()->addHours(mt_rand(1, 20));
                }
            }

            $ticket->updated_at = Carbon::now()->subMinutes(mt_rand(0, 600));
            $sla->applyPolicy($ticket);
            $ticket->saveQuietly();

            TicketActivity::record($ticket, $requester, 'created', 'Ticket created');

            if ($ticket->assignee_id) {
                TicketActivity::record($ticket, $admin, 'assigned', 'Assigned to '.$ticket->assignee->name);
            }

            $commentTime = $createdAt->copy()->addMinutes(mt_rand(10, 90));
            $agent = $ticket->assignee ?? $agents->random();

            if ($ticket->first_responded_at) {
                TicketComment::factory()->create([
                    'ticket_id' => $ticket->id,
                    'user_id' => $agent->id,
                    'body' => $openingReplies[array_rand($openingReplies)],
                    'is_internal' => false,
                    'created_at' => $ticket->first_responded_at,
                    'updated_at' => $ticket->first_responded_at,
                ]);
            }

            if (mt_rand(0, 100) < 40) {
                $noteTime = ($ticket->first_responded_at ?? $commentTime)->copy();
                TicketComment::factory()->internal()->create([
                    'ticket_id' => $ticket->id,
                    'user_id' => $agent->id,
                    'body' => $internalNotes[array_rand($internalNotes)],
                    'created_at' => $noteTime->copy()->addMinutes(5),
                    'updated_at' => $noteTime->copy()->addMinutes(5),
                ]);
            }

            if (mt_rand(0, 100) < 55) {
                TicketComment::factory()->create([
                    'ticket_id' => $ticket->id,
                    'user_id' => $requester->id,
                    'body' => $requesterReplies[array_rand($requesterReplies)],
                    'is_internal' => false,
                    'created_at' => $commentTime->copy()->addMinutes(mt_rand(20, 180)),
                    'updated_at' => $commentTime->copy()->addMinutes(mt_rand(20, 180)),
                ]);
            }

            if ($status !== TicketStatus::Open) {
                TicketActivity::record($ticket, $agent, 'status_changed', 'Status changed from Open to '.$status->label(), [
                    'from' => TicketStatus::Open->value,
                    'to' => $status->value,
                ]);
            }
        }
    }

    private function weightedPriority(): TicketPriority
    {
        $roll = mt_rand(1, 100);

        return match (true) {
            $roll <= 15 => TicketPriority::Urgent,
            $roll <= 45 => TicketPriority::High,
            $roll <= 85 => TicketPriority::Medium,
            default => TicketPriority::Low,
        };
    }

    private function weightedStatus(): TicketStatus
    {
        $roll = mt_rand(1, 100);

        return match (true) {
            $roll <= 20 => TicketStatus::Open,
            $roll <= 45 => TicketStatus::InProgress,
            $roll <= 55 => TicketStatus::Pending,
            $roll <= 80 => TicketStatus::Resolved,
            default => TicketStatus::Closed,
        };
    }
}
