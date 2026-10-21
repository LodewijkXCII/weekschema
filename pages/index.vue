<template>
  <div class="mx-auto w-full max-w-[1800px] px-4 py-6 lg:px-8">
    <header class="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <h1 class="font-display text-2xl font-bold text-foreground sm:text-3xl">Week van {{ formatWeekDate(weekStart) }}</h1>
          <div class="flex items-center rounded-xl border border-border bg-card p-0.5">
            <button type="button" aria-label="Vorige week" class="grid size-8 place-items-center rounded-lg transition-colors hover:bg-secondary" @click="shiftWeek(-1)">
              <ChevronLeft class="size-4" />
            </button>
            <button type="button" aria-label="Volgende week" class="grid size-8 place-items-center rounded-lg transition-colors hover:bg-secondary" @click="shiftWeek(1)">
              <ChevronRight class="size-4" />
            </button>
          </div>
          <button v-if="!isCurrentWeek" type="button" class="rounded-lg px-2 py-1 text-sm font-medium text-primary hover:bg-primary/10" @click="goToday">Naar deze week</button>
        </div>
        <p v-if="plan" class="mt-1 text-sm text-muted-foreground tabular-nums">
          {{ totalDishesCount }} van 35 eetmomenten gepland
          <template v-if="avgKcalPerDay"> · gemiddeld {{ avgKcalPerDay.toLocaleString("nl") }} kcal per dag</template>
        </p>
      </div>

      <div class="flex items-center gap-2">
        <TargetProfileSelect v-model="activeProfileId" :profiles="targetProfiles" />
        <NuxtLink :to="`/boodschappen?week=${isoDate(weekStart)}`" class="inline-flex items-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground no-underline transition-opacity hover:opacity-90">
          <ShoppingCart class="size-4" /> Boodschappen
        </NuxtLink>
        <div class="relative">
          <button
            type="button"
            aria-label="Meer"
            title="Meer"
            class="grid size-9 place-items-center rounded-xl border border-border bg-card transition-colors hover:bg-secondary"
            @click="weekMenuOpen = !weekMenuOpen"
          >
            <MoreHorizontal class="size-4" />
          </button>
          <template v-if="weekMenuOpen">
            <div class="fixed inset-0 z-30" @click="weekMenuOpen = false"></div>
            <div class="absolute top-full right-0 z-40 mt-1 w-56 rounded-xl border border-border bg-popover p-1 text-sm shadow-lift">
              <button type="button" class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-secondary" @click="weekMenuOpen = false; copyPreviousWeek()">
                <ClipboardCopy class="size-4" /> Kopieer vorige week
              </button>
              <button type="button" class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-secondary" @click="weekMenuOpen = false; autoFillWeek()">
                <Wand2 class="size-4" /> Lege vakjes automatisch vullen
              </button>
            </div>
          </template>
        </div>
      </div>
    </header>

    <div v-if="!plan" class="text-sm text-muted-foreground">Laden…</div>

    <template v-else>
      <!-- Mobiel: dagkiezer, en daaronder alleen de kaart van die dag. -->
      <div class="mb-3 grid grid-cols-7 gap-1 md:hidden">
        <button
          v-for="dag in WEEK_DAGEN"
          :key="'m-' + dag.key"
          type="button"
          class="rounded-xl border px-0.5 py-2 text-center transition-colors"
          :class="dag.key === mobileDag ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card'"
          @click="selectMobileDag(dag.key)"
        >
          <p class="text-[11px] font-semibold uppercase" :class="dag.key === mobileDag ? '' : isToday(dag.key) ? 'text-primary' : 'text-muted-foreground'">{{ dag.label.slice(0, 2) }}</p>
          <p class="text-xs font-bold tabular-nums">{{ formatDayDate(dateForDag(weekStart, dag.key)) }}</p>
        </button>
      </div>

      <!-- Eén kaart per dag; het raster schaalt mee met de schermbreedte
           (1 / 2 / 4 / 7 naast elkaar) i.p.v. een tabel met vaste breedte. -->
      <div class="grid gap-3 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <section
          v-for="dag in WEEK_DAGEN"
          :key="dag.key"
          class="flex-col rounded-2xl border bg-card shadow-soft"
          :class="[
            isToday(dag.key) ? 'border-primary/60 ring-2 ring-primary/15' : 'border-border',
            dag.key === mobileDag ? 'flex' : 'hidden md:flex'
          ]"
        >
          <header class="flex items-baseline justify-between gap-2 px-3 pt-3 pb-1">
            <h2 class="font-display text-base font-semibold" :class="isToday(dag.key) ? 'text-primary' : ''">{{ dag.label }}</h2>
            <span v-if="isToday(dag.key)" class="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground uppercase">Vandaag</span>
            <span v-else class="text-xs tabular-nums text-muted-foreground">{{ formatDayDate(dateForDag(weekStart, dag.key)) }}</span>
          </header>

          <div class="flex-1 px-3">
            <div v-for="moment in MEAL_MOMENTS" :key="moment.key" class="relative py-2">
              <p class="mb-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">{{ momentRowLabel(moment) }}</p>
              <MealSlotItem
                :meal-slot="slotFor(dag.key, moment.key)"
                :kok="kokNaam(slotFor(dag.key, moment.key)?.kokUserId)"
                @open="onFilledClick(dag.key, moment.key, $event)"
                @search="openSearch(dag.key, moment.key, $event)"
                @suggest="suggestRandom(dag.key, moment.key)"
                @notitie="editNotitie(dag.key, moment.key)"
                @kok="cycleKok(dag.key, moment.key)"
                @personen="editPersonen(dag.key, moment.key)"
                @clear="clearSlot(dag.key, moment.key)"
              />
              <RecipeSearchPopover
                v-if="activeCell === dag.key + '|' + moment.key"
                :recipes="recipesForMoment(moment.key)"
                :ingredients="ingredients"
                :categorie-label="RECIPE_CATEGORIE_LABELS[moment.categorie]"
                :align-right="popoverAlignRight"
                :default-mode="popoverDefaultMode(dag.key, moment.key)"
                @choose="chooseRecipe(dag.key, moment.key, $event)"
                @choose-ingredient="chooseIngredient(dag.key, moment.key, $event)"
                @suggest="suggestFromPopover(dag.key, moment.key, $event)"
                @close="closePopover"
              />
            </div>
          </div>

          <footer class="mt-1 border-t border-border px-3 py-2.5">
            <DayTotalBars :totals="dayTotals(dag.key)" :targets="targets" />
          </footer>
        </section>
      </div>
    </template>

    <div v-if="activeCell" class="fixed inset-0 z-10" @click="closePopover"></div>

    <RecipeDetail :recipe="detailRecipe" :personen="detailPersonen" @close="detailRecipe = null" @updated="onDetailUpdated" />
  </div>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight, ShoppingCart, ClipboardCopy, Wand2, MoreHorizontal } from "lucide-vue-next";
