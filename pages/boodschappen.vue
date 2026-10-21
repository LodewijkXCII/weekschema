<template>
  <div class="mx-auto max-w-[900px] px-4 py-6 lg:px-6">
    <PageHeader
      :icon="ShoppingCart"
      title="Boodschappenlijst"
      :subtitle="teKopen.length ? `${gekochtCount} van ${teKopen.length} in je mandje` : 'Automatisch uit je planning'"
    >
      <NuxtLink :to="`/?week=${isoDate(weekStart)}`" class="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-foreground no-underline transition-colors hover:bg-secondary">
        <ArrowLeft class="size-4" /> Planner
      </NuxtLink>
    </PageHeader>

    <div class="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-3 py-2 shadow-soft">
      <button type="button" aria-label="Vorige week" class="grid size-9 place-items-center rounded-xl border border-border transition-colors hover:bg-secondary" @click="shiftWeek(-1)">
        <ChevronLeft class="size-4" />
      </button>
      <div class="text-center">
        <div class="font-display font-semibold">Week van {{ formatWeekDate(weekStart) }}</div>
      </div>
      <button type="button" aria-label="Volgende week" class="grid size-9 place-items-center rounded-xl border border-border transition-colors hover:bg-secondary" @click="shiftWeek(1)">
        <ChevronRight class="size-4" />
      </button>
    </div>

    <div v-if="!plan || !standGeladen" class="text-sm text-muted-foreground">Laden…</div>

    <template v-else>
      <div v-if="gerechten.length === 0" class="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
        Er staan nog geen gerechten in deze week. <NuxtLink :to="`/?week=${isoDate(weekStart)}`" class="font-medium text-primary underline-offset-4 hover:underline">Vul eerst het weekbord in</NuxtLink>.
      </div>

      <template v-else>
        <!-- 1. Welke gerechten van deze week moeten er gekocht worden? -->
        <section class="mb-5 overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
            <div>
              <h2 class="font-display text-base font-semibold">Wat moet er gekocht worden?</h2>
              <p class="text-xs text-muted-foreground">{{ gekozenGerechten.length }} van {{ gerechten.length }} gerechten op de lijst</p>
            </div>
            <div class="flex gap-1.5">
              <button type="button" class="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-secondary" @click="zet('uitgesloten', gerechten.map((g) => g.key), false)">Alles</button>
              <button type="button" class="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-secondary" @click="zet('uitgesloten', gerechten.map((g) => g.key), true)">Niets</button>
            </div>
          </div>
          <label
            v-for="g in gerechten"
            :key="g.key"
            class="flex cursor-pointer items-center gap-3 border-b border-border px-3.5 py-2.5 last:border-b-0 hover:bg-secondary/40"
          >
            <input type="checkbox" :checked="!uitgesloten.has(g.key)" class="size-4 flex-none accent-primary" @change="zet('uitgesloten', [g.key], !($event.target as HTMLInputElement).checked)" />
            <div v-if="g.recipe" class="size-9 flex-none overflow-hidden rounded-lg" :class="uitgesloten.has(g.key) ? 'opacity-40' : ''">
              <RecipeThumb :recipe="g.recipe" fill />
            </div>
            <div v-else class="grid size-9 flex-none place-items-center rounded-lg bg-secondary" :class="uitgesloten.has(g.key) ? 'opacity-40' : ''">
              <Apple class="size-4 text-primary" />
            </div>
            <div class="min-w-0 flex-1" :class="uitgesloten.has(g.key) ? 'text-muted-foreground' : ''">
              <p class="truncate text-sm font-medium" :class="uitgesloten.has(g.key) ? 'line-through' : ''">{{ g.naam }}</p>
              <p class="text-xs text-muted-foreground">{{ g.occurrences }}× deze week<template v-if="g.recipe"> · recept voor {{ g.recipe.porties }} portie(s)</template></p>
            </div>
            <span class="inline-flex shrink-0 items-center gap-1 text-xs tabular-nums text-muted-foreground">
              <template v-if="g.recipe"><Users class="size-3.5" /> {{ g.personen.toLocaleString("nl") }} pers.</template>
              <template v-else>{{ formatAmount(g.gram) }}</template>
            </span>
          </label>
          <p class="border-t border-border bg-secondary/30 px-3.5 py-2 text-[11px] text-muted-foreground">
            Ontbijt en diner gaan standaard uit van {{ PERSONEN_HOOFDMAALTIJD.toLocaleString("nl") }} personen. Meer of minder? Pas het per vakje aan op het
            <NuxtLink :to="`/?week=${isoDate(weekStart)}`" class="font-medium text-primary underline-offset-4 hover:underline">weekbord</NuxtLink>.
          </p>
        </section>

        <!-- 2. De lijst zelf; afvinken = in je mandje. -->
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-display text-base font-semibold">Boodschappen</h2>
          <div class="flex items-center gap-1.5">
            <label class="mr-1 inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
              <input v-model="verbergGekocht" type="checkbox" class="size-3.5 accent-primary" /> Verberg gekocht
            </label>
            <button
              v-if="gekochtCount"
              type="button"
              class="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium hover:bg-secondary"
              @click="zet('gekocht', teKopen.map((i) => i.naam), false)"
            >Vinkjes wissen</button>
          </div>
        </div>

        <p v-if="!teKopen.length" class="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Niets te kopen -- kies hierboven minstens één gerecht.
        </p>
        <p v-else-if="verbergGekocht && gekochtCount === teKopen.length" class="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Alles ligt in je mandje. 🎉
        </p>

        <div v-for="[categorie, items] in zichtbareGroepen" :key="categorie" class="mb-2.5 overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
          <p class="border-b border-border bg-secondary/60 px-3.5 py-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{{ categorie }}</p>
          <label v-for="item in items" :key="item.naam" class="flex cursor-pointer items-center gap-2.5 border-b border-border px-3.5 py-2.5 last:border-b-0">
            <input type="checkbox" :checked="gekocht.has(item.naam)" class="size-5 accent-primary" @change="zet('gekocht', [item.naam], ($event.target as HTMLInputElement).checked)" />
            <span class="flex-1 text-sm" :class="gekocht.has(item.naam) ? 'text-muted-foreground line-through' : ''">{{ item.naam }}</span>
            <span class="text-xs tabular-nums text-muted-foreground">{{ formatAmount(item.gram) }}</span>
          </label>
        </div>

        <!-- 3. Basisvoorraad: alleen mee als het op is. -->
        <div v-if="basisItems.length" class="mt-5 overflow-hidden rounded-2xl border border-dashed border-border bg-card shadow-soft">
          <div class="border-b border-border bg-secondary/60 px-3.5 py-2">
            <p class="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Niet vergeten</p>
            <p class="mt-0.5 text-xs text-muted-foreground">Basisvoorraad -- meestal al in huis. Vink aan wat op is, dan komt het op de lijst.</p>
          </div>
          <label v-for="item in basisItems" :key="item.naam" class="flex cursor-pointer items-center gap-2.5 border-b border-border px-3.5 py-2 last:border-b-0">
            <input type="checkbox" :checked="basisNodig.has(item.naam)" class="size-4 accent-primary" @change="zet('basisNodig', [item.naam], ($event.target as HTMLInputElement).checked)" />
            <span class="flex-1 text-sm">{{ item.naam }} <span v-if="basisNodig.has(item.naam)" class="ml-1 text-[11px] font-medium text-primary">op de lijst</span></span>
            <span class="text-xs tabular-nums text-muted-foreground">{{ formatAmount(item.gram) }}</span>
          </label>
        </div>

        <p v-if="opslaanFout" class="mt-3 text-sm text-destructive">{{ opslaanFout }}</p>

        <h2 class="mt-6 mb-2 text-base font-display font-semibold">Exporteren</h2>
        <p class="mb-3 text-xs text-muted-foreground">
          Een echte koppeling met de Albert Heijn-boodschappenlijst is er nog niet. Kopieer de nog niet gekochte items en plak ze in de AH-app.
        </p>
        <div class="rounded-2xl border border-border bg-card p-4 shadow-soft">
          <textarea readonly rows="8" class="w-full resize-y rounded-xl border border-border bg-background p-2.5 font-sans text-sm outline-none">{{ exportText }}</textarea>
          <div class="mt-2.5 flex items-center gap-3">
            <button type="button" class="inline-flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90" @click="copyList">
              <Copy class="size-4" /> {{ copied ? "Gekopieerd ✓" : "Kopieer lijst" }}
            </button>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ShoppingCart, ArrowLeft, ChevronLeft, ChevronRight, Copy, Apple, Users } from "lucide-vue-next";
