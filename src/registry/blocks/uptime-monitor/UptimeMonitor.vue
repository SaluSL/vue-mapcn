<script setup lang="ts">
import { ref } from "vue";
import { Map, MapControls, MapGeoJSON } from "@/registry/map";
import EdgeNodeMarker from "./components/EdgeNodeMarker.vue";
import StatusSidebar from "./components/StatusSidebar.vue";
import { edgeNodes, mapView, WORLD_GEOJSON } from "./data";

const hoveredId = ref<string | null>(null);
const selectedId = ref<string | null>(null);

function handleSelect(id: string) {
  selectedId.value = selectedId.value === id ? null : id;
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center p-4">
    <div class="bg-card flex h-[500px] w-full max-w-4xl overflow-hidden rounded-xl border shadow-sm">
      <StatusSidebar
        :nodes="edgeNodes"
        :hovered-id="hoveredId"
        :selected-id="selectedId"
        @hover="hoveredId = $event"
        @unhover="hoveredId = null"
        @select="handleSelect"
      />

      <div class="relative min-w-0 flex-1">
        <Map
          :blank="true"
          :map-options="{
            center: mapView.center,
            zoom: mapView.zoom,
            minZoom: mapView.minZoom,
            maxZoom: mapView.maxZoom,
            scrollZoom: false,
            dragRotate: false,
            pitchWithRotate: false,
          }"
        >
          <MapGeoJSON :data="WORLD_GEOJSON" :line-paint="false" />

          <EdgeNodeMarker
            v-for="node in edgeNodes"
            :key="node.id"
            :node="node"
            :is-hovered="hoveredId === node.id"
            :is-selected="selectedId === node.id"
            @hover="hoveredId = node.id"
            @unhover="hoveredId = null"
            @select="handleSelect(node.id)"
          />

          <MapControls class="bottom-2" />
        </Map>
      </div>
    </div>
  </div>
</template>