import { MEAL_MOMENTS, WEEK_DAGEN, RECIPE_CATEGORIE_LABELS, momentRowLabel, defaultPersonen, slotPersonen } from "~/composables/useMealMoments";
import { mondayOf, isoDate, formatWeekDate, weekStartFromQuery, dateForDag, formatDayDate } from "~/composables/useWeek";
import { emptyMacros, slotMacros, isSlotFilled, ingredientMacros, type Macros } from "~/composables/useMacros";
import { eenheidNaarGram, type IngredientUnitKey } from "~/composables/useIngredientUnits";
import { useTargetProfiles } from "~/composables/useTargetProfiles";

useHead({ title: "Weekplanner" });

const route = useRoute();

const weekStart = ref(weekStartFromQuery(route.query.week));
const plan = ref<any>(null);
const recipes = ref<any[]>([]);
const ingredients = ref<any[]>([]);
const householdMembers = ref<{ userId: string; naam: string }[]>([]);

const detailRecipe = ref<any | null>(null);
const detailPersonen = ref<number | null>(null);
const weekMenuOpen = ref(false);

const activeCell = ref<string | null>(null);
// De zoek-popover is 16rem breed; past dat niet meer rechts van het
// aangeklikte vakje (laatste kolom, smal scherm), dan rechts uitlijnen.
const popoverAlignRight = ref(false);

// Geselecteerde dag in de mobiele dagweergave: vandaag als die in deze week
// valt, anders maandag.
const mobileDag = ref<string>("maandag");

function defaultMobileDag() {
  return WEEK_DAGEN.find((d) => isToday(d.key))?.key ?? "maandag";
}

function selectMobileDag(dag: string) {
  closePopover();
  mobileDag.value = dag;
}

const { targetProfiles, activeProfileId, targets, loadTargets } = useTargetProfiles();

const isCurrentWeek = computed(() => isoDate(weekStart.value) === isoDate(mondayOf(new Date())));

