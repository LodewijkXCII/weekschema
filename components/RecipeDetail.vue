<template>
  <Teleport to="body">
    <div v-if="recipe" class="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]" @click="$emit('close')">
      <aside ref="paneel" class="relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-border bg-card p-5 shadow-lift" @click.stop>
        <button type="button" class="absolute top-3 right-3 z-10 grid size-8 place-items-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary" @click="$emit('close')">
          <X class="size-4" />
        </button>

        <button
          v-if="isSub"
          type="button"
          class="mb-3 inline-flex items-center gap-1.5 self-start rounded-lg border border-border px-2.5 py-1.5 pr-3 text-sm font-medium hover:bg-secondary"
          @click="terug"
        >
          <ArrowLeft class="size-4" /> Terug naar {{ ouder?.naam }}
        </button>

        <div class="relative overflow-hidden rounded-2xl">
          <RecipeThumb :recipe="shown" />
          <label v-if="!isSub" class="absolute bottom-2 right-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card/90 px-2 py-1 text-xs font-medium">
            <Camera class="size-3.5" /> {{ shown.afbeeldingUrl ? "Foto wijzigen" : "Foto toevoegen" }}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden @change="onFile" />
          </label>
        </div>

        <p v-if="uploadError" class="mt-2 text-sm text-destructive">{{ uploadError }}</p>

        <div class="mt-3 flex items-start justify-between gap-2">
          <h2 class="font-display text-xl font-bold">{{ shown.naam }}</h2>
          <div class="flex shrink-0 gap-1.5">
            <NuxtLink
              :to="`/recipes/${shown.id}/edit`"
              class="grid size-9 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:text-foreground"
              title="Bewerken"
            >
              <Pencil class="size-4" />
            </NuxtLink>
            <button
              v-if="!isSub"
              type="button"
              class="grid size-9 place-items-center rounded-lg border border-border text-muted-foreground transition-colors"
              :class="shown.favoriet ? 'border-accent text-accent' : 'hover:text-foreground'"
              title="Favoriet"
              @click="toggleFavoriet"
            >
              <Star class="size-4" :fill="shown.favoriet ? 'currentColor' : 'none'" />
            </button>
          </div>
        </div>
        <p class="mt-1 mb-2 flex items-center gap-2 text-sm text-muted-foreground">
          <RecipeCategorieBadges :categorieen="shown.categorieen" />
          <template v-if="personen == null || isSub">· {{ shown.porties }} portie(s)</template>
        </p>
        <div v-if="isSub" class="mb-3 flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-3 py-2.5">
          <ChefHat class="size-5 text-primary" />
          <p class="text-sm">
            Nodig voor {{ ouder?.naam }}:
            <strong class="font-display text-lg text-foreground tabular-nums">{{ formatPersonen(stapel.at(-1)!.porties) }}</strong>
            portie(s)
          </p>
        </div>
        <div v-else-if="personen != null" class="mb-3 flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-3 py-2.5">
          <Users class="size-5 text-primary" />
          <p class="text-sm">
            Maken voor <strong class="font-display text-lg text-foreground tabular-nums">{{ formatPersonen(personen) }}</strong>
            {{ personen === 1 ? "persoon" : "personen" }}
          </p>
        </div>

        <RecipeTags :tags="shown.tags" class="mb-2" />
        <div v-if="allergenen.length" class="mb-2.5 flex flex-wrap gap-1">
          <span v-for="a in allergenen" :key="a" class="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
            <TriangleAlert class="size-3" /> {{ a }}
          </span>
        </div>

        <div v-if="!isSub" class="mb-3 flex gap-2">
          <FilterChip :active="shown.mijnReactie === 1" class="gap-1.5" @click="react(1)">
            <ThumbsUp class="size-3.5" /> {{ shown.duimpjesOmhoog ?? 0 }}
          </FilterChip>
          <FilterChip :active="shown.mijnReactie === -1" class="gap-1.5" @click="react(-1)">
            <ThumbsDown class="size-3.5" /> {{ shown.duimpjesOmlaag ?? 0 }}
          </FilterChip>
        </div>

        <div class="flex gap-4 rounded-2xl border border-border bg-background/60 p-3">
          <div class="flex flex-col items-center text-xs text-muted-foreground">
            <strong class="text-base font-display" style="color:var(--kcal)">{{ Math.round(perPortie.kcal) }}</strong>kcal
          </div>
          <div class="flex flex-col items-center text-xs text-muted-foreground">
            <strong class="text-base font-display" style="color:var(--protein)">{{ Math.round(perPortie.eiwit) }}g</strong>eiwit
          </div>
          <div class="flex flex-col items-center text-xs text-muted-foreground">
            <strong class="text-base font-display" style="color:var(--carbs)">{{ Math.round(perPortie.kh) }}g</strong>kh
          </div>
          <div class="flex flex-col items-center text-xs text-muted-foreground">
            <strong class="text-base font-display" style="color:var(--fat)">{{ Math.round(perPortie.vet) }}g</strong>vet
          </div>
        </div>
        <p class="mt-1 text-[11px] text-muted-foreground">per portie</p>

        <div class="mt-5 mb-2 flex items-center justify-between">
          <h3 class="text-sm font-display font-semibold">Ingrediënten</h3>
          <div class="flex items-center gap-1.5">
            <button type="button" class="grid size-7 place-items-center rounded-lg border border-border hover:bg-secondary" @click="gewenstePorties = Math.max(0.5, gewenstePorties - 0.5)">
              <Minus class="size-3.5" />
            </button>
            <span class="min-w-[70px] text-center text-xs tabular-nums">{{ formatPersonen(gewenstePorties) }} {{ personen != null && !isSub ? (gewenstePorties === 1 ? "persoon" : "personen") : "portie(s)" }}</span>
            <button type="button" class="grid size-7 place-items-center rounded-lg border border-border hover:bg-secondary" @click="gewenstePorties += 0.5">
              <Plus class="size-3.5" />
            </button>
          </div>
        </div>
        <ul class="space-y-1 pl-1 text-sm">
          <li v-for="ri in shown.ingredients" :key="ri.id">
            <button
              v-if="ri.subRecipe"
              type="button"
              class="-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-2 py-1.5 text-left transition-colors hover:bg-primary/10"
              :title="`Recept ${ri.subRecipe.naam} bekijken`"
              @click="openSub(ri)"
            >
              <span class="inline-flex min-w-0 items-center gap-1.5 font-medium">
                <ChefHat class="size-3.5 shrink-0 text-primary" />
                <span class="truncate">{{ ri.subRecipe.naam }}</span>
              </span>
              <span class="inline-flex shrink-0 items-center gap-1 tabular-nums text-muted-foreground">
                {{ formatHoeveelheid(ri) }} <ChevronRight class="size-4 text-primary" />
              </span>
            </button>
            <div v-else class="flex justify-between">
              <span>{{ ri.ingredient?.naam }}</span>
              <span class="tabular-nums text-muted-foreground">{{ formatHoeveelheid(ri) }}</span>
            </div>
          </li>
        </ul>

        <div class="mt-5 mb-2 flex items-center justify-between">
          <h3 class="text-sm font-display font-semibold">Bereiding</h3>
          <button v-if="stappen.length > 1" type="button" class="rounded-lg border border-border px-2 py-1 text-[11px] font-medium hover:bg-secondary" @click="kookModus = !kookModus">
            {{ kookModus ? "Gewone weergave" : "👨‍🍳 Kook-modus" }}
          </button>
        </div>
        <p v-if="!shown.bereiding" class="text-sm text-muted-foreground">Geen bereidingswijze toegevoegd.</p>
        <ul v-else-if="kookModus" class="space-y-2">
          <li v-for="(stap, i) in stappen" :key="i" class="flex items-start gap-2 text-sm">
            <label class="flex cursor-pointer items-start gap-2">
              <input type="checkbox" v-model="afgevinkt[i]" class="mt-0.5 size-4 accent-primary" />
              <span :class="afgevinkt[i] ? 'text-muted-foreground line-through' : ''">{{ stap }}</span>
            </label>
          </li>
        </ul>
        <p v-else class="text-sm leading-relaxed whitespace-pre-wrap">{{ shown.bereiding }}</p>
      </aside>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { X, Camera, Star, Pencil, TriangleAlert, ThumbsUp, ThumbsDown, Minus, Plus, Users, ChefHat, ChevronRight, ArrowLeft } from "lucide-vue-next";
