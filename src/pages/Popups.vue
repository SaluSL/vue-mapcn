<script setup lang="ts">
import { MapPin } from "@lucide/vue";
import { ref, defineComponent, watch, onBeforeUnmount } from "vue";
import {
  Map as MapCn,
  MapMarker,
  MapPopup,
  MarkerContent,
  MarkerPopup,
  MarkerTooltip,
  useMap,
} from "@/registry/map";

// ---------------------------------------------------------------------------
// Small renderless component that lives inside <MapCn> so it can call useMap()
// to register a map click listener. It emits each clicked lngLat upward.
// ---------------------------------------------------------------------------

const MapClickCapture = defineComponent({
  name: "MapClickCapture",
  emits: {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    click: (_lngLat: { lng: number; lat: number }) => true,
  },
  setup(_, { emit }) {
    const { map } = useMap();

    type MapClickEvent = { lngLat: { lng: number; lat: number } };
    let clickHandler: ((e: MapClickEvent) => void) | null = null;

    watch(
      map,
      (mapInstance) => {
        // Remove old listener before re-attaching (map ref changing is unlikely
        // but guards against it).
        if (clickHandler && map.value) {
          map.value.off("click", clickHandler as Parameters<typeof map.value.off>[1]);
        }
        if (!mapInstance) return;

        clickHandler = (e: MapClickEvent) =>
          emit("click", { lng: e.lngLat.lng, lat: e.lngLat.lat });
        mapInstance.on("click", clickHandler as Parameters<typeof mapInstance.on>[1]);
      },
      { immediate: true },
    );

    onBeforeUnmount(() => {
      if (clickHandler && map.value) {
        map.value.off("click", clickHandler as Parameters<typeof map.value.off>[1]);
      }
    });

    // Renderless — no DOM output.
    return () => null;
  },
});

// ---------------------------------------------------------------------------
// Demo state
// ---------------------------------------------------------------------------

const popupLngLat = ref<{ lng: number; lat: number } | null>(null);
const showPopup = ref(false);

function onMapClick(lngLat: { lng: number; lat: number }) {
  popupLngLat.value = lngLat;
  showPopup.value = true;
}

function onPopupClose() {
  showPopup.value = false;
}
</script>

<template>
  <div class="h-full w-full flex flex-col">
    <!-- Info bar -->
    <div
      class="shrink-0 border-b border-border bg-muted px-4 py-2 text-sm text-muted-foreground"
    >
      Click anywhere on the map to show a standalone popup · Hover the
      <span class="font-semibold text-foreground">green marker</span> for a tooltip · Click
      the <span class="font-semibold text-foreground">blue marker</span> to open its popup
    </div>

    <div class="flex-1 overflow-hidden">
      <MapCn :map-options="{ center: [-73.98, 40.76], zoom: 12 }">
        <!-- Renderless child — registers map.on("click") via useMap() -->
        <MapClickCapture @click="onMapClick" />

        <!-- ① Marker with click-to-open popup (close button enabled) -->
        <MapMarker :longitude="-73.9857" :latitude="40.7484">
          <MarkerContent>
            <div
              class="size-5 rounded-full bg-blue-500 border-2 border-white shadow-lg cursor-pointer"
            />
          </MarkerContent>
          <MarkerPopup :close-button="true">
            <p class="font-semibold text-sm">Empire State Building</p>
            <p class="text-xs text-muted-foreground mt-1">Click the × to close</p>
          </MarkerPopup>
        </MapMarker>

        <!-- ② Marker with hover tooltip -->
        <MapMarker :longitude="-73.9654" :latitude="40.7829">
          <MarkerContent>
            <div
              class="size-5 rounded-full bg-green-500 border-2 border-white shadow-lg cursor-default"
            />
          </MarkerContent>
          <MarkerTooltip>
            <span>Central Park</span>
          </MarkerTooltip>
        </MapMarker>

        <!-- ③ Marker with MapPin icon and tooltip -->
        <MapMarker :longitude="-73.9855" :latitude="40.758">
          <MarkerContent>
            <MapPin
              class="fill-primary stroke-white dark:stroke-black"
              :size="28"
            />
          </MarkerContent>
          <MarkerTooltip>
            <span>Times Square</span>
          </MarkerTooltip>
        </MapMarker>

        <!-- ④ Standalone MapPopup — rendered on map click, close syncs our state -->
        <MapPopup
          v-if="showPopup && popupLngLat"
          :longitude="popupLngLat.lng"
          :latitude="popupLngLat.lat"
          :close-button="true"
          @close="onPopupClose"
        >
          <p class="font-semibold text-sm">Clicked location</p>
          <p class="font-mono text-xs text-muted-foreground mt-1">
            {{ popupLngLat.lat.toFixed(5) }}, {{ popupLngLat.lng.toFixed(5) }}
          </p>
        </MapPopup>
      </MapCn>
    </div>
  </div>
</template>
