#!/bin/sh
# Saves the database to backups/ and keeps the newest 7 files. Run on the server.
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups
file="backups/jetboot-$(date +%F-%H%M).dump"
docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U postgres -Fc saas_chatbot > "$file.tmp"
mv "$file.tmp" "$file"
ls -1t backups/*.dump | tail -n +8 | xargs -r rm --
echo "Saved $file"
