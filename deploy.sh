#!/usr/bin/env bash
# Draait OP de server (via SSH vanuit GitHub Actions, of handmatig). Haalt de
# laatste main-branch op, bouwt een nieuwe image en herstart de stack, met
# een pending-migratie erna. Verwacht dat dit script al in de gekloonde repo
# staat, bv. /opt/weekschema/deploy.sh, met een .env ernaast (niet in git).
set -euo pipefail
cd "$(dirname "$0")"

git fetch origin main
git reset --hard origin/main

# Versie-indicator (header van de app): welke commit hier draait.
export GIT_SHA="$(git rev-parse HEAD)"
export BUILD_TIME="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "Deploy van commit $GIT_SHA"

docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d

# Backup vóór de migraties, voor het geval een datamigratie verkeerd uitpakt.
# Terugzetten: gunzip -c backups/<bestand>.sql.gz | docker compose -f
# docker-compose.prod.yml exec -T db psql -U weekplanner weekplanner
# (op een lege database). Alleen de laatste 10 blijven bewaard.
mkdir -p backups
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U weekplanner weekplanner \
  | gzip > "backups/weekplanner-$(date +%Y%m%d-%H%M%S)-${GIT_SHA:0:7}.sql.gz"
ls -1t backups/weekplanner-*.sql.gz | tail -n +11 | xargs -r rm --

docker compose -f docker-compose.prod.yml exec -T app npm run db:migrate

# Oude, ongebruikte images opruimen zodat de schijf niet vollopt na elke deploy.
docker image prune -f
