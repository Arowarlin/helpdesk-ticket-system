<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CategorySeeder extends Seeder
{
    public const CATEGORIES = [
        ['name' => 'Hardware', 'description' => 'Laptops, peripherals, printers and physical devices.'],
        ['name' => 'Software', 'description' => 'Applications, licenses, installs and updates.'],
        ['name' => 'Network & Access', 'description' => 'VPN, Wi-Fi, connectivity and account access.'],
        ['name' => 'Billing', 'description' => 'Invoices, payments and subscription questions.'],
        ['name' => 'Security', 'description' => 'Suspicious activity, phishing and security incidents.'],
        ['name' => 'Other', 'description' => 'Anything that does not fit the categories above.'],
    ];

    public function run(): void
    {
        foreach (self::CATEGORIES as $category) {
            Category::query()->updateOrCreate(
                ['slug' => Str::slug($category['name'])],
                [
                    'name' => $category['name'],
                    'description' => $category['description'],
                ],
            );
        }
    }
}