import { INGREDIENT_UNITS } from "~/composables/useIngredientUnits";
import { SUB_RECIPE_UNITS, flattenRecipe, recipeGram } from "~/server/utils/recipeTree";
import { recipePerPortie } from "~/composables/useMacros";

// `personen` wordt meegegeven als het recept vanuit een vakje op het
// weekbord/de kiosk wordt geopend: dan schalen de ingrediënten meteen naar
// het aantal personen van dat vakje (zie slotPersonen()) i.p.v. naar de
// porties van het recept zelf.
const props = defineProps<{ recipe: any | null; personen?: number | null }>();
const emit = defineEmits<{ (e: "close"): void; (e: "updated", recipe: any): void }>();

const uploadError = ref("");
const gewenstePorties = ref(1);
const kookModus = ref(false);

// Een subrecept (bv. de pizzabodem in een pizza) open je ín dit paneel, als
// een stapel: `shown` is wat nu getoond wordt, met een knop terug. Elk item
// onthoudt de porties en kook-modus van het recept eronder, zodat je bij
// terugkeren verder gaat waar je was.
const stapel = ref<{ recipe: any; porties: number; terugPorties: number; terugKookModus: boolean }[]>([]);
const shown = computed(() => stapel.value.at(-1)?.recipe ?? props.recipe);
const isSub = computed(() => stapel.value.length > 0);
const paneel = ref<HTMLElement | null>(null);
watch(() => stapel.value.length, () => nextTick(() => paneel.value?.scrollTo({ top: 0 })));
const ouder = computed(() => (stapel.value.length > 1 ? stapel.value.at(-2)!.recipe : props.recipe));
// Afgevinkte kook-stappen per recept, zodat je tussendoor even naar een
// subrecept kunt zonder je voortgang in het hoofdgerecht kwijt te raken.
const afgevinktPerRecept = ref<Record<string, boolean[]>>({});

