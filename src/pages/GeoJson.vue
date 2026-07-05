<script setup lang="ts">
import { ref } from "vue";
import { Map as MapCn, MapGeoJSON } from "@/registry/map";
import type { MapGeoJSONEvent } from "@/registry/map";

// GeoJSON.GeoJsonProperties = { [key: string]: any } | null, so NAME is any — no cast needed.
type Hover = MapGeoJSONEvent | null;

const COUNTRIES_URL =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson";

const hoveredCountry = ref<Hover>(null);
const clickLog = ref<string[]>([]);

const fillHoverPaint = {
  "fill-color": "#f59e0b",
  "fill-opacity": 0.8,
};

function onHover(e: MapGeoJSONEvent | null) {
  hoveredCountry.value = e;
}

function onClick(e: MapGeoJSONEvent) {
  const name = (e.feature.properties?.NAME as string | undefined) ?? "Unknown";
  const entry = `${name} (${e.longitude.toFixed(2)}, ${e.latitude.toFixed(2)})`;
  clickLog.value = [entry, ...clickLog.value].slice(0, 10);
}
</script>

<template>
  <div class="h-full w-full relative">
    <MapCn blank :map-options="{ center: [20, 20], zoom: 1.5 }">
      <MapGeoJSON
        id="world-countries"
        :data="COUNTRIES_URL"
        promote-id="NAME"
        interactive
        :fill-hover-paint="fillHoverPaint"
        @hover="onHover"
        @click="onClick"
      />
    </MapCn>

    <!-- Hover card overlay -->
    <Transition name="fade">
      <div
        v-if="hoveredCountry"
        class="absolute bottom-6 left-1/2 -translate-x-1/2 bg-background/95 backdrop-blur-sm border border-border rounded-lg px-5 py-3 shadow-lg text-sm pointer-events-none"
      >
        <div class="font-semibold text-foreground">
          {{ (hoveredCountry.feature.properties?.NAME as string | undefined) ?? "Unknown" }}
        </div>
        <div class="text-muted-foreground text-xs mt-0.5 font-mono">
          {{ hoveredCountry.longitude.toFixed(2) }}, {{ hoveredCountry.latitude.toFixed(2) }}
        </div>
      </div>
    </Transition>

    <!-- Click log -->
    <Transition name="slide">
      <div
        v-if="clickLog.length"
        class="absolute top-4 right-4 w-64 bg-background/95 backdrop-blur-sm border border-border rounded-lg p-3 shadow-lg"
      >
        <div class="text-xs font-semibold text-foreground/70 uppercase tracking-wide mb-2">
          Click log
        </div>
        <ul class="space-y-1">
          <li
            v-for="(entry, i) in clickLog"
            :key="i"
            class="text-xs font-mono text-foreground truncate"
          >
            {{ entry }}
          </li>
        </ul>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.slide-enter-active,
.slide-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.slide-enter-from,
.slide-leave-to {
  opacity: 0;
  transform: translateX(8px);
}
</style>
