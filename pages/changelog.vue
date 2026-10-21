<template>
  <div class="mx-auto max-w-[760px] px-4 py-6 lg:px-6">
    <PageHeader :icon="Sparkles" title="Wat is er nieuw" subtitle="Alles wat er in de loop van de tijd bij is gekomen" />

    <ol class="relative space-y-6 border-l-2 border-border pl-6">
      <li v-for="(dag, i) in CHANGELOG" :key="dag.datum" class="relative">
        <span
          class="absolute top-1.5 -left-[calc(1.5rem+7px)] size-3 rounded-full ring-4 ring-background"
          :class="i === 0 ? 'bg-primary' : 'bg-border'"
        ></span>
        <p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {{ formatDatum(dag.datum) }}
          <span v-if="i === 0" class="ml-1.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">Nieuwste</span>
        </p>
        <h2 class="mt-0.5 font-display text-lg font-semibold">{{ dag.titel }}</h2>
        <ul class="mt-2.5 space-y-2 rounded-2xl border border-border bg-card p-4 shadow-soft">
          <li v-for="(item, j) in gesorteerd(dag.items)" :key="j" class="flex items-start gap-2.5 text-sm">
            <span class="mt-px w-[5.5rem] flex-none rounded-full px-2 py-0.5 text-center text-[10px] font-semibold uppercase" :class="SOORT_KLASSEN[item.soort]">
              {{ CHANGE_SOORT_LABELS[item.soort] }}
            </span>
            <span class="leading-relaxed">{{ item.tekst }}</span>
          </li>
        </ul>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { Sparkles } from "lucide-vue-next";
import { CHANGELOG, CHANGE_SOORT_LABELS, type ChangeSoort, type ChangelogDag } from "~/composables/useChangelog";

useHead({ title: "Wat is er nieuw" });

const SOORT_KLASSEN: Record<ChangeSoort, string> = {
  nieuw: "bg-primary/12 text-primary",
  verbeterd: "bg-accent text-accent-foreground",
  opgelost: "bg-fat/15 text-fat",
  techniek: "bg-muted text-muted-foreground"
};
const VOLGORDE: ChangeSoort[] = ["nieuw", "verbeterd", "opgelost", "techniek"];

function gesorteerd(items: ChangelogDag["items"]) {
  return [...items].sort((a, b) => VOLGORDE.indexOf(a.soort) - VOLGORDE.indexOf(b.soort));
}

function formatDatum(iso: string) {
  return new Date(iso + "T12:00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });
}

// Bijhouden welke versie je gezien hebt, zodat de link in de header een
// stipje kan tonen zolang er iets nieuws is (zie layouts/default.vue).
onMounted(() => localStorage.setItem("weekschema-changelog-gezien", CHANGELOG[0].datum));
</script>
