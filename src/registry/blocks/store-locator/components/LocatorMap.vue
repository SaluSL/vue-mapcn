<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Clock, MapPin, Phone } from "@lucide/vue";
import {
  Map as MapView,
  MapControls,
  MapMarker,
  MapPopup,
  MarkerContent,
  MarkerTooltip,
} from "@/registry/map";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { Store } from "../data";

const props = defineProps<{
  stores: Store[];
  selectedId: string | null;
  center: [number, number];
}>();

const emit = defineEmits<{
  select: [id: string];
  clearSelection: [];
}>();

const selected = computed(() => props.stores.find((s) => s.id === props.selectedId));

// Template ref to the Map component (which exposes { map: ShallowRef<MapLibreGL.Map | null> })
const mapRef = ref<InstanceType<typeof MapView> | null>(null);

// Fly to the selected store when the map is ready or the selection changes
// (mirrors React's <FlyToSelected /> useEffect on [map, store]).
// Refs exposed via defineExpose are unwrapped on the public instance,
// so `mapRef.value?.map` is the MapLibreGL.Map instance (or null).
watch(
  [() => mapRef.value?.map ?? null, selected],
  ([m, store]) => {
    if (!m || !store) return;
    m.flyTo({
      center: [store.lng, store.lat],
      zoom: 14,
      duration: 800,
      essential: true,
    });
  },
);
</script>

<template>
  <div class="relative h-full">
    <SidebarTrigger class="bg-background absolute top-3 left-3 z-10 border shadow-sm md:hidden" />

    <MapView ref="mapRef" :map-options="{ center, zoom: 12, minZoom: 10, maxZoom: 17 }">
      <MapControls :show-fullscreen="true" :show-compass="true" />

      <MapMarker
        v-for="store in stores"
        :key="store.id"
        :longitude="store.lng"
        :latitude="store.lat"
        @click="emit('select', store.id)"
      >
        <MarkerContent>
          <div
            :class="
              cn(
                'text-background flex items-center justify-center rounded-full shadow-md transition-all',
                store.id === selectedId
                  ? 'bg-foreground/80 size-9 scale-110'
                  : 'bg-foreground hover:bg-muted-foreground size-7',
              )
            "
          >
            <MapPin :class="cn(store.id === selectedId ? 'size-4.5' : 'size-3.5')" />
          </div>
        </MarkerContent>
        <MarkerTooltip :offset="24" class="bg-foreground text-background">
          {{ store.name }}
        </MarkerTooltip>
      </MapMarker>

      <MapPopup
        v-if="selected"
        :longitude="selected.lng"
        :latitude="selected.lat"
        :offset="26"
        :close-button="true"
        :close-on-click="false"
        :focus-after-open="false"
        class="min-w-56"
        @close="emit('clearSelection')"
      >
        <p class="text-popover-foreground pr-5 font-medium">{{ selected.name }}</p>
        <span
          :class="
            cn(
              'mt-1 flex items-center gap-1.5 text-xs font-medium',
              selected.openNow ? 'text-foreground' : 'text-muted-foreground',
            )
          "
        >
          <span
            :class="
              cn('size-1.5 rounded-full', selected.openNow ? 'bg-emerald-500' : 'bg-neutral-500')
            "
          />
          {{ selected.openNow ? "Open now" : "Closed" }}
        </span>

        <div class="text-muted-foreground mt-2.5 space-y-1.5 text-xs tabular-nums">
          <p class="flex items-center gap-1.5">
            <MapPin class="size-3.5 shrink-0" />
            {{ selected.address }}, {{ selected.neighborhood }}
          </p>
          <p class="flex items-center gap-1.5">
            <Clock class="size-3.5 shrink-0" />
            {{ selected.hours }}
          </p>
          <p class="flex items-center gap-1.5">
            <Phone class="size-3.5 shrink-0" />
            {{ selected.phone }}
          </p>
        </div>
      </MapPopup>
    </MapView>
  </div>
</template>
