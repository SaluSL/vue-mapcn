<script setup lang="ts">
import { Moon, Sun } from "@lucide/vue";
import { RouterLink, RouterView } from "vue-router";
import { ref } from "vue";

const isDark = ref(document.documentElement.classList.contains("dark"));

function toggleTheme() {
  isDark.value = !isDark.value;
  document.documentElement.classList.toggle("dark", isDark.value);
}

const navLinks = [
  { to: "/", label: "Basic Map" },
  { to: "/blank", label: "Blank Map" },
  { to: "/markers", label: "Markers" },
  { to: "/popups", label: "Popups" },
  { to: "/controls", label: "Controls" },
  { to: "/routes", label: "Routes" },
  { to: "/arcs", label: "Arcs" },
  { to: "/geojson", label: "GeoJSON" },
  { to: "/clusters", label: "Clusters" },
  { to: "/controlled", label: "Controlled Viewport" },
];

const blockLinks = [
  { to: "/blocks/store-locator", label: "Store Locator" },
  { to: "/blocks/delivery-tracker", label: "Delivery Tracker" },
  { to: "/blocks/uptime-monitor", label: "Uptime Monitor" },
];
</script>

<template>
  <div class="flex h-screen bg-background text-foreground">
    <!-- Left sidebar nav -->
    <nav class="flex w-48 flex-col border-r border-border bg-sidebar p-4 gap-1 shrink-0">
      <div class="mb-4 text-sm font-semibold text-sidebar-foreground/70 uppercase tracking-wide">
        vue-mapcn
      </div>
      <RouterLink
        v-for="link in navLinks"
        :key="link.to"
        :to="link.to"
        class="rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
        active-class="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
        exact-active-class="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
      >
        {{ link.label }}
      </RouterLink>

      <div class="mt-4 pt-4 border-t border-sidebar-border">
        <div class="mb-1 px-3 text-xs font-semibold text-sidebar-foreground/50 uppercase tracking-wide">
          Blocks
        </div>
        <RouterLink
          v-for="link in blockLinks"
          :key="link.to"
          :to="link.to"
          class="rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
          active-class="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
          exact-active-class="bg-sidebar-accent text-sidebar-accent-foreground font-medium"
        >
          {{ link.label }}
        </RouterLink>
      </div>

      <div class="mt-auto pt-4 border-t border-sidebar-border">
        <button
          type="button"
          class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
          data-testid="theme-toggle"
          @click="toggleTheme"
        >
          <Sun v-if="isDark" :size="14" />
          <Moon v-else :size="14" />
          <span>{{ isDark ? "Light mode" : "Dark mode" }}</span>
        </button>
      </div>
    </nav>

    <!-- Main content area -->
    <main class="flex-1 overflow-hidden">
      <RouterView />
    </main>
  </div>
</template>
