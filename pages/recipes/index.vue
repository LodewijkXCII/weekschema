<template>
  <div class="mx-auto max-w-[1200px] px-4 py-6 lg:px-6">
    <PageHeader :icon="ChefHat" title="Recepten" :subtitle="`${recipes.length} gerechten in je bibliotheek`">
      <NuxtLink to="/recipes/new" class="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground no-underline transition-opacity hover:opacity-90">
        <Plus class="size-4" /> Nieuw recept
      </NuxtLink>
    </PageHeader>

    <section class="mb-5 space-y-3 rounded-2xl border border-border bg-card p-3 shadow-soft sm:p-4">
      <div class="flex flex-col gap-2 sm:flex-row">
        <SearchInput v-model="zoek" placeholder="Zoek op naam, ingrediënt of tag…" class="flex-1" />
        <label class="flex items-center gap-2 text-xs text-muted-foreground">
          <ArrowUpDown class="size-3.5 shrink-0" />
          <select v-model="sortering" class="form-input py-2.5 sm:w-48" aria-label="Sorteren">
            <option v-for="s in SORTERINGEN" :key="s.key" :value="s.key">{{ s.label }}</option>
          </select>
        </label>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <FilterChip :active="alleenFavorieten" @click="alleenFavorieten = !alleenFavorieten">
          <Star class="size-3.5" :fill="alleenFavorieten ? 'currentColor' : 'none'" /> Favorieten
        </FilterChip>
        <span class="mx-1 h-4 w-px bg-border"></span>
        <FilterChip
          v-for="c in RECIPE_CATEGORIEEN"
          :key="c"
          :active="categorieFilter === c"
          @click="categorieFilter = categorieFilter === c ? '' : c"
        >{{ RECIPE_CATEGORIE_LABELS[c] }}</FilterChip>
        <span class="mx-1 h-4 w-px bg-border"></span>
        <FilterChip
          v-for="k in KCAL_GRENZEN"
          :key="k"
          :active="maxKcal === k"
          @click="maxKcal = maxKcal === k ? 0 : k"
        >≤ {{ k }} kcal</FilterChip>
      </div>

      <div v-if="alleTags.length" class="flex flex-wrap items-center gap-1.5">
        <Tag class="mr-0.5 size-3.5 text-muted-foreground" />
        <FilterChip v-for="t in zichtbareTags" :key="t" :active="tagFilter.includes(t)" @click="toggleTag(t)">#{{ t }}</FilterChip>
        <button
          v-if="alleTags.length > TAGS_INGEKLAPT"
          type="button"
          class="px-1.5 text-xs font-medium text-primary hover:underline"
          @click="alleTagsTonen = !alleTagsTonen"
        >{{ alleTagsTonen ? "minder" : `+${alleTags.length - TAGS_INGEKLAPT} meer` }}</button>
      </div>
    </section>

    <div class="mb-3 flex items-center justify-between text-sm text-muted-foreground">
      <span>{{ gefilterd.length === recipes.length ? `${recipes.length} recepten` : `${gefilterd.length} van ${recipes.length} recepten` }}</span>
      <button v-if="heeftFilters" type="button" class="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline" @click="wisFilters">
        <X class="size-3.5" /> Filters wissen
      </button>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <RecipeCard v-for="r in gefilterd" :key="r.id" :recipe="r" @click="activeRecipe = r" />
    </div>
    <div v-if="geladen && gefilterd.length === 0" class="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
      Geen recepten gevonden.
      <button v-if="heeftFilters" type="button" class="font-medium text-primary hover:underline" @click="wisFilters">Filters wissen</button>
    </div>

    <RecipeDetail :recipe="activeRecipe" @close="activeRecipe = null" @updated="onUpdated" />
  </div>
</template>

<script setup lang="ts">
import { ChefHat, Plus, Star, ArrowUpDown, Tag, X } from "lucide-vue-next";
import { RECIPE_CATEGORIEEN, RECIPE_CATEGORIE_LABELS } from "~/composables/useMealMoments";
import { flattenRecipe } from "~/server/utils/recipeTree";

useHead({ title: "Recepten" });

const SORTERINGEN = [
  { key: "naam", label: "Naam (A-Z)" },
  { key: "nieuw", label: "Nieuwste eerst" },
  { key: "kcal", label: "Minste kcal" },
  { key: "eiwit", label: "Meeste eiwit" },
  { key: "duim", label: "Best beoordeeld" }
] as const;
type Sortering = (typeof SORTERINGEN)[number]["key"];
const KCAL_GRENZEN = [400, 600, 800];
const TAGS_INGEKLAPT = 12;

const route = useRoute();
const router = useRouter();

const recipes = ref<any[]>([]);
const geladen = ref(false);
const activeRecipe = ref<any | null>(null);
const alleTagsTonen = ref(false);