const totalDishesCount = computed(() =>
  WEEK_DAGEN.reduce((sum, dag) => sum + MEAL_MOMENTS.filter((m) => isSlotFilled(slotFor(dag.key, m.key))).length, 0)
);

const avgKcalPerDay = computed(() => {
  const withData = WEEK_DAGEN.filter((dag) => MEAL_MOMENTS.some((m) => isSlotFilled(slotFor(dag.key, m.key))));
  if (!withData.length) return null;
  const total = withData.reduce((sum, dag) => sum + dayTotals(dag.key).kcal, 0);
  return Math.round(total / withData.length);
});

function categorieForMoment(moment: string) {
  return MEAL_MOMENTS.find((m) => m.key === moment)?.categorie;
}

function recipesForMoment(moment: string) {
  const categorie = categorieForMoment(moment);
  return recipes.value.filter((r) => r.categorieen.includes(categorie));
}

function isToday(dagKey: string) {
  return dateForDag(weekStart.value, dagKey).toDateString() === new Date().toDateString();
}

function kokNaam(kokUserId?: string | null) {
  if (!kokUserId) return "";
  return householdMembers.value.find((x) => x.userId === kokUserId)?.naam ?? "";
}

async function loadWeek() {
  plan.value = await $fetch(`/api/weekplans/${isoDate(weekStart.value)}`);
}
async function loadRecipes() {
  recipes.value = await $fetch<any[]>("/api/recipes" as any);
}
async function loadIngredients() {
  ingredients.value = await $fetch<any[]>("/api/ingredients" as any);
}
async function loadHouseholdMembers() {
  householdMembers.value = await $fetch<any[]>("/api/household/members" as any);
}

function shiftWeek(delta: number) {
  closePopover();
  const d = new Date(weekStart.value);
  d.setDate(d.getDate() + delta * 7);
  weekStart.value = d;
  loadWeek();
}

function goToday() {
  closePopover();
  weekStart.value = mondayOf(new Date());
  mobileDag.value = defaultMobileDag();
  loadWeek();
}

function slotFor(dag: string, moment: string) {
  return plan.value?.slots?.find((s: any) => s.dag === dag && s.mealMoment === moment);
}

function dayTotals(dag: string, excludeMoment?: string) {
  const totals = emptyMacros();
  for (const moment of MEAL_MOMENTS) {
    if (moment.key === excludeMoment) continue;
    const p = slotMacros(slotFor(dag, moment.key));
    totals.kcal += p.kcal;
    totals.eiwit += p.eiwit;
    totals.vet += p.vet;
    totals.kh += p.kh;
  }
  return totals;
}

function dagLabel(dag: string) {
  return WEEK_DAGEN.find((d) => d.key === dag)?.label ?? dag;
}

// Past dit recept (of los ingrediënt) met macro's `p` nog binnen de
// dag-doelen, als het in plaats van wat er nu (eventueel) in dit vakje staat
// wordt gezet?
function fitsWithinTargets(dag: string, moment: string, p: Macros) {
  const base = dayTotals(dag, moment);
  return (
    base.kcal + p.kcal <= targets.value.maxKcal &&
    base.eiwit + p.eiwit <= targets.value.maxEiwit &&
    base.vet + p.vet <= targets.value.maxVet &&
    base.kh + p.kh <= targets.value.maxKoolhydraten
  );
}

// Recept: open het detailpaneel. Los ingrediënt heeft geen detail, dus dan
// meteen de zoek-popover om hoeveelheid/keuze aan te passen.
function onFilledClick(dag: string, moment: string, ev: MouseEvent) {
  if (slotFor(dag, moment)?.recipe) openDetail(dag, moment);
  else openSearch(dag, moment, ev);
}

function openDetail(dag: string, moment: string) {
  const slot = slotFor(dag, moment);
  if (!slot?.recipe) return;
  detailPersonen.value = slotPersonen(slot);
  detailRecipe.value = slot.recipe;
}

async function onDetailUpdated() {
  await Promise.all([loadWeek(), loadRecipes()]);
  if (detailRecipe.value) {
    const fresh = recipes.value.find((r) => r.id === detailRecipe.value.id);
    if (fresh) detailRecipe.value = { ...detailRecipe.value, ...fresh };
  }
}

async function clearSlot(dag: string, moment: string) {
  await $fetch<any>("/api/mealslots" as any, {
    method: "POST",
    body: { weekPlanId: plan.value.plan.id, dag, mealMoment: moment, recipeId: null, ingredient: null }
  });
  await loadWeek();
}

