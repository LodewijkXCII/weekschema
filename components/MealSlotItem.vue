<template>
  <!-- Eén eetmoment in een dagkaart op het weekbord: compacte rij met een
       kleine foto, naam en kerngegevens. Klik = recept openen; de overige
       acties zitten in het ⋯-menu, zodat de kaart rustig blijft. -->
  <div v-if="mealSlot?.recipe || mealSlot?.ingredient" class="group/slot relative flex items-center gap-2">
    <button type="button" class="-m-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 text-left transition-colors hover:bg-secondary/70" @click="$emit('open', $event)">
      <div v-if="mealSlot.recipe" class="size-10 flex-none overflow-hidden rounded-lg xl:max-2xl:hidden">
        <RecipeThumb :recipe="mealSlot.recipe" fill />
      </div>
      <div v-else class="grid size-10 flex-none place-items-center rounded-lg bg-secondary xl:max-2xl:hidden">
        <Apple class="size-4 text-primary" />
      </div>
      <div class="min-w-0 flex-1">
        <p class="line-clamp-3 text-sm leading-snug font-medium" :title="naam">{{ naam }}</p>
        <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums text-muted-foreground">
          <span v-if="mealSlot.ingredient">{{ formatHoeveelheid(mealSlot.ingredientHoeveelheid, mealSlot.ingredientEenheid) }}</span>
          <span>{{ Math.round(slotMacros(mealSlot).kcal) }} kcal</span>
          <span
            class="inline-flex items-center gap-0.5"
            :class="afwijkend ? 'font-semibold text-primary' : ''"
            :title="`${personenLabel} personen${afwijkend ? '' : ' (standaard)'}`"
          >
            <Users class="size-3" /> {{ personenLabel }}
          </span>
          <span v-if="kok" class="inline-flex items-center gap-0.5" :title="`${kok} kookt`"><ChefHat class="size-3" /> {{ kok }}</span>
        </p>
        <p v-if="mealSlot.notitie" class="mt-0.5 flex items-start gap-1 text-[11px] text-foreground/75">
          <StickyNote class="mt-px size-3 shrink-0 text-accent" /> <span class="line-clamp-2">{{ mealSlot.notitie }}</span>
        </p>
      </div>
    </button>

    <!-- Op touch altijd zichtbaar naast de regel; met een muis zweeft het pas
         bij hover over de regel heen, zodat de naam de volle breedte houdt. -->
    <div class="relative flex-none md:absolute md:-top-1 md:-right-1">
      <button
        type="button"
        title="Meer acties"
        aria-label="Meer acties"
        class="grid size-7 place-items-center rounded-lg text-muted-foreground transition-opacity md:border md:border-border md:bg-card md:shadow-soft hover:bg-secondary hover:text-foreground md:opacity-0 md:group-hover/slot:opacity-100 md:focus-visible:opacity-100"
        :class="menuOpen ? 'bg-secondary md:opacity-100' : ''"
        @click="menuOpen = !menuOpen"
      >
        <MoreHorizontal class="size-4" />
      </button>
      <template v-if="menuOpen">
        <div class="fixed inset-0 z-30" @click="menuOpen = false"></div>
        <div class="absolute top-full right-0 z-40 mt-1 w-48 rounded-xl border border-border bg-popover p-1 text-sm shadow-lift">
          <button v-for="a in acties" :key="a.event" type="button" class="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-secondary" :class="a.event === 'clear' ? 'text-destructive' : ''" @click="kies(a.event, $event)">
            <component :is="a.icon" class="size-4" /> {{ a.label }}
          </button>
        </div>
      </template>
    </div>
  </div>

  <div v-else class="group/leeg flex items-center gap-1">
    <button
      type="button"
      class="-mx-1 flex flex-1 items-center gap-1.5 rounded-lg px-1 py-1 text-xs text-muted-foreground/70 transition-colors hover:bg-primary/5 hover:text-primary"
      @click="$emit('search', $event)"
    >
      <Plus class="size-3.5" /> Toevoegen
    </button>
    <button
      type="button"
      title="Verras me (suggestie)"
      aria-label="Suggestie"
      class="grid size-7 flex-none place-items-center rounded-lg text-muted-foreground transition-opacity hover:bg-secondary hover:text-foreground md:opacity-0 md:group-hover/leeg:opacity-100 md:focus-visible:opacity-100"
      @click="$emit('suggest')"
    >
      <Dices class="size-3.5" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { StickyNote, Users, X, Dices, Apple, Plus, MoreHorizontal, ChefHat, Repeat, User } from "lucide-vue-next";
import { slotPersonen, defaultPersonen } from "~/composables/useMealMoments";
import { slotMacros } from "~/composables/useMacros";
import { formatHoeveelheid } from "~/composables/useIngredientUnits";

const props = defineProps<{
  mealSlot: any | null;
  // Naam van wie er kookt, of "" als niemand is toegewezen.
  kok: string;
}>();

const emit = defineEmits<{
  (e: "open", ev: MouseEvent): void;
  (e: "search", ev: MouseEvent): void;
  (e: "suggest"): void;
  (e: "notitie"): void;
  (e: "kok"): void;
  (e: "personen"): void;
  (e: "clear"): void;
}>();

const menuOpen = ref(false);

const acties = [
  { event: "search", label: "Wisselen", icon: Repeat },
  { event: "notitie", label: "Notitie", icon: StickyNote },
  { event: "personen", label: "Aantal personen", icon: Users },
  { event: "kok", label: "Wie kookt", icon: User },
  { event: "clear", label: "Leegmaken", icon: X }
] as const;

function kies(event: (typeof acties)[number]["event"], ev: MouseEvent) {
  menuOpen.value = false;
  if (event === "search") emit("search", ev);
  else emit(event as any);
}

const naam = computed(() => props.mealSlot?.recipe?.naam ?? props.mealSlot?.ingredient?.naam ?? "");

// Aantal personen voor dit vakje; opvallend gekleurd als het afwijkt van de
// standaard, zodat je in één oogopslag ziet wanneer er meer/minder mee-eten.
const personenLabel = computed(() => (props.mealSlot ? slotPersonen(props.mealSlot).toLocaleString("nl") : ""));
const afwijkend = computed(
  () => props.mealSlot?.personen != null && props.mealSlot.personen !== defaultPersonen(props.mealSlot)
);
</script>
