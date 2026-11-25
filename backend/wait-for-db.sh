#!/bin/bash
set -euo pipefail

if [ -f /run/secrets/jwt_secret ]; then
  export JWT_SECRET_KEY="$(cat /run/secrets/jwt_secret)"
fi

if [ -f /run/secrets/postgres_password ]; then
  PGPASS="$(cat /run/secrets/postgres_password)"
  export DATABASE_URL="postgresql://${POSTGRES_USER}:$(python -c 'import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))' "$PGPASS")@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}"
  export PGPASSWORD="$PGPASS"
fi

echo "Waiting for Postgres..."
until pg_isready -h db -U "$POSTGRES_USER" -d "$POSTGRES_DB"; do
  sleep 1
done

echo "Postgres is ready!"
cd /app
flask db upgrade
echo "🚀 Starting Flask app..."
exec "$@"
