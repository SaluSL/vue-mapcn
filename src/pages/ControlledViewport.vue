<script setup lang="ts">
import { ref } from "vue";
import { Map as MapCn } from "@/registry/map";
import type { MapViewport } from "@/registry/map";

const viewport = ref<Partial<MapViewport>>({
  center: [-74.006, 40.7128],
  zoom: 9,
});

function flyToTokyo() {
  viewport.value = { center: [139.767, 35.681], zoom: 9 };
}

function flyToNYC() {
  viewport.value = { center: [-74.006, 40.7128], zoom: 9 };
}
</script>

<template>
  <div class="h-full w-full flex flex-col">
    <!-- Readout panel -->
    <div class="flex items-center gap-6 px-4 py-2 border-b border-border bg-sidebar text-sm shrink-0">
      <span class="font-medium text-sidebar-foreground/70">Controlled Viewport</span>
      <div class="flex items-center gap-4 text-foreground font-mono text-xs">
        <span>
          <span class="text-muted-foreground mr-1">lng</span>
          {{ viewport.center ? viewport.center[0].toFixed(4) : "—" }}
        </span>
        <span>
          <span class="text-muted-foreground mr-1">lat</span>
          {{ viewport.center ? viewport.center[1].toFixed(4) : "—" }}
        </span>
        <span>
          <span class="text-muted-foreground mr-1">zoom</span>
          {{ viewport.zoom !== undefined ? Number(viewport.zoom).toFixed(2) : "—" }}
        </span>
        <span>
          <span class="text-muted-foreground mr-1">bearing</span>
          {{ viewport.bearing !== undefined ? Number(viewport.bearing).toFixed(1) : "0.0" }}°
        </span>
        <span>
          <span class="text-muted-foreground mr-1">pitch</span>
          {{ viewport.pitch !== undefined ? Number(viewport.pitch).toFixed(1) : "0.0" }}°
        </span>
      </div>
      <div class="flex items-center gap-2 ml-auto">
        <button
          type="button"
          class="rounded-md px-3 py-1.5 text-xs bg-sidebar-accent hover:bg-sidebar-accent/80 text-sidebar-accent-foreground transition-colors"
          @click="flyToTokyo"
        >
          Fly to Tokyo
        </button>
        <button
          type="button"
          class="rounded-md px-3 py-1.5 text-xs bg-sidebar-accent hover:bg-sidebar-accent/80 text-sidebar-accent-foreground transition-colors"
          @click="flyToNYC"
        >
          Fly to NYC
        </button>
      </div>
    </div>

    <!-- Map -->
    <div class="flex-1 overflow-hidden">
      <MapCn
        v-model:viewport="viewport"
        class="h-full w-full"
      />
    </div>
  </div>
</template>
