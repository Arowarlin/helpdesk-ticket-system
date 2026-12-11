#!/bin/sh
set -e

# Wait for the database the app is configured to use (MySQL locally, PostgreSQL
# on Render and other managed platforms). DB_CONNECTION decides the PDO driver.
until php -r '
$conn = getenv("DB_CONNECTION") ?: "mysql";
$host = getenv("DB_HOST") ?: "127.0.0.1";
$port = getenv("DB_PORT") ?: ($conn === "pgsql" ? "5432" : "3306");
$name = getenv("DB_DATABASE");
$dsn  = $conn . ":host=" . $host . ";port=" . $port . ";dbname=" . $name;
try {
    new PDO($dsn, getenv("DB_USERNAME"), getenv("DB_PASSWORD"));
    exit(0);
} catch (Throwable $e) {
    exit(1);
}
'; do
    echo "Waiting for the database..."
    sleep 2
done

# Managed platforms may supply APP_KEY without the base64: prefix, or not at
# all. Laravel refuses anything that is not base64:<32 bytes>, so normalise it
# here instead of baking a secret into the repository.
case "${APP_KEY:-}" in
    base64:*) ;;
    *)
        export APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
        echo "APP_KEY missing or without the base64 prefix: generated for this boot."
        ;;
esac

if [ "${DEMO_FRESH:-false}" = "true" ]; then
    php artisan migrate:fresh --seed --force
else
    php artisan migrate --force
fi

php artisan config:clear

exec "$@"
