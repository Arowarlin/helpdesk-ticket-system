<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_admin_can_create_a_support_agent(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->postJson('/api/v1/users', [
            'name' => 'New Agent',
            'email' => 'new.agent@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => 'agent',
        ])->assertCreated()
            ->assertJsonPath('data.role', 'agent')
            ->assertJsonPath('data.is_active', true);

        $this->assertDatabaseHas('users', [
            'email' => 'new.agent@example.com',
            'role' => 'agent',
        ]);
    }

    public function test_non_admins_cannot_manage_users(): void
    {
        $agent = User::factory()->agent()->create();
        Sanctum::actingAs($agent);

        $this->postJson('/api/v1/users', [
            'name' => 'New Agent',
            'email' => 'new.agent@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'role' => 'agent',
        ])->assertForbidden();
    }

    public function test_agents_only_see_active_staff_in_the_user_list(): void
    {
        $agent = User::factory()->agent()->create();
        User::factory()->agent()->inactive()->create();
        User::factory()->requester()->create();
        User::factory()->admin()->create();

        Sanctum::actingAs($agent);

        $response = $this->getJson('/api/v1/users')->assertOk();

        $roles = collect($response->json('data'))->pluck('role')->unique()->values()->all();

        $this->assertNotContains('requester', $roles);
        $this->assertCount(2, $response->json('data'));
    }

    public function test_an_admin_can_deactivate_a_user_and_change_their_role(): void
    {
        $admin = User::factory()->admin()->create();
        $agent = User::factory()->agent()->create();

        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/users/{$agent->id}", [
            'role' => 'requester',
            'is_active' => false,
        ])->assertOk()
            ->assertJsonPath('data.role', 'requester')
            ->assertJsonPath('data.is_active', false);

        $this->assertDatabaseHas('users', [
            'id' => $agent->id,
            'role' => 'requester',
            'is_active' => false,
        ]);
    }

    public function test_an_admin_cannot_deactivate_or_demote_themselves(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/users/{$admin->id}", [
            'is_active' => false,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('is_active');

        $this->patchJson("/api/v1/users/{$admin->id}", [
            'role' => 'agent',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('role');
    }

    public function test_the_admin_creation_command_provisions_an_administrator(): void
    {
        $this->artisan('admin:create', [
            'email' => 'root@example.com',
            '--name' => 'Root Administrator',
            '--password' => 'Password123!',
        ])->assertSuccessful();

        $this->assertDatabaseHas('users', [
            'email' => 'root@example.com',
            'role' => 'admin',
            'is_active' => true,
        ]);
    }
}
