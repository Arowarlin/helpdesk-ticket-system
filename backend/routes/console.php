<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('tickets:refresh-sla')->everyFiveMinutes()->withoutOverlapping();
