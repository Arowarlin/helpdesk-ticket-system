<?php

namespace Database\Seeders;

use App\Enums\TicketPriority;
use App\Models\SlaPolicy;
use Illuminate\Database\Seeder;

class SlaPolicySeeder extends Seeder
{
    /**
     * Calendar-minute targets per priority. Response targets are intentionally
     * shorter than resolution targets.
     */
    public const POLICIES = [
        ['priority' => 'urgent', 'response_minutes' => 30, 'resolution_minutes' => 240],
        ['priority' => 'high', 'response_minutes' => 60, 'resolution_minutes' => 480],
        ['priority' => 'medium', 'response_minutes' => 240, 'resolution_minutes' => 1440],
        ['priority' => 'low', 'response_minutes' => 480, 'resolution_minutes' => 2880],
    ];

    public function run(): void
    {
        foreach (self::POLICIES as $policy) {
            SlaPolicy::query()->updateOrCreate(
                ['priority' => $policy['priority']],
                [
                    'response_minutes' => $policy['response_minutes'],
                    'resolution_minutes' => $policy['resolution_minutes'],
                    'is_active' => true,
                ],
            );
        }

        // Guard against a policy row being added for a priority that no longer exists.
        SlaPolicy::query()
            ->whereNotIn('priority', array_map(fn (TicketPriority $priority) => $priority->value, TicketPriority::cases()))
            ->delete();
    }
}
