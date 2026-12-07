<?php

namespace App\Http\Controllers;

use App\Http\Requests\SlaPolicies\UpdateSlaPolicyRequest;
use App\Http\Resources\SlaPolicyResource;
use App\Models\SlaPolicy;
use App\Services\SlaService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SlaPolicyController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        abort_unless($request->user()->isStaff(), 403, 'Support staff access required.');

        return SlaPolicyResource::collection(SlaPolicy::query()->orderBy('id')->get());
    }

    public function update(
        UpdateSlaPolicyRequest $request,
        SlaPolicy $slaPolicy,
        SlaService $sla,
    ): SlaPolicyResource {
        $slaPolicy->update($request->validated());
        $sla->recalculateForPriority($slaPolicy->priority);

        return new SlaPolicyResource($slaPolicy->refresh());
    }
}
