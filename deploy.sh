#!/usr/bin/env bash
# Draait OP de server (via SSH vanuit GitHub Actions, of handmatig). Haalt de
# laatste main-branch op (voor compose-bestand en dit script), pullt het
# image dat GitHub Actions al gebouwd heeft (ghcr.io, zie deploy.yml) en
# herstart de stack, met een pending-migratie erna. Er wordt hier dus niet
# meer gebouwd -- dat legde de Pi plat. Verwacht dat dit script al in de
# gekloonde repo staat, bv. ~/docker-containers/weekschema/deploy.sh, met een .env ernaast
# (niet in git). IMAGE_TAG (een commit-sha) kiest een specifiek image;
# zonder IMAGE_TAG wordt :latest gebruikt.
#
# Alles staat in main(): `git reset` hieronder kan dit bestand zelf
# vervangen terwijl bash het nog leest. Door de functie leest bash eerst het
# hele script in voordat er iets draait.
set -euo pipefail

main() {
  cd "$(dirname "$0")"

  git fetch origin main
  git reset --hard origin/main

  export IMAGE_TAG="${IMAGE_TAG:-latest}"
  local git_sha
  git_sha="$(git rev-parse HEAD)"
  echo "Deploy van image-tag $IMAGE_TAG (repo op commit $git_sha)"

  docker compose -f docker-compose.prod.yml pull app
  docker compose -f docker-compose.prod.yml up -d --remove-orphans

  # Backup vóór de migraties, voor het geval een datamigratie verkeerd uitpakt.
  # Terugzetten: gunzip -c backups/<bestand>.sql.gz | docker compose -f
  # docker-compose.prod.yml exec -T db psql -U weekplanner weekplanner
  # (op een lege database). Alleen de laatste 10 blijven bewaard.
  mkdir -p backups
  docker compose -f docker-compose.prod.yml exec -T db pg_dump -U weekplanner weekplanner \
    | gzip > "backups/weekplanner-$(date +%Y%m%d-%H%M%S)-${git_sha:0:7}.sql.gz"
  ls -1t backups/weekplanner-*.sql.gz | tail -n +11 | xargs -r rm --

  docker compose -f docker-compose.prod.yml exec -T app npm run db:migrate

  # Oude images (vorige commits) opruimen zodat de schijf niet vollopt.
  # -a is nodig omdat elke deploy een eigen tag heeft, dus oude images zijn
  # niet "dangling". Alleen images met het weekschema-label (zie Dockerfile):
  # op deze server draaien ook andere stacks, die laten we met rust.
  docker image prune -af --filter "label=app=weekschema"
}

main "$@"