async function setSlot(dag: string, moment: string, recipeId: string | null) {
  await $fetch<any>("/api/mealslots" as any, {
    method: "POST",
    body: { weekPlanId: plan.value.plan.id, dag, mealMoment: moment, recipeId }
  });
  await loadWeek();
}

async function editNotitie(dag: string, moment: string) {
  const current = slotFor(dag, moment)?.notitie ?? "";
  const value = prompt("Notitie voor dit vakje (leeg = geen notitie):", current);
  if (value === null) return;
  await $fetch<any>("/api/mealslots" as any, {
    method: "POST",
    body: { weekPlanId: plan.value.plan.id, dag, mealMoment: moment, notitie: value }
  });
  await loadWeek();
}

async function editPersonen(dag: string, moment: string) {
  const slot = slotFor(dag, moment);
  if (!slot) return;
  const standaard = defaultPersonen(slot);
  const value = prompt(
    `Met hoeveel personen eten jullie dit? (stapjes van 0,5; leeg = standaard ${standaard.toLocaleString("nl")})`,
    slot.personen != null ? slot.personen.toLocaleString("nl") : ""
  );
  if (value === null) return;
  let personen: number | null = null;
  if (value.trim()) {
    personen = Number(value.trim().replace(",", "."));
    if (!(personen > 0) || !Number.isInteger(personen * 2)) {
      alert("Vul een aantal in stapjes van 0,5 in (bv. 2 of 2,5).");
      return;
    }
  }
  await $fetch<any>("/api/mealslots" as any, {
    method: "POST",
    body: { weekPlanId: plan.value.plan.id, dag, mealMoment: moment, personen }
  });
  await loadWeek();
}

async function cycleKok(dag: string, moment: string) {
  const currentId = slotFor(dag, moment)?.kokUserId ?? null;
  const ids: (string | null)[] = [null, ...householdMembers.value.map((m) => m.userId)];
  const idx = ids.indexOf(currentId);
  const nextId = ids[(idx + 1) % ids.length];
  await $fetch<any>("/api/mealslots" as any, {
    method: "POST",
    body: { weekPlanId: plan.value.plan.id, dag, mealMoment: moment, kokUserId: nextId }
  });
  await loadWeek();
}

async function copyPreviousWeek() {
  const prevStart = new Date(weekStart.value);
  prevStart.setDate(prevStart.getDate() - 7);
  const prevPlan = await $fetch<any>(`/api/weekplans/${isoDate(prevStart)}`);
  const filledPrev = prevPlan.slots.filter(isSlotFilled);
  if (!filledPrev.length) {
    alert("Vorige week heeft geen ingevulde vakjes om te kopiëren.");
    return;
  }

  const currentFilledCount = plan.value?.slots?.filter(isSlotFilled).length ?? 0;
  if (currentFilledCount > 0) {
    const ok = confirm(`Deze week heeft al ${currentFilledCount} ingevulde vakjes. Overschrijven met vorige week?`);
    if (!ok) return;
  }

  for (const slot of filledPrev) {
    await $fetch<any>("/api/mealslots" as any, {
      method: "POST",
      body: {
        weekPlanId: plan.value.plan.id,
        dag: slot.dag,
        mealMoment: slot.mealMoment,
        personen: slot.personen ?? null,
        ...(slot.recipeId
          ? { recipeId: slot.recipeId }
          : {
              ingredient: {
                ingredientId: slot.ingredientId,
                hoeveelheid: slot.ingredientHoeveelheid,
                eenheid: slot.ingredientEenheid
              }
            })
      }
    });
  }
  await loadWeek();
}

async function autoFillWeek() {
  if (!plan.value) return;
  const emptySlots: { dag: string; moment: string }[] = [];
  for (const dag of WEEK_DAGEN) {
    for (const moment of MEAL_MOMENTS) {
      if (!isSlotFilled(slotFor(dag.key, moment.key))) emptySlots.push({ dag: dag.key, moment: moment.key });
    }
  }
  if (!emptySlots.length) {
    alert("Alle vakjes zijn al ingevuld.");
    return;
  }
  const ok = confirm(`${emptySlots.length} lege vakjes automatisch vullen met suggesties binnen je macro-doelen?`);
  if (!ok) return;

  for (const { dag, moment } of emptySlots) {
    const candidates = recipesForMoment(moment);
    if (!candidates.length) continue;
    const fitting = candidates.filter((r) => fitsWithinTargets(dag, moment, r.perPortie));
    const pick = randomRecipe(fitting.length ? fitting : candidates);
    if (!pick) continue;
    await setSlot(dag, moment, pick.id);
  }
}

