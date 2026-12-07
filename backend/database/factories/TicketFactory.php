<?php

namespace Database\Factories;

use App\Enums\TicketPriority;
use App\Enums\TicketStatus;
use App\Models\Category;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Ticket>
 */
class TicketFactory extends Factory
{
    protected $model = Ticket::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $createdAt = now()->subDays(fake()->numberBetween(0, 20));

        return [
            'reference' => 'TKT-'.fake()->unique()->numerify('######'),
            'subject' => rtrim(fake()->sentence(6), '.'),
            'description' => fake()->paragraphs(2, true),
            'status' => TicketStatus::Open,
            'priority' => fake()->randomElement(TicketPriority::cases()),
            'requester_id' => User::factory()->requester(),
            'assignee_id' => null,
            'category_id' => Category::factory(),
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ];
    }

    public function assignedTo(User $agent): static
    {
        return $this->state(fn () => ['assignee_id' => $agent->id]);
    }

    public function withStatus(TicketStatus $status): static
    {
        return $this->state(fn () => ['status' => $status]);
    }
}
