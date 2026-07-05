<script setup lang="ts">
import { ref } from "vue";
import { Map as MapCn, MapClusterLayer, MapPopup } from "@/registry/map";
import type * as GeoJSON from "geojson";

const EARTHQUAKES_URL =
  "https://maplibre.org/maplibre-gl-js/docs/assets/earthquakes.geojson";

// Popup state — longitude, latitude and the clicked feature's properties
const popupLng = ref<number | null>(null);
const popupLat = ref<number | null>(null);
const popupMag = ref<number | null>(null);

function onPointClick(
  feature: GeoJSON.Feature<GeoJSON.Point>,
  coordinates: [number, number],
) {
  popupLng.value = coordinates[0];
  popupLat.value = coordinates[1];
  popupMag.value = (feature.properties?.mag as number | undefined) ?? null;
}

function closePopup() {
  popupLng.value = null;
  popupLat.value = null;
  popupMag.value = null;
}
</script>

<template>
  <div class="h-full w-full relative">
    <MapCn :map-options="{ center: [0, 20], zoom: 1.5 }" @click="closePopup">
      <MapClusterLayer
        :data="EARTHQUAKES_URL"
        :cluster-max-zoom="14"
        :cluster-radius="50"
        @point-click="onPointClick"
      />

      <MapPopup
        v-if="popupLng !== null && popupLat !== null"
        :longitude="popupLng"
        :latitude="popupLat"
        :close-on-click="false"
        close-button
        @close="closePopup"
      >
        <div class="p-2 text-sm">
          <div class="font-semibold text-foreground mb-1">Earthquake</div>
          <div class="text-muted-foreground font-mono">
            Magnitude:
            <span class="text-foreground font-semibold">
              {{ popupMag !== null ? popupMag.toFixed(1) : "N/A" }}
            </span>
          </div>
          <div class="text-muted-foreground font-mono text-xs mt-1">
            {{ popupLng.toFixed(3) }}, {{ popupLat.toFixed(3) }}
          </div>
        </div>
      </MapPopup>
    </MapCn>
  </div>
</template>