import { isoDate, formatWeekDate, weekStartFromQuery } from "~/composables/useWeek";
import { PERSONEN_HOOFDMAALTIJD, slotPersonen } from "~/composables/useMealMoments";
import { flattenRecipe } from "~/server/utils/recipeTree";

useHead({ title: "Boodschappenlijst" });

const route = useRoute();

const weekStart = ref(weekStartFromQuery(route.query.week));
const plan = ref<any>(null);
const copied = ref(false);
const verbergGekocht = ref(false);

// --- opgeslagen stand (gedeeld met de rest van het huishouden) -------------

type Veld = "uitgesloten" | "gekocht" | "basisNodig";
const stand = ref<Record<Veld, string[]>>({ uitgesloten: [], gekocht: [], basisNodig: [] });
const standGeladen = ref(false);
const opslaanFout = ref("");
// Lopende wijzigingen: zolang die onderweg zijn, de periodieke verversing
// overslaan, anders springt een net gezet vinkje even terug.
let bezig = 0;

const uitgesloten = computed(() => new Set(stand.value.uitgesloten));
const gekocht = computed(() => new Set(stand.value.gekocht));
const basisNodig = computed(() => new Set(stand.value.basisNodig));

async function loadWeek() {
  standGeladen.value = false;
  plan.value = await $fetch(`/api/weekplans/${isoDate(weekStart.value)}`);
  await loadStand();
}

