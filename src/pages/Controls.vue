<script setup lang="ts">
import { ref } from "vue";
import { Map as MapCn, MapControls } from "@/registry/map";

const locatedCoords = ref<{ longitude: number; latitude: number }[]>([]);

function onLocate(coords: { longitude: number; latitude: number }) {
  locatedCoords.value.unshift(coords);
}
</script>

<template>
  <div class="h-full w-full flex flex-col">
    <!-- Info bar -->
    <div
      class="shrink-0 border-b border-border bg-muted px-4 py-2 text-sm text-muted-foreground flex items-center gap-4"
    >
      <span>
        Controls demo — zoom, compass, locate, fullscreen all enabled.
        <span class="font-semibold text-foreground">Right-drag</span> to tilt/rotate the map.
      </span>
      <span v-if="locatedCoords.length" class="font-mono text-xs text-foreground">
        Last locate: {{ locatedCoords[0].latitude.toFixed(5) }},
        {{ locatedCoords[0].longitude.toFixed(5) }}
      </span>
    </div>

    <div class="flex-1 overflow-hidden">
      <MapCn :map-options="{ center: [-74.006, 40.7128], zoom: 11 }">
        <MapControls
          position="bottom-right"
          :show-zoom="true"
          :show-compass="true"
          :show-locate="true"
          :show-fullscreen="true"
          @locate="onLocate"
        />
      </MapCn>
    </div>

    <!-- Located coordinates log -->
    <div
      v-if="locatedCoords.length"
      class="shrink-0 border-t border-border bg-muted px-4 py-2 text-xs font-mono text-muted-foreground max-h-24 overflow-y-auto"
    >
      <div class="font-semibold text-foreground mb-1">Locate log:</div>
      <div v-for="(c, i) in locatedCoords" :key="i">
        {{ i + 1 }}. lat={{ c.latitude.toFixed(6) }} lng={{ c.longitude.toFixed(6) }}
      </div>
    </div>
  </div>
</template>
