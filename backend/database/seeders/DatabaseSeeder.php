<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            SlaPolicySeeder::class,
            CategorySeeder::class,
        ]);

        // Demo data is skipped in production unless the deployment explicitly
        // asks for a disposable demo database (DEMO_FRESH=true), which the
        // entrypoint recreates on every boot.
        $demoFresh = filter_var(env('DEMO_FRESH', false), FILTER_VALIDATE_BOOL);

        if (! app()->isProduction() || $demoFresh) {
            $this->call(DemoDataSeeder::class);
        }
    }
}
