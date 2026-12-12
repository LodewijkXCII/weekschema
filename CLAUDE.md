# Weekschema -- context voor Claude Agent

Gedeelde weekmenu-planner voor 2 personen (huishouden): recepten met
macro-tracking, een weekbord, boodschappenlijst, en een fullscreen
kiosk-weergave voor een keukentablet.

## Stack
- **Nuxt 3** -- frontend (Vue) + server API routes (Nitro)
- **Tailwind CSS v4** -- design tokens (OKLCH-kleuren, Bricolage Grotesque
  + DM Sans) in `assets/css/main.css`; opzet van een Lovable-referentieontwerp,
  kleurschema eigen: tomaatrood (primary) op crème, aubergine tekst, saffraan
  accent. Kleuren altijd via de tokens, niet hardcoden (uitzondering: de
  placeholder-verlopen in `RecipeThumb.vue` en het app-icoon `public/icon.svg`,
  de PNG-iconen daarvan genereer je met `npx @vite-pwa/assets-generator`,
  dat `pwa-assets.config.ts` leest: minimal-2023-maten zonder witte rand).
  `layouts/default.vue` is de normale app-chrome: bovenin alleen Week,
  Boodschappen en Recepten; Ingrediënten, Trends, Kiosk, Instellingen,
  "Wat is nieuw", de versie en Uitloggen staan in de footer.
  `layouts/kiosk.vue` is bewust kaal (geen nav) voor `pages/kiosk.vue`.
- **Drizzle ORM** + **Postgres** -- data
- **better-auth** -- login, email/wachtwoord, gedeeld tussen 2 accounts
  via een uitnodigingscode (zie households/householdMembers)
- **Anthropic Claude API** (`server/utils/claude.ts`) -- recept-import
  vanaf URL/tekst/foto, met een eigen `ANTHROPIC_API_KEY` (kosten op het
  eigen account van de gebruiker, geen gedeelde key). Instagram/TikTok-links
  worden apart behandeld in `server/utils/recipeImport.ts` (caption uit de
  pagina-JSON resp. `og:description`, met een specifieke User-Agent per
  platform); Android kan posts direct delen naar `/recipes/new` via
  `share_target` in het PWA-manifest (`nuxt.config.ts`).
- Deploy: zelf gehost via Docker Compose op een Raspberry Pi, alleen
  bereikbaar binnen het thuisnetwerk plus via **Twingate** voor toegang van
  buitenaf (geen publieke poorten). Deploys gaan automatisch via GitHub
  Actions bij een push naar `main` op de publieke repo
  `LodewijkXCII/weekschema`; het image wordt op een amd64-runner gebouwd en
  naar `ghcr.io/lodewijkxcii/weekschema` gepusht, de server pullt alleen
  (nooit op de server bouwen, dat legde de Pi plat). In overstap (dec 2026):
  de server verhuist van de Pi naar een x86-mini-pc (192.168.0.217, poort
  3070, naast andere Docker-stacks); de Pi wordt alleen nog kiosk-scherm
  (zie `.github/workflows/deploy.yml`, `docker-compose.prod.yml`,
  `deploy.sh` en `DEPLOY.md` voor de volledige eenmalige server-setup).

## Belangrijke domeinregels
- Er zijn **5 vaste eetmomenten per dag**: ontbijt, tussendoor, lunch,
  tussendoor, diner (`ontbijt`, `tussendoor_1`, `lunch`, `tussendoor_2`,
  `diner` -- zie `composables/useMealMoments.ts` en
  `server/db/schema.ts:MEAL_MOMENTS`). Deze volgorde en namen niet
  veranderen zonder de UI en API mee te updaten.
- Een recept heeft één of meer **categorieën** (`recipes.categorieen`,
  text[] uit ontbijt/lunch/diner/tussendoor, bv. lunch én diner). Het
  weekbord biedt een recept alleen aan bij een eetmoment waarvan de
  categorie erin staat. Validatie (minstens één, vaste volgorde):
  `server/utils/recipeCategorieen.ts`.
- Macro's (kcal/eiwit/vet/koolhydraten) worden altijd opgeslagen **per
  100 gram** op het ingrediënt, en berekend/opgeteld server-side (nooit
  client-side hardcoden).
- Een recept-ingrediënt bewaart zowel de **ingevoerde** hoeveelheid+eenheid
  (`hoeveelheid`/`eenheid` -- gram/ml/l/eetlepel/theelepel/snufje/stuks,
  puur voor weergave "tijdens het koken") als de omgerekende
  `hoeveelheidGram` (de enige bron van waarheid voor macro-berekeningen).
  Die omrekening gebeurt altijd server-side
  (`server/utils/ingredientUnits.ts`), nooit op een door de client
  aangeleverde `hoeveelheidGram` vertrouwd. De eenheid "stuks" heeft geen
  vaste factor -- die gebruikt `gramPerStuk` van het gekozen ingrediënt
  zelf, en faalt met een duidelijke fout als dat niet is ingesteld.
