<?php

namespace App\Http\Requests\Tickets;

use App\Enums\TicketPriority;
use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;

class StoreTicketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Requesters may only open tickets for themselves and never pre-assign.
     *
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'subject' => ['required', 'string', 'max:160'],
            'description' => ['required', 'string', 'max:10000'],
            'priority' => ['sometimes', 'string', Rule::enum(TicketPriority::class)],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'assignee_id' => [
                Rule::prohibitedIf(fn () => $this->user()?->isRequester() ?? true),
                'nullable',
                'integer',
                $this->activeStaffRule(),
            ],
            'requester_id' => [
                Rule::prohibitedIf(fn () => $this->user()?->isRequester() ?? true),
                'sometimes',
                'integer',
                'exists:users,id',
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'assignee_id.prohibited' => 'Requesters cannot assign tickets.',
            'requester_id.prohibited' => 'Requesters can only create tickets for themselves.',
        ];
    }

    private function activeStaffRule(): Exists
    {
        return Rule::exists('users', 'id')->where(function ($query): void {
            $query->where('is_active', true)
                ->whereIn('role', [UserRole::Admin->value, UserRole::Agent->value]);
        });
    }
}
