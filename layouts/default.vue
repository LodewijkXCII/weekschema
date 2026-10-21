<template>
  <div class="flex h-dvh flex-col bg-background">
    <header class="flex-none border-b border-border bg-card">
      <div class="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-8">
        <NuxtLink to="/" class="flex items-center gap-3 no-underline">
          <span class="bg-hero text-primary-foreground grid size-10 place-items-center rounded-2xl">
            <CookingPot class="size-5" />
          </span>
          <span class="font-display text-lg font-bold text-foreground">Weekschema</span>
        </NuxtLink>
        <div class="mr-auto flex items-center gap-2.5">
          <a
            :href="commitUrl"
            target="_blank"
            rel="noopener"
            class="font-mono text-xs text-muted-foreground no-underline hover:text-foreground"
            :title="`Gebouwd ${buildTime}`"
          >{{ shortSha }}</a>
          <NuxtLink
            to="/changelog"
            title="Wat is nieuw"
            aria-label="Wat is nieuw"
            class="relative inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs font-medium no-underline transition-colors hover:bg-secondary"
            :class="route.path === '/changelog' ? 'text-foreground' : 'text-muted-foreground'"
          >
            <Sparkles class="size-3" /><span class="hidden 2xl:inline">Wat is nieuw</span>
            <span v-if="heeftNieuws" class="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary" title="Er is iets nieuws"></span>
          </NuxtLink>
        </div>
        <!-- Op mobiel één horizontaal scrollbare regel i.p.v. drie regels knoppen. -->
        <nav class="bg-background flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-border p-1 whitespace-nowrap [scrollbar-width:none] md:w-auto md:flex-wrap">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium no-underline transition-colors"
            :class="isActive(item.to) ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'"
          >
            <component :is="item.icon" class="size-4" />
            {{ item.label }}
          </NuxtLink>
          <button
            v-if="session"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-destructive"
            @click="logout"
          >
            <LogOut class="size-4" /> Uitloggen
          </button>
        </nav>
      </div>
    </header>
    <main class="min-h-0 flex-1 overflow-y-auto">
      <slot />
    </main>
  </div>
</template>

<script setup lang="ts">
import { CookingPot, CalendarDays, ShoppingCart, ChefHat, Beef, Settings, LogOut, TrendingUp, MonitorPlay, Sparkles } from "lucide-vue-next";
import { CHANGELOG } from "~/composables/useChangelog";

const route = useRoute();
const config = useRuntimeConfig();

// Versie-indicator: welke commit hier draait, te vergelijken met GitHub.
const shortSha = config.public.gitSha.slice(0, 7);
const commitUrl = `https://github.com/LodewijkXCII/weekschema/commit/${config.public.gitSha}`;
const buildTime = new Date(config.public.buildTime).toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam" });
const authClient = useAuthClient();
const session = ref(null as any);

const navItems = [
  { to: "/", label: "Week", icon: CalendarDays },
  { to: "/boodschappen", label: "Boodschappen", icon: ShoppingCart },
  { to: "/recipes", label: "Recepten", icon: ChefHat },
  { to: "/ingredients", label: "Ingrediënten", icon: Beef },
  { to: "/trends", label: "Trends", icon: TrendingUp },
  { to: "/kiosk", label: "Kiosk", icon: MonitorPlay },
  { to: "/settings", label: "Instellingen", icon: Settings }
];

// Stipje bij "Wat is nieuw" zolang de nieuwste changelog-dag nog niet bekeken
// is (pages/changelog.vue onthoudt die in localStorage).
const heeftNieuws = ref(false);
function checkNieuws() {
  heeftNieuws.value = localStorage.getItem("weekschema-changelog-gezien") !== CHANGELOG[0].datum;
}
onMounted(checkNieuws);
watch(() => route.path, () => nextTick(checkNieuws));

function isActive(to: string) {
  return to === "/" ? route.path === "/" : route.path.startsWith(to);
}

async function loadSession() {
  const { data } = await authClient.getSession();
  session.value = data;
}
loadSession();

async function logout() {
  await authClient.signOut();
  await navigateTo("/login");
}
</script>