function randomRecipe(list: any[]) {
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}

// Vraagt bevestiging als dit recept/ingrediënt de dag-doelen zou
// overschrijden. Geeft true terug als het toegevoegd mag worden (past, of
// gebruiker heeft toch bevestigd), false als het (nog) niet mag doorgaan.
async function confirmIfExceeds(dag: string, moment: string, naam: string, p: Macros) {
  if (fitsWithinTargets(dag, moment, p)) return true;
  return confirm(
    `"${naam}" duwt ${dagLabel(dag)} over je macro-doelen heen. Toch toevoegen?`
  );
}

function openSearch(dag: string, moment: string, ev?: MouseEvent) {
  const rect = (ev?.currentTarget as HTMLElement | null)?.getBoundingClientRect();
  popoverAlignRight.value = !!rect && rect.left + 16 * 16 > window.innerWidth - 8;
  activeCell.value = dag + "|" + moment;
}

// Tussendoortjes zijn meestal één los ingrediënt (handje noten, een
// Breaker), dus daar opent de popover meteen op "Ingrediënt" -- tenzij er
// al een recept in het vakje staat.
function popoverDefaultMode(dag: string, moment: string) {
  const slot = slotFor(dag, moment);
  if (slot?.recipeId) return "recept";
  if (slot?.ingredientId) return "ingredient";
  return categorieForMoment(moment) === "tussendoor" ? "ingredient" : "recept";
}

function closePopover() {
  activeCell.value = null;
}

async function chooseRecipe(dag: string, moment: string, recipe: any) {
  if (!(await confirmIfExceeds(dag, moment, recipe.naam, recipe.perPortie))) return;
  await setSlot(dag, moment, recipe.id);
  closePopover();
}

async function chooseIngredient(
  dag: string,
  moment: string,
  { ingredient, hoeveelheid, eenheid }: { ingredient: any; hoeveelheid: number; eenheid: IngredientUnitKey }
) {
  const gram = eenheidNaarGram(hoeveelheid, eenheid, ingredient.gramPerStuk);
  if (!(await confirmIfExceeds(dag, moment, ingredient.naam, ingredientMacros(ingredient, gram)))) return;
  await $fetch<any>("/api/mealslots" as any, {
    method: "POST",
    body: {
      weekPlanId: plan.value.plan.id,
      dag,
      mealMoment: moment,
      ingredient: { ingredientId: ingredient.id, hoeveelheid, eenheid }
    }
  });
  await loadWeek();
  closePopover();
}

async function suggestRandom(dag: string, moment: string) {
  const categorieLabel = RECIPE_CATEGORIE_LABELS[categorieForMoment(moment) ?? ""];
  const candidates = recipesForMoment(moment);
  if (!candidates.length) {
    alert(`Er zijn nog geen "${categorieLabel}"-recepten om voor te stellen.`);
    return;
  }

  const fitting = candidates.filter((r) => fitsWithinTargets(dag, moment, r.perPortie));
  if (fitting.length) {
    await setSlot(dag, moment, randomRecipe(fitting)!.id);
    return;
  }

  const pick = randomRecipe(candidates)!;
  const ok = confirm(
    `Geen enkel "${categorieLabel}"-recept past nog binnen je macro-doelen voor ${dagLabel(dag)}. Toch "${pick.naam}" toevoegen?`
  );
  if (!ok) return;
  await setSlot(dag, moment, pick.id);
}

async function suggestFromPopover(dag: string, moment: string, candidates: any[]) {
  if (!candidates.length) {
    alert("Geen recepten gevonden om voor te stellen.");
    return;
  }

  const fitting = candidates.filter((r) => fitsWithinTargets(dag, moment, r.perPortie));
  if (fitting.length) {
    await setSlot(dag, moment, randomRecipe(fitting)!.id);
    closePopover();
    return;
  }

  const pick = randomRecipe(candidates)!;
  const ok = confirm(
    `Geen van de gevonden recepten past nog binnen je macro-doelen voor ${dagLabel(dag)}. Toch "${pick.naam}" toevoegen?`
  );
  if (!ok) return;
  await setSlot(dag, moment, pick.id);
  closePopover();
}

onMounted(() => {
  mobileDag.value = defaultMobileDag();
  loadWeek();
  loadRecipes();
  loadIngredients();
  loadTargets();
  loadHouseholdMembers();
});
</script>
