<script setup lang="ts">
import MapLibreGL from "maplibre-gl";
import { onBeforeUnmount, watch, watchEffect, useId } from "vue";
import { useMap } from "./composables";

const props = withDefaults(
  defineProps<{
    id?: string;
    coordinates: [number, number][];
    color?: string;
    width?: number;
    opacity?: number;
    dashArray?: [number, number];
    interactive?: boolean;
  }>(),
  {
    color: "#4285F4",
    width: 3,
    opacity: 0.8,
    interactive: true,
  },
);

const emit = defineEmits<{
  click: [];
  mouseenter: [];
  mouseleave: [];
}>();

const { map, isLoaded } = useMap();
const autoId = useId();
const resolvedId = props.id ?? autoId;
const sourceId = `route-source-${resolvedId}`;
const layerId = `route-layer-${resolvedId}`;

// ---------------------------------------------------------------------------
// Layer lifecycle pattern (verbatim from task-8-brief.md)
// ---------------------------------------------------------------------------

const teardown = () => {
  const m = map.value;
  if (!m) return;
  try {
    if (m.getLayer(layerId)) m.removeLayer(layerId);
    if (m.getSource(sourceId)) m.removeSource(sourceId);
  } catch { /* style may be mid-reload */ }
};

function addSourceAndLayers(m: MapLibreGL.Map) {
  m.addSource(sourceId, {
    type: "geojson",
    data: {
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates: [] },
    },
  });

  m.addLayer({
    id: layerId,
    type: "line",
    source: sourceId,
    layout: { "line-join": "round", "line-cap": "round" },
    paint: {
      "line-color": props.color,
      "line-width": props.width,
      "line-opacity": props.opacity,
      ...(props.dashArray && { "line-dasharray": props.dashArray }),
    },
  });
}

watch(
  isLoaded,
  (loaded) => {
    if (loaded && map.value) addSourceAndLayers(map.value);
    // no manual removal on false: setStyle already dropped old layers
  },
  { immediate: true },
);

onBeforeUnmount(teardown);

// ---------------------------------------------------------------------------
// Sync coordinates when they change (reference lines 1167–1179)
// ---------------------------------------------------------------------------

watchEffect(() => {
  if (!isLoaded.value || !map.value || props.coordinates.length < 2) return;
  const source = map.value.getSource(sourceId) as
    | MapLibreGL.GeoJSONSource
    | undefined;
  if (source) {
    source.setData({
      type: "Feature",
      properties: {},
      geometry: { type: "LineString", coordinates: props.coordinates },
    });
  }
});

// ---------------------------------------------------------------------------
// Sync paint properties (reference lines 1181–1188)
// ---------------------------------------------------------------------------

watchEffect(() => {
  if (!isLoaded.value || !map.value || !map.value.getLayer(layerId)) return;
  map.value.setPaintProperty(layerId, "line-color", props.color);
  map.value.setPaintProperty(layerId, "line-width", props.width);
  map.value.setPaintProperty(layerId, "line-opacity", props.opacity);
  map.value.setPaintProperty(layerId, "line-dasharray", props.dashArray);
});

// ---------------------------------------------------------------------------
// Interaction handlers (reference lines 1190–1223)
// ---------------------------------------------------------------------------

watchEffect((onCleanup) => {
  if (!isLoaded.value || !map.value || !props.interactive) return;

  const m = map.value;

  const handleClick = () => emit("click");
  const handleMouseEnter = () => {
    m.getCanvas().style.cursor = "pointer";
    emit("mouseenter");
  };
  const handleMouseLeave = () => {
    m.getCanvas().style.cursor = "";
    emit("mouseleave");
  };

  m.on("click", layerId, handleClick);
  m.on("mouseenter", layerId, handleMouseEnter);
  m.on("mouseleave", layerId, handleMouseLeave);

  onCleanup(() => {
    m.off("click", layerId, handleClick);
    m.off("mouseenter", layerId, handleMouseEnter);
    m.off("mouseleave", layerId, handleMouseLeave);
  });
});
</script>

<template></template>
