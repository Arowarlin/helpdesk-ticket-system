<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Http\Requests\Users\IndexUserRequest;
use App\Http\Requests\Users\StoreUserRequest;
use App\Http\Requests\Users\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    public function index(IndexUserRequest $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $filters = $request->validated();

        $query = User::query()
            ->when(! $user->isAdmin(), function ($query): void {
                $query->whereIn('role', [UserRole::Admin->value, UserRole::Agent->value])
                    ->where('is_active', true);
            })
            ->when(! empty($filters['role']), fn ($query) => $query->where('role', $filters['role']))
            ->when(isset($filters['is_active']), fn ($query) => $query->where('is_active', (bool) $filters['is_active']))
            ->when(! empty($filters['search']), function ($query) use ($filters): void {
                $escaped = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $filters['search']).'%';
                $query->where(fn ($query) => $query
                    ->where('name', 'like', $escaped)
                    ->orWhere('email', 'like', $escaped));
            })
            ->orderBy('name');

        return UserResource::collection($query->paginate($filters['per_page'] ?? 20));
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['is_active'] = $request->boolean('is_active', true);

        $user = User::create($data);

        return (new UserResource($user))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateUserRequest $request, User $user): UserResource
    {
        $data = $request->validated();

        if ($user->is($request->user())) {
            if (array_key_exists('is_active', $data) && ! $data['is_active']) {
                throw ValidationException::withMessages([
                    'is_active' => 'You cannot deactivate your own account.',
                ]);
            }

            if (isset($data['role']) && $data['role'] !== UserRole::Admin->value) {
                throw ValidationException::withMessages([
                    'role' => 'You cannot remove your own administrator role.',
                ]);
            }
        }

        if (array_key_exists('password', $data) && $data['password'] === null) {
            unset($data['password']);
        }

        $user->update($data);

        return new UserResource($user);
    }
}
