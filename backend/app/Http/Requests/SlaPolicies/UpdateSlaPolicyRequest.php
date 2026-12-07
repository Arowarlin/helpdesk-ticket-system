<?php

namespace App\Http\Requests\SlaPolicies;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSlaPolicyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'response_minutes' => ['required', 'integer', 'min:1', 'max:43200'],
            'resolution_minutes' => ['required', 'integer', 'min:1', 'max:43200', 'gte:response_minutes'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
