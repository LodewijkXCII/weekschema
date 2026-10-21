<template>
  <!-- Compacte dagtotalen onderaan een dagkaart: kcal als balk t.o.v. het
       doel, eiwit/koolhydraten/vet als percentage ernaast. Boven de 100%
       kleurt het rood. -->
  <div class="text-[11px] tabular-nums">
    <div class="flex items-baseline justify-between gap-2">
      <span class="text-muted-foreground">
        <span class="font-display text-sm font-semibold text-foreground">{{ kcal.waarde.toLocaleString("nl") }}</span>
        / {{ kcal.doel.toLocaleString("nl") }} kcal
      </span>
      <span class="font-bold" :class="kcal.pct > 100 ? 'text-destructive' : ''">{{ kcal.pct }}%</span>
    </div>
    <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
      <div class="h-full rounded-full transition-all" :style="barStyle(kcal)"></div>
    </div>
    <div class="mt-1.5 flex justify-between gap-1">
      <span
        v-for="m in macros"
        :key="m.key"
        class="inline-flex items-center gap-1"
        :title="`${m.naam}: ${m.waarde} / ${m.doel}g`"
      >
        <span class="size-1.5 rounded-full" :style="{ background: `var(${m.kleur})` }"></span>
        <span class="text-muted-foreground">{{ m.kort }}</span>
        <span class="font-semibold" :class="m.pct > 100 ? 'text-destructive' : ''">{{ m.pct }}%</span>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Macros } from "~/composables/useMacros";

const props = defineProps<{
  totals: Macros;
  targets: { maxKcal: number; maxEiwit: number; maxVet: number; maxKoolhydraten: number };
}>();

const METRICS = [
  { key: "kcal" as const, naam: "Kcal", kort: "kcal", kleur: "--kcal", targetKey: "maxKcal" as const },
  { key: "eiwit" as const, naam: "Eiwit", kort: "E", kleur: "--protein", targetKey: "maxEiwit" as const },
  { key: "kh" as const, naam: "Koolhydraten", kort: "KH", kleur: "--carbs", targetKey: "maxKoolhydraten" as const },
  { key: "vet" as const, naam: "Vet", kort: "V", kleur: "--fat", targetKey: "maxVet" as const }
];

// Percentage van het dag-doel.
const rows = computed(() =>
  METRICS.map((m) => {
    const target = props.targets[m.targetKey];
    return {
      ...m,
      waarde: Math.round(props.totals[m.key]),
      doel: Math.round(target),
      pct: target ? Math.round((props.totals[m.key] / target) * 100) : 0
    };
  })
);
const kcal = computed(() => rows.value[0]);
const macros = computed(() => rows.value.slice(1));

function barStyle(m: (typeof rows.value)[number]) {
  return {
    width: Math.min(100, m.pct) + "%",
    background: m.pct > 100 ? "var(--destructive)" : `var(${m.kleur})`
  };
}
</script>
