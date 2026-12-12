FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps
COPY . .
# Zorgt dat deze map altijd bestaat, ook als het (licentiegebonden, niet
# gecommit -- zie .gitignore) NEVO-databestand niet aanwezig is. Anders
# faalt de COPY hieronder in de run-stage hard op een ontbrekend pad.
RUN mkdir -p server/utils/NEVO
# Commit + bouwmoment, meegegeven door deploy.sh (.git zit niet in de
# build-context, zie .dockerignore). Wordt in nuxt.config.ts ingebakken als
# versie-indicator in de header. Bewust pas hier gedeclareerd, zodat een
# nieuwe commit de npm install-laag hierboven niet ongeldig maakt.
ARG GIT_SHA=unknown
ARG BUILD_TIME=unknown
ENV GIT_SHA=$GIT_SHA BUILD_TIME=$BUILD_TIME
RUN npm run build

FROM node:22-slim AS run
# app=weekschema: deploy.sh ruimt alleen images met dit label op.
# image.source koppelt het ghcr.io-package aan de GitHub-repo.
LABEL app=weekschema \
      org.opencontainers.image.source=https://github.com/LodewijkXCII/weekschema
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/.output ./.output
# node_modules + drizzle-config/migrations blijven nodig na de build, puur om
# `npm run db:migrate` (drizzle-kit) in dit image te kunnen draaien bij elke
# deploy -- de Nuxt-server zelf draait alleen op .output.
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=build /app/drizzle ./drizzle
# NEVO-fallback voor ingrediëntenzoekopdrachten (server/utils/nevo.ts) --
# leeg als het databestand niet aanwezig was bij het bouwen, dan valt die
# zoekfunctie vanzelf terug op alleen Albert Heijn.
COPY --from=build /app/server/utils/NEVO ./server/utils/NEVO
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
