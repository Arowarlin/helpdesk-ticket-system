<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Helpdesk API Reference</title>
    <link rel="stylesheet" href="/docs/swagger-ui/swagger-ui.css">
    <style>
        body { margin: 0; background: #fafafa; }
        .topbar { background: #0f172a; color: #fff; padding: 14px 24px; font-family: system-ui, sans-serif; display: flex; gap: 16px; align-items: baseline; }
        .topbar strong { font-size: 17px; }
        .topbar a { color: #93c5fd; font-size: 14px; text-decoration: none; }
        .topbar span { color: #94a3b8; font-size: 13px; }
    </style>
</head>
<body>
<div class="topbar">
    <strong>Helpdesk Ticket System API</strong>
    <span>v1 · OpenAPI 3.0</span>
    <a href="/api/docs/openapi.yaml">Download specification</a>
</div>
<div id="swagger-ui"></div>
<script src="/docs/swagger-ui/swagger-ui-bundle.js"></script>
<script>
    window.ui = SwaggerUIBundle({
        url: '/api/docs/openapi.yaml',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        displayRequestDuration: true,
        tryItOutEnabled: true,
        withCredentials: false,
        presets: [SwaggerUIBundle.presets.apis],
    });
</script>
</body>
</html>
