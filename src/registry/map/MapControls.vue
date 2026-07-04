<script setup lang="ts">
import { ref } from "vue";
import { Plus, Minus, Locate, Maximize, Loader2 } from "@lucide/vue";
import { cn } from "@/lib/utils";
import { useMap } from "./composables";
import ControlGroup from "./ControlGroup.vue";
import ControlButton from "./ControlButton.vue";
import CompassButton from "./CompassButton.vue";

const props = withDefaults(
  defineProps<{
    position?: "top-left" | "top-right" | "bottom-left" | "bottom-right";
    showZoom?: boolean;
    showCompass?: boolean;
    showLocate?: boolean;
    showFullscreen?: boolean;
    class?: string;
  }>(),
  {
    position: "bottom-right",
    showZoom: true,
    showCompass: false,
    showLocate: false,
    showFullscreen: false,
  },
);

const emit = defineEmits<{
  locate: [coords: { longitude: number; latitude: number }];
}>();

const positionClasses: Record<string, string> = {
  "top-left": "top-2 left-2",
  "top-right": "top-2 right-2",
  "bottom-left": "bottom-2 left-2",
  "bottom-right": "bottom-10 right-2",
};

const { map } = useMap();
const waitingForLocation = ref(false);

function handleZoomIn() {
  map.value?.zoomTo(map.value.getZoom() + 1, { duration: 300 });
}

function handleZoomOut() {
  map.value?.zoomTo(map.value.getZoom() - 1, { duration: 300 });
}

function handleResetBearing() {
  map.value?.resetNorthPitch({ duration: 300 });
}

function handleLocate() {
  waitingForLocation.value = true;
  if ("geolocation" in navigator) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          longitude: pos.coords.longitude,
          latitude: pos.coords.latitude,
        };
        map.value?.flyTo({
          center: [coords.longitude, coords.latitude],
          zoom: 14,
          duration: 1500,
        });
        emit("locate", coords);
        waitingForLocation.value = false;
      },
      (error) => {
        console.error("Error getting location:", error);
        waitingForLocation.value = false;
      },
    );
  }
}

function handleFullscreen() {
  const container = map.value?.getContainer();
  if (!container) return;
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    container.requestFullscreen();
  }
}
</script>

<template>
  <div
    :class="
      cn(
        'absolute z-10 flex flex-col gap-1.5',
        positionClasses[props.position],
        props.class,
      )
    "
  >
    <ControlGroup v-if="props.showZoom">
      <ControlButton label="Zoom in" @click="handleZoomIn">
        <Plus class="size-4" />
      </ControlButton>
      <ControlButton label="Zoom out" @click="handleZoomOut">
        <Minus class="size-4" />
      </ControlButton>
    </ControlGroup>

    <ControlGroup v-if="props.showCompass">
      <CompassButton @click="handleResetBearing" />
    </ControlGroup>

    <ControlGroup v-if="props.showLocate">
      <ControlButton
        label="Find my location"
        :disabled="waitingForLocation"
        @click="handleLocate"
      >
        <Loader2 v-if="waitingForLocation" class="size-4 animate-spin" />
        <Locate v-else class="size-4" />
      </ControlButton>
    </ControlGroup>

    <ControlGroup v-if="props.showFullscreen">
      <ControlButton label="Toggle fullscreen" @click="handleFullscreen">
        <Maximize class="size-4" />
      </ControlButton>
    </ControlGroup>
  </div>
</template>
