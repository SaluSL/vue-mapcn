<script setup lang="ts">
import MapLibreGL from "maplibre-gl";
import type { PointLike } from "maplibre-gl";
import { markRaw, onBeforeUnmount, provide, watch } from "vue";
import { MARKER_INJECTION_KEY, useMap } from "./composables";

type Alignment = "map" | "viewport" | "auto";

const props = withDefaults(
  defineProps<{
    longitude: number;
    latitude: number;
    draggable?: boolean;
    offset?: PointLike;
    rotation?: number;
    rotationAlignment?: Alignment;
    pitchAlignment?: Alignment;
    anchor?: MapLibreGL.PositionAnchor;
    color?: string;
    scale?: number;
  }>(),
  { draggable: false },
);

const emit = defineEmits<{
  click: [e: MouseEvent];
  mouseenter: [e: MouseEvent];
  mouseleave: [e: MouseEvent];
  dragstart: [lngLat: { lng: number; lat: number }];
  drag: [lngLat: { lng: number; lat: number }];
  dragend: [lngLat: { lng: number; lat: number }];
}>();

const { map } = useMap();

// Create the marker instance once. Use a custom div element so MarkerContent
// can teleport arbitrary children into it (matches reference line 472–476).
const marker = markRaw(
  new MapLibreGL.Marker({
    element: document.createElement("div"),
    draggable: props.draggable,
    ...(props.offset !== undefined && { offset: props.offset }),
    ...(props.rotation !== undefined && { rotation: props.rotation }),
    ...(props.rotationAlignment !== undefined && {
      rotationAlignment: props.rotationAlignment,
    }),
    ...(props.pitchAlignment !== undefined && {
      pitchAlignment: props.pitchAlignment,
    }),
    ...(props.anchor !== undefined && { anchor: props.anchor }),
    ...(props.color !== undefined && { color: props.color }),
    ...(props.scale !== undefined && { scale: props.scale }),
  }).setLngLat([props.longitude, props.latitude]),
);

// Attach DOM event listeners (reference lines 478–490).
const handleClick = (e: MouseEvent) => emit("click", e);
const handleMouseEnter = (e: MouseEvent) => emit("mouseenter", e);
const handleMouseLeave = (e: MouseEvent) => emit("mouseleave", e);

const el = marker.getElement();
el.addEventListener("click", handleClick);
el.addEventListener("mouseenter", handleMouseEnter);
el.addEventListener("mouseleave", handleMouseLeave);

// Attach marker drag events (reference lines 492–507).
marker.on("dragstart", () => {
  const lngLat = marker.getLngLat();
  emit("dragstart", { lng: lngLat.lng, lat: lngLat.lat });
});
marker.on("drag", () => {
  const lngLat = marker.getLngLat();
  emit("drag", { lng: lngLat.lng, lat: lngLat.lat });
});
marker.on("dragend", () => {
  const lngLat = marker.getLngLat();
  emit("dragend", { lng: lngLat.lng, lat: lngLat.lat });
});

// Add marker to map once map is ready; remove it on cleanup (reference lines 514–524).
watch(
  map,
  (mapInstance) => {
    if (mapInstance) {
      marker.addTo(mapInstance);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  el.removeEventListener("click", handleClick);
  el.removeEventListener("mouseenter", handleMouseEnter);
  el.removeEventListener("mouseleave", handleMouseLeave);
  marker.remove();
});

// Diff-and-set watch — ports reference lines 526–565 exactly.
// Watches all reactive props and only calls setters when the value changed.
watch(
  () => [
    props.longitude,
    props.latitude,
    props.draggable,
    props.offset,
    props.rotation,
    props.rotationAlignment,
    props.pitchAlignment,
  ] as const,
  ([longitude, latitude, draggable, offset, rotation, rotationAlignment, pitchAlignment]) => {
    const current = marker.getLngLat();
    if (current.lng !== longitude || current.lat !== latitude) {
      marker.setLngLat([longitude, latitude]);
    }

    if (marker.isDraggable() !== draggable) {
      marker.setDraggable(draggable);
    }

    const currentOffset = marker.getOffset();
    const newOffset = offset ?? [0, 0];
    const [newOffsetX, newOffsetY] = Array.isArray(newOffset)
      ? newOffset
      : [(newOffset as { x: number; y: number }).x, (newOffset as { x: number; y: number }).y];
    if (currentOffset.x !== newOffsetX || currentOffset.y !== newOffsetY) {
      marker.setOffset(newOffset);
    }

    if (marker.getRotation() !== (rotation ?? 0)) {
      marker.setRotation(rotation ?? 0);
    }
    if (marker.getRotationAlignment() !== (rotationAlignment ?? "auto")) {
      marker.setRotationAlignment(rotationAlignment ?? "auto");
    }
    if (marker.getPitchAlignment() !== (pitchAlignment ?? "auto")) {
      marker.setPitchAlignment(pitchAlignment ?? "auto");
    }
  },
);

// Provide marker context to child components (MarkerContent, MarkerLabel, etc.)
provide(MARKER_INJECTION_KEY, { marker, map });
</script>

<template>
  <slot />
</template>
