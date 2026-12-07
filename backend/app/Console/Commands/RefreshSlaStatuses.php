<?php

namespace App\Console\Commands;

use App\Services\SlaService;
use Illuminate\Console\Command;

class RefreshSlaStatuses extends Command
{
    protected $signature = 'tickets:refresh-sla';

    protected $description = 'Recalculate stored SLA statuses for unresolved tickets';

    public function handle(SlaService $sla): int
    {
        $count = $sla->refreshActive();

        $this->info("Recalculated SLA status for {$count} unresolved ticket(s).");

        return self::SUCCESS;
    }
}
