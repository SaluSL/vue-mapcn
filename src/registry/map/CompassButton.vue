<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from "vue";
import { useMap } from "./composables";
import ControlButton from "./ControlButton.vue";

const emit = defineEmits<{
  click: [];
}>();

const { map } = useMap();
const compassRef = ref<SVGSVGElement | null>(null);

let updateRotation: (() => void) | null = null;
let currentMap: { off: (event: string, fn: () => void) => void } | null = null;

watch(
  [map, compassRef],
  ([mapInstance]) => {
    if (mapInstance !== currentMap) {
      // Clean up listeners on the previous map instance
      if (updateRotation && currentMap) {
        currentMap.off("rotate", updateRotation);
        currentMap.off("pitch", updateRotation);
      }
      updateRotation = null;
      currentMap = null;

      if (mapInstance) {
        currentMap = mapInstance;
        updateRotation = () => {
          if (!compassRef.value) return;
          const bearing = mapInstance.getBearing();
          const pitch = mapInstance.getPitch();
          compassRef.value.style.transform = `rotateX(${pitch}deg) rotateZ(${-bearing}deg)`;
        };

        mapInstance.on("rotate", updateRotation);
        mapInstance.on("pitch", updateRotation);
      }
    }

    updateRotation?.();
  },
  { immediate: true, flush: "post" },
);

onBeforeUnmount(() => {
  if (updateRotation && currentMap) {
    currentMap.off("rotate", updateRotation);
    currentMap.off("pitch", updateRotation);
  }
});
</script>

<template>
  <ControlButton label="Reset bearing to north" @click="emit('click')">
    <svg
      ref="compassRef"
      viewBox="0 0 24 24"
      class="size-5 transition-transform duration-200"
      style="transform-style: preserve-3d"
    >
      <path d="M12 2L16 12H12V2Z" class="fill-red-500" />
      <path d="M12 2L8 12H12V2Z" class="fill-red-300" />
      <path d="M12 22L16 12H12V22Z" class="fill-muted-foreground/60" />
      <path d="M12 22L8 12H12V22Z" class="fill-muted-foreground/30" />
    </svg>
  </ControlButton>
</template>
