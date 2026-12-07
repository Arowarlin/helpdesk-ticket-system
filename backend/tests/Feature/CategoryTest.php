<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CategoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_any_authenticated_user_can_list_categories(): void
    {
        $requester = User::factory()->requester()->create();
        Category::factory()->count(3)->create();

        Sanctum::actingAs($requester);

        $this->getJson('/api/v1/categories')
            ->assertOk()
            ->assertJsonCount(3, 'data');
    }

    public function test_an_admin_can_create_update_and_delete_a_category(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $id = $this->postJson('/api/v1/categories', [
            'name' => 'Workplace',
            'description' => 'Facilities and workplace requests.',
        ])->assertCreated()
            ->assertJsonPath('data.slug', 'workplace')
            ->json('data.id');

        $this->patchJson("/api/v1/categories/{$id}", [
            'name' => 'Workplace Services',
        ])->assertOk()
            ->assertJsonPath('data.name', 'Workplace Services');

        $this->deleteJson("/api/v1/categories/{$id}")->assertNoContent();

        $this->assertDatabaseMissing('categories', ['id' => $id]);
    }

    public function test_non_admins_cannot_manage_categories(): void
    {
        $agent = User::factory()->agent()->create();
        $category = Category::factory()->create();

        Sanctum::actingAs($agent);

        $this->postJson('/api/v1/categories', ['name' => 'New'])->assertForbidden();
        $this->patchJson("/api/v1/categories/{$category->id}", ['name' => 'Renamed'])->assertForbidden();
        $this->deleteJson("/api/v1/categories/{$category->id}")->assertForbidden();
    }

    public function test_deleting_a_category_leaves_its_tickets_uncategorised(): void
    {
        $admin = User::factory()->admin()->create();
        $category = Category::factory()->create();
        $ticket = Ticket::factory()->create([
            'category_id' => $category->id,
            'requester_id' => User::factory()->requester()->create()->id,
        ]);

        Sanctum::actingAs($admin);

        $this->deleteJson("/api/v1/categories/{$category->id}")->assertNoContent();

        $this->assertNull($ticket->refresh()->category_id);
    }

    public function test_category_names_are_unique(): void
    {
        $admin = User::factory()->admin()->create();
        Category::factory()->create(['name' => 'Hardware', 'slug' => 'hardware']);

        Sanctum::actingAs($admin);

        $this->postJson('/api/v1/categories', ['name' => 'Hardware'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');
    }

    public function test_category_slugs_are_unique_when_names_normalise_the_same_way(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->postJson('/api/v1/categories', ['name' => 'Access & Accounts'])
            ->assertCreated()
            ->assertJsonPath('data.slug', 'access-accounts');

        $this->postJson('/api/v1/categories', ['name' => 'Access Accounts'])
            ->assertCreated()
            ->assertJsonPath('data.slug', 'access-accounts-2');
    }
}
