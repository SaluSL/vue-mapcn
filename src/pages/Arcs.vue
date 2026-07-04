<script setup lang="ts">
import { ref } from "vue";
import { Map as MapCn, MapArc } from "@/registry/map";
import type { MapArcDatum, MapArcEvent } from "@/registry/map";

type CityArc = MapArcDatum & {
  fromCity: string;
  toCity: string;
  color: string;
};

const arcs: CityArc[] = [
  { id: "nyc-lon",  from: [-74.006, 40.713],  to: [-0.128, 51.507],    fromCity: "New York",    toCity: "London",    color: "#4285F4" },
  { id: "lon-tok",  from: [-0.128, 51.507],    to: [139.692, 35.689],   fromCity: "London",      toCity: "Tokyo",     color: "#EA4335" },
  { id: "tok-syd",  from: [139.692, 35.689],   to: [151.209, -33.868],  fromCity: "Tokyo",       toCity: "Sydney",    color: "#34A853" },
  { id: "syd-dxb",  from: [151.209, -33.868],  to: [55.27, 25.204],     fromCity: "Sydney",      toCity: "Dubai",     color: "#FBBC05" },
  { id: "dxb-nyc",  from: [55.27, 25.204],     to: [-74.006, 40.713],   fromCity: "Dubai",       toCity: "New York",  color: "#9C27B0" },
  { id: "nyc-lax",  from: [-74.006, 40.713],   to: [-118.243, 34.052],  fromCity: "New York",    toCity: "Los Angeles", color: "#00BCD4" },
  { id: "lax-tok",  from: [-118.243, 34.052],  to: [139.692, 35.689],   fromCity: "Los Angeles", toCity: "Tokyo",     color: "#FF5722" },
];

const hoveredArc = ref<MapArcEvent<CityArc> | null>(null);

const hoverPaint = {
  "line-width": 5,
  "line-opacity": 1,
};

const paint = {
  "line-width": 2,
  "line-opacity": 0.7,
  "line-color": "#4285F4",
};

function onHover(e: MapArcEvent<CityArc> | null) {
  hoveredArc.value = e;
}

function onClick(e: MapArcEvent<CityArc>) {
  console.log("Arc clicked:", e.arc.fromCity, "→", e.arc.toCity);
}
</script>

<template>
  <div class="h-full w-full relative">
    <MapCn blank :map-options="{ center: [20, 20], zoom: 1.5 }">
      <MapArc
        id="world-arcs"
        :data="arcs"
        :paint="paint"
        :hover-paint="hoverPaint"
        :curvature="0.3"
        :samples="80"
        @hover="onHover"
        @click="onClick"
      />
    </MapCn>

    <!-- Hover card overlay -->
    <Transition name="fade">
      <div
        v-if="hoveredArc"
        class="absolute bottom-6 left-1/2 -translate-x-1/2 bg-background/95 backdrop-blur-sm border border-border rounded-lg px-5 py-3 shadow-lg text-sm pointer-events-none"
      >
        <div class="font-semibold text-foreground">
          {{ hoveredArc.arc.fromCity }} → {{ hoveredArc.arc.toCity }}
        </div>
        <div class="text-muted-foreground text-xs mt-1 font-mono">
          {{ hoveredArc.arc.id }}
        </div>
        <div class="text-muted-foreground text-xs mt-0.5 font-mono">
          {{ hoveredArc.longitude.toFixed(2) }}, {{ hoveredArc.latitude.toFixed(2) }}
        </div>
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
</style>
