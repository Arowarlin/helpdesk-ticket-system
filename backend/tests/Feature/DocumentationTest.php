<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DocumentationTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_api_documentation_page_is_available(): void
    {
        $this->get('/api/docs')
            ->assertOk()
            ->assertSee('SwaggerUIBundle', false)
            ->assertSee('/api/docs/openapi.yaml', false);
    }

    public function test_the_openapi_specification_is_served(): void
    {
        $response = $this->get('/api/docs/openapi.yaml');

        $response->assertOk();
        $this->assertStringContainsString('application/yaml', (string) $response->headers->get('content-type'));
        $this->assertStringContainsString('openapi: 3.0.3', (string) file_get_contents(public_path('docs/openapi.yaml')));
    }

    public function test_the_specification_documents_every_api_route(): void
    {
        $spec = file_get_contents(public_path('docs/openapi.yaml'));

        $paths = [
            '/auth/register',
            '/auth/login',
            '/auth/me',
            '/auth/logout',
            '/meta',
            '/dashboard/summary',
            '/tickets',
            '/tickets/{ticket}',
            '/tickets/{ticket}/assign',
            '/tickets/{ticket}/transition',
            '/tickets/{ticket}/comments',
            '/tickets/{ticket}/activities',
            '/categories',
            '/categories/{category}',
            '/users',
            '/users/{user}',
            '/sla-policies',
            '/sla-policies/{slaPolicy}',
        ];

        foreach ($paths as $path) {
            $this->assertStringContainsString("  {$path}:", $spec, "OpenAPI spec is missing {$path}");
        }
    }

    public function test_the_root_endpoint_reports_service_metadata(): void
    {
        $this->getJson('/')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('api', url('/api/v1'));
    }
}
