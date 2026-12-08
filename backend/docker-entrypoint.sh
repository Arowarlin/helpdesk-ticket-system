#!/bin/sh
set -e

until php -r '
try {
    $dsn = "mysql:host=" . getenv("DB_HOST") . ";port=" . getenv("DB_PORT") . ";dbname=" . getenv("DB_DATABASE");
    new PDO($dsn, getenv("DB_USERNAME"), getenv("DB_PASSWORD"));
    exit(0);
} catch (Throwable $e) {
    exit(1);
}
'; do
    echo "Waiting for MySQL..."
    sleep 2
done

if [ "${DEMO_FRESH:-false}" = "true" ]; then
    php artisan migrate:fresh --seed --force
else
    php artisan migrate --force
fi

php artisan config:clear

exec "$@"
