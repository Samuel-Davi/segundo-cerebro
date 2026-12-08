#!/bin/sh
# Applies pending migrations, then starts the given command.
set -e

echo "[entrypoint] applying database migrations"
node_modules/.bin/prisma migrate deploy

exec "$@"
