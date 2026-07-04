<script setup lang="ts">
import { MapPin } from "@lucide/vue";
import { ref } from "vue";
import { Map as MapCn, MapMarker, MarkerContent, MarkerLabel } from "@/registry/map";

const locations = [
  { id: 1, name: "Empire State Building", lng: -73.9857, lat: 40.7484 },
  { id: 2, name: "Central Park", lng: -73.9654, lat: 40.7829 },
  { id: 3, name: "Times Square", lng: -73.9855, lat: 40.758 },
];

// Draggable marker — updates on drag
const draggablePos = ref({ lng: -73.975, lat: 40.765 });

function onDrag(lngLat: { lng: number; lat: number }) {
  draggablePos.value = { lng: lngLat.lng, lat: lngLat.lat };
}

function onMarkerClick(name: string, e: MouseEvent) {
  console.log(`Marker clicked: ${name}`, e);
}
</script>

<template>
  <div class="h-full w-full flex flex-col">
    <!-- Coordinates readout for the draggable marker -->
    <div class="shrink-0 border-b border-border bg-muted px-4 py-2 text-sm font-mono text-muted-foreground">
      Draggable marker:
      <span class="tabular-nums text-foreground">
        {{ draggablePos.lat.toFixed(5) }}, {{ draggablePos.lng.toFixed(5) }}
      </span>
      <span class="ml-4 text-xs">(drag it on the map)</span>
    </div>

    <div class="flex-1 overflow-hidden">
      <MapCn :map-options="{ center: [-73.98, 40.76], zoom: 12 }">
        <!-- Named location markers with custom content + label -->
        <MapMarker
          v-for="loc in locations"
          :key="loc.id"
          :longitude="loc.lng"
          :latitude="loc.lat"
          @click="onMarkerClick(loc.name, $event)"
        >
          <MarkerContent>
            <div class="relative">
              <div class="bg-primary size-4 rounded-full border-2 border-white shadow-lg" />
              <MarkerLabel>{{ loc.name }}</MarkerLabel>
            </div>
          </MarkerContent>
        </MapMarker>

        <!-- Default marker: no MarkerContent → blue dot rendered automatically -->
        <MapMarker :longitude="-73.99" :latitude="40.745">
          <MarkerContent />
        </MapMarker>

        <!-- Draggable marker with MapPin icon -->
        <MapMarker
          draggable
          :longitude="draggablePos.lng"
          :latitude="draggablePos.lat"
          @drag="onDrag"
          @dragend="onDrag"
        >
          <MarkerContent>
            <div class="cursor-move">
              <MapPin
                class="fill-black stroke-white dark:fill-white dark:stroke-black"
                :size="28"
              />
            </div>
          </MarkerContent>
        </MapMarker>
      </MapCn>
    </div>
  </div>
</template>
