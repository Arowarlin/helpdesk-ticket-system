<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

class CreateAdmin extends Command
{
    protected $signature = 'admin:create
        {email? : Email address of the administrator}
        {--name= : Display name}
        {--password= : Password (prefer the interactive prompt)}';

    protected $description = 'Create the first administrator account without seeding demo data';

    public function handle(): int
    {
        $email = $this->argument('email') ?? $this->ask('Email address');
        $name = $this->option('name') ?? $this->ask('Display name', 'Administrator');
        $password = $this->option('password') ?? $this->secret('Password (min. 8 characters, upper, lower and a number)');

        if (! is_string($email) || ! is_string($name) || ! is_string($password) || $password === '') {
            $this->error('Email, name and password are required. Use --password when running non-interactively.');

            return self::FAILURE;
        }

        $validator = Validator::make(
            compact('name', 'email', 'password'),
            [
                'name' => ['required', 'string', 'max:120'],
                'email' => ['required', 'email', 'max:255', 'unique:users,email'],
                'password' => ['required', Password::min(8)->mixedCase()->numbers()],
            ],
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        User::create([
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'role' => UserRole::Admin,
            'is_active' => true,
        ]);

        $this->info("Administrator {$email} created.");

        return self::SUCCESS;
    }
}