watch(
  () => [props.recipe?.id, props.personen],
  () => {
    stapel.value = [];
    afgevinktPerRecept.value = {};
    gewenstePorties.value = props.personen ?? (props.recipe?.porties || 1);
    kookModus.value = false;
  },
  { immediate: true }
);

// Hoeveel porties van het subrecept deze regel nodig heeft bij de huidige
// schaal -- bij "gram" naar rato van het rauwe gewicht van het subrecept.
function subPortiesNodig(ri: any) {
  const nodig = (ri.hoeveelheid ?? ri.hoeveelheidGram) * schaal.value;
  if (ri.eenheid !== "gram") return nodig;
  const gram = recipeGram(ri.subRecipe);
  return gram > 0 ? (nodig / gram) * (ri.subRecipe.porties || 1) : ri.subRecipe.porties || 1;
}

function openSub(ri: any) {
  if (!ri.subRecipe) return;
  const porties = Math.round(subPortiesNodig(ri) * 100) / 100;
  stapel.value.push({ recipe: ri.subRecipe, porties, terugPorties: gewenstePorties.value, terugKookModus: kookModus.value });
  gewenstePorties.value = porties;
  kookModus.value = false;
}

function terug() {
  const item = stapel.value.pop();
  if (!item) return;
  gewenstePorties.value = item.terugPorties;
  kookModus.value = item.terugKookModus;
}

function formatPersonen(n: number) {
  return n.toLocaleString("nl");
}

const schaal = computed(() => gewenstePorties.value / (shown.value?.porties || 1));

// Toont de hoeveelheid in de eenheid waarin 'm ook echt is ingevoerd (bv.
// "2 eetlepel"), niet altijd omgerekend naar gram -- dat is precies wat je
// tijdens het koken wil zien. Oudere recepten (van vóór dit veld bestond)
// hebben geen hoeveelheid/eenheid opgeslagen en tonen dan gewoon grammen.
function formatHoeveelheid(ri: any) {
  const eenheid: string = ri.eenheid ?? "gram";
  const basis = ri.hoeveelheid ?? ri.hoeveelheidGram;
  const geschaald = basis * schaal.value;

  if (eenheid === "gram") return `${Math.round(geschaald)}g`;

  const label = [...INGREDIENT_UNITS, ...SUB_RECIPE_UNITS].find((u) => u.key === eenheid)?.label ?? eenheid;
  const afgerond = Math.round(geschaald * 10) / 10;
  return `${afgerond.toLocaleString("nl")} ${label}`;
}

const stappen = computed<string[]>(() =>
  ((shown.value?.bereiding as string | undefined) ?? "")
    .split("\n")
    .map((s: string) => s.trim())
    .filter((s: string) => s.length > 0)
);

watch(
  [() => shown.value?.id, stappen],
  ([id, list]) => {
    if (id && !afgevinktPerRecept.value[id]) afgevinktPerRecept.value[id] = list.map(() => false);
  },
  { immediate: true }
);
const afgevinkt = computed(() => afgevinktPerRecept.value[shown.value?.id] ?? []);

const allergenen = computed(() => {
  const set = new Set<string>();
  for (const { ingredient } of flattenRecipe(shown.value)) {
    for (const a of ingredient.allergenen ?? []) set.add(a);
  }
  return [...set];
});

const perPortie = computed(() => recipePerPortie(shown.value));

async function toggleFavoriet() {
  if (!props.recipe) return;
  const updated = await $fetch(`/api/recipes/${props.recipe.id}`, {
    method: "PATCH",
    body: { favoriet: !props.recipe.favoriet }
  });
  emit("updated", updated);
}

async function react(waarde: -1 | 1) {
  if (!props.recipe) return;
  const nieuweWaarde = props.recipe.mijnReactie === waarde ? 0 : waarde;
  const result = await $fetch(`/api/recipes/${props.recipe.id}/reactions`, {
    method: "POST",
    body: { waarde: nieuweWaarde }
  });
  emit("updated", { ...props.recipe, ...result });
}

async function onFile(e: Event) {
  uploadError.value = "";
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file || !props.recipe) return;

  const body = new FormData();
  body.append("file", file);
  try {
    const updated = await $fetch(`/api/recipes/${props.recipe.id}/image`, { method: "POST", body });
    emit("updated", updated);
  } catch (err: any) {
    uploadError.value = err?.data?.statusMessage ?? "Uploaden mislukt";
  } finally {
    input.value = "";
  }
}
</script>
