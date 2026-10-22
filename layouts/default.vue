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
        <NuxtLink
          to="/changelog"
          title="Wat is nieuw"
          aria-label="Wat is nieuw"
          class="relative mr-auto inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs font-medium no-underline transition-colors hover:bg-secondary"
          :class="route.path === '/changelog' ? 'text-foreground' : 'text-muted-foreground'"
        >
          <Sparkles class="size-3" /><span class="hidden sm:inline">Wat is nieuw</span>
          <span v-if="heeftNieuws" class="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-primary" title="Er is iets nieuws"></span>
        </NuxtLink>
        <!-- Alleen de dagelijkse pagina's; de rest staat in de footer. -->
        <nav class="bg-background flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-border p-1 whitespace-nowrap [scrollbar-width:none] md:w-auto">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium no-underline transition-colors md:flex-none"
            :class="isActive(item.to) ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'"
          >
            <component :is="item.icon" class="size-4" />
            {{ item.label }}
          </NuxtLink>
        </nav>
      </div>
    </header>
    <main class="min-h-0 flex-1 overflow-y-auto">
      <div class="flex min-h-full flex-col">
        <div class="flex-1">
          <slot />
        </div>
        <footer class="mt-8 border-t border-border bg-card/60">
          <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 lg:px-8">
            <nav class="flex flex-wrap items-center gap-x-1 gap-y-1">
              <NuxtLink
                v-for="item in footerItems"
                :key="item.to"
                :to="item.to"
                class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm no-underline transition-colors hover:bg-secondary"
                :class="isActive(item.to) ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'"
              >
                <component :is="item.icon" class="size-4" />
                {{ item.label }}
              </NuxtLink>
            </nav>
            <div class="flex items-center gap-3 text-xs text-muted-foreground">
              <a
                :href="commitUrl"
                target="_blank"
                rel="noopener"
                class="font-mono text-muted-foreground no-underline hover:text-foreground"
                :title="`Gebouwd ${buildTime}`"
              >versie {{ shortSha }}</a>
              <button
                v-if="session"
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm font-medium transition-colors hover:border-destructive/40 hover:text-destructive"
                @click="logout"
              >
                <LogOut class="size-4" /> Uitloggen
              </button>
            </div>
          </div>
        </footer>
      </div>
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

// Bovenin alleen wat je dagelijks gebruikt; de rest staat in de footer.
const navItems = [
  { to: "/", label: "Week", icon: CalendarDays },
  { to: "/boodschappen", label: "Boodschappen", icon: ShoppingCart },
  { to: "/recipes", label: "Recepten", icon: ChefHat }
];
const footerItems = [
  { to: "/ingredients", label: "Ingrediënten", icon: Beef },
  { to: "/trends", label: "Trends", icon: TrendingUp },
  { to: "/kiosk", label: "Kiosk", icon: MonitorPlay },
  { to: "/settings", label: "Instellingen", icon: Settings },
  { to: "/changelog", label: "Wat is nieuw", icon: Sparkles }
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