async function loadStand() {
  if (!plan.value) return;
  stand.value = await $fetch<any>(`/api/boodschappen/${plan.value.plan.id}`);
  standGeladen.value = true;
}

// Meteen lokaal bijwerken (snel in de winkel), dan opslaan. De server
// antwoordt met de complete stand, inclusief wat de ander intussen deed.
async function zet(veld: Veld, keys: string[], aan: boolean) {
  const set = new Set(stand.value[veld]);
  for (const k of keys) aan ? set.add(k) : set.delete(k);
  stand.value = { ...stand.value, [veld]: [...set] };

  bezig++;
  opslaanFout.value = "";
  try {
    const nieuw = await $fetch<any>(`/api/boodschappen/${plan.value.plan.id}`, { method: "PATCH", body: { veld, keys, aan } });
    if (bezig === 1) stand.value = nieuw;
  } catch {
    opslaanFout.value = "Opslaan mislukt -- controleer je verbinding.";
    await loadStand();
  } finally {
    bezig--;
  }
}

// Elke 10 seconden (en bij terugkeren naar de app) de stand verversen, zodat
// je ziet wat de ander al in het mandje heeft gedaan.
let timer: ReturnType<typeof setInterval> | undefined;
function ververs() {
  if (!bezig && document.visibilityState === "visible") loadStand().catch(() => {});
}

function shiftWeek(delta: number) {
  const d = new Date(weekStart.value);
  d.setDate(d.getDate() + delta * 7);
  weekStart.value = d;
  loadWeek();
}

// --- gerechten van deze week ------------------------------------------------

interface Gerecht {
  key: string;
  naam: string;
  recipe?: any;
  ingredient?: any;
  occurrences: number;
  personen: number;
  // Alleen voor losse ingrediënten: totale grammen deze week.
  gram: number;
}

// Recepten opgeteld per recept (hoe vaak, voor hoeveel personen in totaal),
// losse ingrediënten per ingrediënt (hoeveelheid is per persoon, dus keer
// het aantal personen van dat vakje). Recepten eerst, dan losse items.
const gerechten = computed<Gerecht[]>(() => {
  const map = new Map<string, Gerecht>();
  for (const slot of plan.value?.slots ?? []) {
    const personen = slotPersonen(slot);
    if (slot.recipe) {
      const key = `r:${slot.recipe.id}`;
      const g = map.get(key) ?? { key, naam: slot.recipe.naam, recipe: slot.recipe, occurrences: 0, personen: 0, gram: 0 };
      g.occurrences++;
      g.personen += personen;
      map.set(key, g);
    } else if (slot.ingredient && slot.ingredientHoeveelheidGram) {
      const key = `i:${slot.ingredient.id}`;
      const g = map.get(key) ?? { key, naam: slot.ingredient.naam, ingredient: slot.ingredient, occurrences: 0, personen: 0, gram: 0 };
      g.occurrences++;
      g.gram += slot.ingredientHoeveelheidGram * personen;
      map.set(key, g);
    }
  }
  return [...map.values()].sort((a, b) => Number(!!a.ingredient) - Number(!!b.ingredient) || a.naam.localeCompare(b.naam, "nl"));
});

