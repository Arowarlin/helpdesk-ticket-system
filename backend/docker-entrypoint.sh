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

if [ "${DEMO_FRESH:-false}" = "true" ]; then
    php artisan migrate:fresh --seed --force
else
    php artisan migrate --force
fi

php artisan config:clear

exec "$@"