// Filters staan in de URL (?q=kip&moment=lunch&...), zodat ze blijven staan
// als je terugkomt van een recept of de pagina herlaadt.
const q = route.query;
const zoek = ref(typeof q.q === "string" ? q.q : "");
const sortering = ref<Sortering>(SORTERINGEN.some((s) => s.key === q.sort) ? (q.sort as Sortering) : "naam");
const alleenFavorieten = ref(q.fav === "1");
const categorieFilter = ref(typeof q.moment === "string" ? q.moment : "");
const maxKcal = ref(Number(q.kcal) || 0);
const tagFilter = ref<string[]>(typeof q.tags === "string" && q.tags ? q.tags.split(",") : []);

watch([zoek, sortering, alleenFavorieten, categorieFilter, maxKcal, tagFilter], () => {
  router.replace({
    query: {
      ...(zoek.value.trim() ? { q: zoek.value.trim() } : {}),
      ...(sortering.value !== "naam" ? { sort: sortering.value } : {}),
      ...(alleenFavorieten.value ? { fav: "1" } : {}),
      ...(categorieFilter.value ? { moment: categorieFilter.value } : {}),
      ...(maxKcal.value ? { kcal: String(maxKcal.value) } : {}),
      ...(tagFilter.value.length ? { tags: tagFilter.value.join(",") } : {})
    }
  });
}, { deep: true });

onMounted(async () => {
  recipes.value = await $fetch<any[]>("/api/recipes" as any);
  geladen.value = true;
});

// Meest gebruikte tags eerst, zodat de ingeklapte rij de nuttigste toont.
const alleTags = computed(() => {
  const telling = new Map<string, number>();
  for (const r of recipes.value) for (const t of r.tags ?? []) telling.set(t, (telling.get(t) ?? 0) + 1);
  return [...telling.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "nl")).map(([t]) => t);
});
const zichtbareTags = computed(() => {
  if (alleTagsTonen.value) return alleTags.value;
  const eerst = alleTags.value.slice(0, TAGS_INGEKLAPT);
  // Een actieve tag blijft altijd zichtbaar, ook als hij buiten de eerste rij valt.
  return [...eerst, ...tagFilter.value.filter((t) => !eerst.includes(t))];
});

function toggleTag(t: string) {
  tagFilter.value = tagFilter.value.includes(t) ? tagFilter.value.filter((x) => x !== t) : [...tagFilter.value, t];
}

// Waar de zoekterm in mag voorkomen: naam, tags, en de namen van alle
// ingrediënten (subrecepten uitgeklapt) én van de subrecepten zelf.
const zoekTekst = computed(() => {
  const map = new Map<string, string>();
  for (const r of recipes.value) {
    const delen = [
      r.naam,
      ...(r.tags ?? []),
      ...flattenRecipe(r).map((i) => i.ingredient.naam),
      ...(r.ingredients ?? []).filter((ri: any) => ri.subRecipe).map((ri: any) => ri.subRecipe.naam)
    ];
    map.set(r.id, delen.join(" ").toLowerCase());
  }
  return map;
});

const gefilterd = computed(() => {
  const woorden = zoek.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const lijst = recipes.value.filter((r) => {
    if (alleenFavorieten.value && !r.favoriet) return false;
    if (categorieFilter.value && !r.categorieen.includes(categorieFilter.value)) return false;
    if (maxKcal.value && r.perPortie.kcal > maxKcal.value) return false;
    if (tagFilter.value.length && !tagFilter.value.every((t) => (r.tags ?? []).includes(t))) return false;
    // Elk woord moet ergens voorkomen: "kip rijst" vindt recepten met allebei.
    const tekst = zoekTekst.value.get(r.id) ?? "";
    return woorden.every((w) => tekst.includes(w));
  });

  const opNaam = (a: any, b: any) => a.naam.localeCompare(b.naam, "nl");
  const sorteer: Record<Sortering, (a: any, b: any) => number> = {
    naam: opNaam,
    nieuw: (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || opNaam(a, b),
    kcal: (a, b) => a.perPortie.kcal - b.perPortie.kcal || opNaam(a, b),
    eiwit: (a, b) => b.perPortie.eiwit - a.perPortie.eiwit || opNaam(a, b),
    duim: (a, b) => (b.duimpjesOmhoog - b.duimpjesOmlaag) - (a.duimpjesOmhoog - a.duimpjesOmlaag) || opNaam(a, b)
  };
  return lijst.sort(sorteer[sortering.value]);
});

const heeftFilters = computed(
  () => !!zoek.value.trim() || alleenFavorieten.value || !!categorieFilter.value || !!maxKcal.value || tagFilter.value.length > 0
);

function wisFilters() {
  zoek.value = "";
  alleenFavorieten.value = false;
  categorieFilter.value = "";
  maxKcal.value = 0;
  tagFilter.value = [];
}

function onUpdated(updated: any) {
  const i = recipes.value.findIndex((r) => r.id === updated.id);
  if (i !== -1) recipes.value[i] = { ...recipes.value[i], ...updated };
  activeRecipe.value = { ...activeRecipe.value, ...updated };
}
</script>