const gekozenGerechten = computed(() => gerechten.value.filter((g) => !uitgesloten.value.has(g.key)));

// --- de lijst -----------------------------------------------------------------

interface ShoppingItem {
  naam: string;
  gram: number;
  winkelCategorie: string | null;
  basisvoorraad: boolean;
}

// Alle ingrediënten van de gekozen gerechten, opgeteld per naam.
const shoppingList = computed(() => {
  const totals = new Map<string, ShoppingItem>();
  function add(ingredient: any, grams: number) {
    const existing = totals.get(ingredient.naam);
    if (existing) {
      existing.gram += grams;
    } else {
      totals.set(ingredient.naam, {
        naam: ingredient.naam,
        gram: grams,
        winkelCategorie: ingredient.winkelCategorie ?? null,
        basisvoorraad: ingredient.basisvoorraad ?? false
      });
    }
  }
  for (const g of gekozenGerechten.value) {
    if (g.recipe) {
      const factor = g.personen / g.recipe.porties;
      // Subrecepten (bv. een pizzabodem) uitgeklapt tot hun eigen ingrediënten.
      for (const { ingredient, gram } of flattenRecipe(g.recipe)) add(ingredient, gram * factor);
    } else {
      add(g.ingredient, g.gram);
    }
  }
  return [...totals.values()].sort((a, b) => a.naam.localeCompare(b.naam, "nl"));
});

// Wat er echt gekocht moet worden: alles behalve basisvoorraad, plus
// basisvoorraad die als "op" is aangevinkt.
const teKopen = computed(() => shoppingList.value.filter((i) => !i.basisvoorraad || basisNodig.value.has(i.naam)));
const basisItems = computed(() => shoppingList.value.filter((i) => i.basisvoorraad));
const gekochtCount = computed(() => teKopen.value.filter((i) => gekocht.value.has(i.naam)).length);

// Gegroepeerd op winkelcategorie voor een overzichtelijke ronde door de
// winkel; zonder categorie onder "Overig" onderaan. Binnen een groep staat
// wat nog gekocht moet worden bovenaan.
const zichtbareGroepen = computed(() => {
  const groups = new Map<string, ShoppingItem[]>();
  for (const item of teKopen.value) {
    if (verbergGekocht.value && gekocht.value.has(item.naam)) continue;
    const key = item.winkelCategorie || "Overig";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }
  for (const items of groups.values()) {
    items.sort((a, b) => Number(gekocht.value.has(a.naam)) - Number(gekocht.value.has(b.naam)) || a.naam.localeCompare(b.naam, "nl"));
  }
  return [...groups.entries()].sort(([a], [b]) => {
    if (a === "Overig") return b === "Overig" ? 0 : 1;
    if (b === "Overig") return -1;
    return a.localeCompare(b, "nl");
  });
});

function formatAmount(gram: number) {
  if (gram >= 1000) return `${(gram / 1000).toLocaleString("nl", { maximumFractionDigits: 1 })}kg`;
  return `${Math.round(gram)}g`;
}

const exportText = computed(() => {
  const lines = teKopen.value
    .filter((i) => !gekocht.value.has(i.naam))
    .map((i) => `- ${i.naam}: ${formatAmount(i.gram)}`);
  return `Boodschappenlijst -- week van ${formatWeekDate(weekStart.value)}\n\n${lines.join("\n")}`;
});

async function copyList() {
  try {
    await navigator.clipboard.writeText(exportText.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch {
    // Klembord-API niet beschikbaar/geweigerd -- de tekst staat al zichtbaar
    // in het tekstvak hierboven, dus handmatig selecteren+kopiëren kan altijd.
  }
}

onMounted(() => {
  loadWeek();
  timer = setInterval(ververs, 10_000);
  document.addEventListener("visibilitychange", ververs);
});

onBeforeUnmount(() => {
  clearInterval(timer);
  document.removeEventListener("visibilitychange", ververs);
});

// Als er (bv. via een link) naar een andere week genavigeerd wordt zonder
// dat de pagina opnieuw gemount wordt.
watch(
  () => route.query.week,
  (week) => {
    if (typeof week !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(week)) return;
    weekStart.value = new Date(week + "T00:00:00");
    loadWeek();
  }
);
</script>
