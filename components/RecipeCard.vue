<template>
  <article class="cursor-pointer overflow-hidden rounded-2xl border border-border bg-card shadow-soft transition-all hover:shadow-lift">
    <RecipeThumb :recipe="recipe" />
    <div class="p-3">
      <p class="flex items-center gap-1 truncate text-sm font-medium">
        <Star v-if="recipe.favoriet" class="size-3.5 shrink-0 text-accent" fill="currentColor" />
        {{ recipe.naam }}
      </p>
      <RecipeCategorieBadges :categorieen="recipe.categorieen" class="mt-1" />
      <RecipeTags :tags="recipe.tags" class="mt-1.5" />
      <p class="mt-2 text-xs text-muted-foreground">{{ recipe.porties }} portie(s)</p>
      <MacroSummary :macros="recipe.perPortie" class="mt-1" />
      <p v-if="recipe.duimpjesOmhoog || recipe.duimpjesOmlaag" class="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
        <span class="inline-flex items-center gap-1"><ThumbsUp class="size-3" /> {{ recipe.duimpjesOmhoog || 0 }}</span>
        <span class="inline-flex items-center gap-1"><ThumbsDown class="size-3" /> {{ recipe.duimpjesOmlaag || 0 }}</span>
      </p>
    </div>
  </article>
</template>

<script setup lang="ts">
import { Star, ThumbsUp, ThumbsDown } from "lucide-vue-next";

defineProps<{ recipe: any }>();
</script>
