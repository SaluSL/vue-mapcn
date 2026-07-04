<script setup lang="ts">
import { ref } from "vue";
import { Map as MapCn, MapRoute } from "@/registry/map";

const statusLines = ref<string[]>([]);

function log(msg: string) {
  statusLines.value.unshift(`[${new Date().toLocaleTimeString()}] ${msg}`);
  if (statusLines.value.length > 20) statusLines.value.length = 20;
}

// Solid blue route: Central Park perimeter (approximate)
const solidCoords: [number, number][] = [
  [-73.9737, 40.7644],
  [-73.9816, 40.7682],
  [-73.9741, 40.8009],
  [-73.9494, 40.7968],
  [-73.9737, 40.7644],
];

// Dashed orange route: Midtown cross-town
const dashedCoords: [number, number][] = [
  [-74.006, 40.7128],
  [-73.975, 40.735],
  [-73.95, 40.75],
  [-73.92, 40.76],
];
</script>

<template>
  <div class="h-full w-full flex flex-col">
    <!-- Status bar -->
    <div class="shrink-0 border-b border-border bg-muted px-4 py-2 text-sm text-muted-foreground min-h-[2.5rem] flex items-center gap-2 overflow-hidden">
      <span class="font-medium text-foreground shrink-0">Events:</span>
      <span v-if="statusLines.length" class="truncate font-mono text-xs">
        {{ statusLines[0] }}
      </span>
      <span v-else class="italic">hover or click a route to see events here</span>
    </div>

    <div class="flex-1 overflow-hidden">
      <MapCn :map-options="{ center: [-73.97, 40.77], zoom: 11 }">
        <!-- Solid blue route (default style) -->
        <MapRoute
          id="solid-route"
          :coordinates="solidCoords"
          color="#4285F4"
          :width="4"
          :opacity="0.85"
          @click="log('solid route clicked')"
          @mouseenter="log('solid route hover start')"
          @mouseleave="log('solid route hover end')"
        />

        <!-- Dashed orange route -->
        <MapRoute
          id="dashed-route"
          :coordinates="dashedCoords"
          color="#F4A340"
          :width="3"
          :opacity="0.9"
          :dash-array="[4, 3]"
          @click="log('dashed route clicked')"
          @mouseenter="log('dashed route hover start')"
          @mouseleave="log('dashed route hover end')"
        />
      </MapCn>
    </div>

    <!-- Event log -->
    <div
      v-if="statusLines.length"
      class="shrink-0 border-t border-border bg-muted px-4 py-2 text-xs font-mono text-muted-foreground max-h-24 overflow-y-auto"
    >
      <div v-for="(line, i) in statusLines" :key="i">{{ line }}</div>
    </div>
  </div>
</template>
