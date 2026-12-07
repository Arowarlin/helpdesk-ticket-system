<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class TicketDetailResource extends TicketResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return array_merge(parent::toArray($request), [
            'description' => $this->description,
            'comments_count' => $this->whenCounted('comments'),
            'activities_count' => $this->whenCounted('activities'),
        ]);
    }
}
