<script setup lang="ts" generic="T extends MapArcDatum = MapArcDatum">
import MapLibreGL from "maplibre-gl";
import { computed, onBeforeUnmount, watch, watchEffect, useId } from "vue";
import { useMap } from "./composables";
import {
  buildArcCoordinates,
  mergeHoverPaint,
  DEFAULT_ARC_PAINT,
  DEFAULT_ARC_LAYOUT,
  ARC_HIT_MIN_WIDTH,
  ARC_HIT_PADDING,
  type MapArcLinePaint,
  type MapArcLineLayout,
  type MapArcDatum,
  type MapArcEvent,
} from "./utils";

const props = withDefaults(
  defineProps<{
    data: T[];
    id?: string;
    curvature?: number;
    samples?: number;
    paint?: MapArcLinePaint;
    layout?: MapArcLineLayout;
    hoverPaint?: MapArcLinePaint;
    interactive?: boolean;
    beforeId?: string;
  }>(),
  {
    curvature: 0.2,
    samples: 64,
    interactive: true,
  },
);

const emit = defineEmits<{
  click: [e: MapArcEvent<T>];
  hover: [e: MapArcEvent<T> | null];
}>();

const { map, isLoaded } = useMap();
const autoId = useId();
const resolvedId = props.id ?? autoId;
const sourceId = `arc-source-${resolvedId}`;
const layerId = `arc-layer-${resolvedId}`;
const hitLayerId = `arc-hit-layer-${resolvedId}`;

// ---------------------------------------------------------------------------
// Derived state (reference lines 1673–1703)
// ---------------------------------------------------------------------------

const mergedPaint = computed(() =>
  mergeHoverPaint({ ...DEFAULT_ARC_PAINT, ...props.paint }, props.hoverPaint),
);

const mergedLayout = computed(() => ({
  ...DEFAULT_ARC_LAYOUT,
  ...props.layout,
}));

const hitWidth = computed(() => {
  const w = props.paint?.["line-width"] ?? DEFAULT_ARC_PAINT["line-width"];
  const base = typeof w === "number" ? w : ARC_HIT_MIN_WIDTH;
  return Math.max(base + ARC_HIT_PADDING, ARC_HIT_MIN_WIDTH);
});

const geoJSON = computed(() => ({
  type: "FeatureCollection" as const,
  features: props.data.map((arc) => {
    const { from, to, ...properties } = arc;
    return {
      type: "Feature" as const,
      properties,
      geometry: {
        type: "LineString" as const,
        coordinates: buildArcCoordinates(
          from,
          to,
          props.curvature,
          props.samples,
        ),
      },
    };
  }),
}));

// ---------------------------------------------------------------------------
// Layer lifecycle pattern (verbatim from task-8-brief.md)
// ---------------------------------------------------------------------------

const teardown = () => {
  const m = map.value;
  if (!m) return;
  try {
    if (m.getLayer(layerId)) m.removeLayer(layerId);
    if (m.getLayer(hitLayerId)) m.removeLayer(hitLayerId);
    if (m.getSource(sourceId)) m.removeSource(sourceId);
  } catch { /* style may be mid-reload */ }
};

function addSourceAndLayers(m: MapLibreGL.Map) {
  m.addSource(sourceId, {
    type: "geojson",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: geoJSON.value as any,
    promoteId: "id",
  });

  m.addLayer(
    {
      id: hitLayerId,
      type: "line",
      source: sourceId,
      layout: DEFAULT_ARC_LAYOUT,
      paint: {
        "line-color": "rgba(0, 0, 0, 0)",
        "line-width": hitWidth.value,
        "line-opacity": 1,
      },
    },
    props.beforeId,
  );

  m.addLayer(
    {
      id: layerId,
      type: "line",
      source: sourceId,
      layout: mergedLayout.value,
      paint: mergedPaint.value,
    },
    props.beforeId,
  );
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
// Sync features when data / curvature / samples change (reference 1757–1764)
// ---------------------------------------------------------------------------

watchEffect(() => {
  if (!isLoaded.value || !map.value) return;
  const source = map.value.getSource(sourceId) as
    | MapLibreGL.GeoJSONSource
    | undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  source?.setData(geoJSON.value as any);
});

// ---------------------------------------------------------------------------
// Sync paint / layout when they change (reference 1766–1786)
// ---------------------------------------------------------------------------

watchEffect(() => {
  if (!isLoaded.value || !map.value || !map.value.getLayer(layerId)) return;
  for (const [key, value] of Object.entries(mergedPaint.value)) {
    map.value.setPaintProperty(
      layerId,
      key as keyof MapArcLinePaint,
      value as never,
    );
  }
  for (const [key, value] of Object.entries(mergedLayout.value)) {
    map.value.setLayoutProperty(
      layerId,
      key as keyof MapArcLineLayout,
      value as never,
    );
  }
  if (map.value.getLayer(hitLayerId)) {
    map.value.setPaintProperty(hitLayerId, "line-width", hitWidth.value);
  }
});

// ---------------------------------------------------------------------------
// Interaction handlers (reference 1788–1862)
// ---------------------------------------------------------------------------

watchEffect((onCleanup) => {
  if (!isLoaded.value || !map.value || !props.interactive) return;

  const m = map.value;
  let hoveredId: string | number | null = null;

  const setHover = (next: string | number | null) => {
    if (next === hoveredId) return;
    const sourceExists = !!m.getSource(sourceId);
    if (hoveredId != null && sourceExists) {
      m.setFeatureState({ source: sourceId, id: hoveredId }, { hover: false });
    }
    hoveredId = next;
    if (next != null && sourceExists) {
      m.setFeatureState({ source: sourceId, id: next }, { hover: true });
    }
  };

  // Access props.data directly inside handlers — not in the watchEffect body,
  // so it's not tracked as a reactive dependency (Vue equivalent of latestRef).
  const findArc = (featureId: string | number | undefined) =>
    featureId == null
      ? undefined
      : props.data.find((arc) => String(arc.id) === String(featureId));

  const handleMouseMove = (e: MapLibreGL.MapLayerMouseEvent) => {
    const featureId = e.features?.[0]?.id as string | number | undefined;
    if (featureId == null || featureId === hoveredId) return;

    setHover(featureId);
    m.getCanvas().style.cursor = "pointer";

    const arc = findArc(featureId);
    if (arc) {
      emit("hover", {
        arc: arc as T,
        longitude: e.lngLat.lng,
        latitude: e.lngLat.lat,
        originalEvent: e,
      });
    }
  };

  const handleMouseLeave = () => {
    setHover(null);
    m.getCanvas().style.cursor = "";
    emit("hover", null);
  };

  const handleClick = (e: MapLibreGL.MapLayerMouseEvent) => {
    const arc = findArc(e.features?.[0]?.id as string | number | undefined);
    if (!arc) return;
    emit("click", {
      arc: arc as T,
      longitude: e.lngLat.lng,
      latitude: e.lngLat.lat,
      originalEvent: e,
    });
  };

  m.on("mousemove", hitLayerId, handleMouseMove);
  m.on("mouseleave", hitLayerId, handleMouseLeave);
  m.on("click", hitLayerId, handleClick);

  onCleanup(() => {
    m.off("mousemove", hitLayerId, handleMouseMove);
    m.off("mouseleave", hitLayerId, handleMouseLeave);
    m.off("click", hitLayerId, handleClick);
    setHover(null);
    m.getCanvas().style.cursor = "";
  });
});
</script>

<template></template>
