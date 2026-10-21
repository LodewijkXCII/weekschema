<template>
  <span class="inline-flex flex-wrap gap-1">
    <span
      v-for="c in categorieen ?? []"
      :key="c"
      class="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground uppercase"
    >{{ RECIPE_CATEGORIE_LABELS[c] }}</span>
  </span>
</template>

<script setup lang="ts">
import { RECIPE_CATEGORIE_LABELS } from "~/composables/useMealMoments";

// Eén badge per eetmoment-categorie van een recept (bv. LUNCH, DINER).
defineProps<{ categorieen: string[] | null | undefined }>();
</script>
