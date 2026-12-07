<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json([
    'name' => config('app.name'),
    'status' => 'ok',
    'api' => url('/api/v1'),
    'documentation' => url('/api/docs'),
]));

Route::get('/api/docs', fn () => view('api-docs'))->name('api.docs');

Route::get('/api/docs/openapi.yaml', fn () => response()->file(
    public_path('docs/openapi.yaml'),
    ['Content-Type' => 'application/yaml'],
));