- Een receptregel kan ook naar een **ander recept** verwijzen
  (`subRecipeId` i.p.v. `ingredientId`, nooit allebei -- check-constraint),
  bv. een pizzabodem in een pizza. Zo'n regel gaat in `portie` of `gram`
  (gram = aandeel van het rauwe ingrediëntengewicht van het subrecept).
  Macro's, boodschappenlijst, trends en allergenen klappen subrecepten uit
  via `flattenRecipe()` in `server/utils/recipeTree.ts` (gedeeld door client
  en server); de API hangt subrecepten eraan als `ri.subRecipe` via
  `hydrateSubRecipes()` in `server/utils/recipeIngredients.ts`, waar ook de
  validatie (incl. kringverwijzingen) zit. Bij subrecept-regels is
  `hoeveelheidGram` alleen een momentopname; er wordt live gerekend met
  hoeveelheid+eenheid t.o.v. het huidige subrecept. Een recept dat nog als
  onderdeel wordt gebruikt kan niet verwijderd worden.
- Ingrediënten uit een geïmporteerd recept worden alleen **automatisch**
  gekoppeld aan een bestaand ingrediënt bij een exacte naamsovereenkomst.
  Een bevat-relatie of gedeeld eerste woord (bv. "sweet soy sauce" vs.
  "soy sauce") wordt hooguit een klikbare suggestie, nooit stilzwijgend
  samengevoegd -- verschillende varianten kunnen echt andere macro's hebben.
- Een `weekPlan` heeft altijd precies 7 dagen x 5 momenten = 35
  `mealSlots`, aangemaakt bij het eerste bezoek aan die week
  (`server/api/weekplans/[week].get.ts`). `weekStart` is altijd een
  **maandag**: de client rekent met lokale datums (`isoDate()` in
  `composables/useWeek.ts`, nooit `toISOString()` -- dat gaf vroeger de
  zondag ervóór), en de server zet elke aangevraagde datum om naar de
  maandag van die week (een zondag naar de maandag erna). Slots worden nooit los
  aangemaakt/verwijderd, alleen hun `recipeId` wordt gezet/leeggemaakt.
- Elk `mealSlot` heeft een optioneel `personen` (stapjes van 0,5), in te
  stellen per vakje op het weekbord. `null` = standaard: 2,5 bij ontbijt en
  diner, anders het aantal porties van het recept (1 voor een los
  ingrediënt) -- zie `slotPersonen()` in `composables/useMealMoments.ts`. De
  boodschappenlijst schaalt hier per vakje op.
- De boodschappenlijst zelf wordt nooit opgeslagen (volgt live uit het
  weekbord); alleen de stand per week in `shopping_lists`: uitgesloten
  gerechten (`r:<recipeId>`/`i:<ingredientId>`), gekochte items en
  basisvoorraad die op is (op ingrediëntnaam). Wijzigingen gaan per klik als
  aan/uit-operatie (`PATCH /api/boodschappen/:weekPlanId`) zodat twee mensen
  tegelijk kunnen afvinken; de pagina ververst elke 10 s.
- Alle data is scoped op `householdId`, niet op losse users -- elke
  API-route gebruikt `requireHousehold(event)` uit
  `server/utils/session.ts` om dit af te dwingen.
- Voedingswaarden komen live van Albert Heijn (onofficiële mobiele
  app-API, `server/utils/ahApi.ts`) met NEVO (RIVM/Voedingscentrum,
  `server/utils/nevo.ts`) als fallback voor generieke/rauwe ingrediënten
  (NEVO staat altijd vóórop in de resultaten voor dat soort zoekopdrachten).
  Het NEVO-databestand staat **niet** in git (licentievoorwaarden) --
  ontbreekt het lokaal, dan valt de zoekfunctie vanzelf terug op alleen AH.

## Status / nog te doen
- Draait lokaal via Docker Compose (`docker compose up`) en wordt actief
  ontwikkeld/getest; `server/db/auth-schema.ts` is al gegenereerd via
  `npm run auth:generate`, geen placeholder meer.
- Dev-login: `admin@test.nl` / `admin`, aangemaakt door
  `server/plugins/devAdmin.ts` (alleen in de dev-server, nooit in productie).
  Dat account wordt automatisch lid van het actieve huishouden (laatst
  geplande week) en telt dus mee als huishoudlid, bv. bij "wie kookt".
- Grotendeels compleet: weekbord (dagkaarten in een meeschalend raster,
  acties per vakje via een ⋯-menu, week kopiëren, auto-vullen, notities,
  "wie kookt", meerdere doelprofielen -- bewust géén drag&drop meer),
  receptdetail (subrecepten openen in hetzelfde paneel, geschaald naar wat het
  hoofdgerecht nodig heeft), recepten (favorieten,
  tags, duimpjes, portie-schuifje, kook-modus, import via URL/tekst/foto),
  ingrediënten (overzicht, live AH/NEVO-zoeken, bewerken, zoekbare
  ingrediënt-picker), boodschappenlijst (gesorteerd op winkelcategorie),
  trends, en de kiosk-weergave voor een keukentablet.
- Nog te doen: de Broodje Dunner-recepten handmatig overtypen via de
  bestaande invoerformulieren; op de Pi de Twingate Resources/Service
  Account/GitHub-secrets afmaken zodat automatische deploys ook echt
  werken (zie `DEPLOY.md` stap 6 t/m 9).

## Changelog
Bij elke merkbare wijziging een regel toevoegen aan `CHANGELOG` in
`composables/useChangelog.ts` (getoond op `/changelog`): in gewone taal,
vanuit de gebruiker gezien, met soort nieuw/verbeterd/opgelost/techniek.
Nieuwste dag bovenaan; een nieuwe dag laat het stipje bij "Wat is nieuw" in
de header weer verschijnen.

Zie `README.md` voor volledige setup- en deploy-instructies.
