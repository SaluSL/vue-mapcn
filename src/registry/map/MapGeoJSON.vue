<script setup lang="ts" generic="P extends GeoJSON.GeoJsonProperties = GeoJSON.GeoJsonProperties">
import MapLibreGL from "maplibre-gl";
import type * as GeoJSON from "geojson";
import { computed, onBeforeUnmount, watch, watchEffect, useId } from "vue";
import { useMap } from "./composables";
import {
  GEOJSON_DEFAULT_COLORS,
  mergeHoverPaint,
  type MapFillPaint,
  type MapLinePaint,
  type MapGeoJSONFeature,
  type MapGeoJSONEvent,
} from "./utils";

const props = withDefaults(
  defineProps<{
    /** GeoJSON data (FeatureCollection, Feature, Geometry) or a URL string. */
    data:
      | GeoJSON.FeatureCollection<GeoJSON.Geometry, P>
      | GeoJSON.Feature<GeoJSON.Geometry, P>
      | GeoJSON.Geometry
      | string;
    /** Optional unique identifier prefix for the source/layers. Auto-generated if not provided. */
    id?: string;
    /**
     * Feature property to promote to the feature `id`. Required for hover
     * feature-state (`fillHoverPaint`) and stable event payloads.
     */
    promoteId?: string;
    /**
     * Paint for the polygon fill layer. Merged on top of a theme-aware default
     * fill color. Pass `false` to omit the fill layer entirely.
     */
    fillPaint?: MapFillPaint | false;
    /**
     * Paint for the outline layer. Merged on top of a hairline default.
     * Pass `false` to omit the layer.
     */
    linePaint?: MapLinePaint | false;
    /**
     * Paint merged onto the fill layer for the hovered feature, applied as a
     * `case` expression keyed on hover feature-state. Requires `promoteId`.
     */
    fillHoverPaint?: MapFillPaint;
    /** Whether features respond to mouse events (default: false). */
    interactive?: boolean;
    /** Optional MapLibre layer id to insert the layers before (z-order control). */
    beforeId?: string;
  }>(),
  {
    interactive: false,
    // Factory defaults prevent Vue's Boolean-cast rule: when `false` appears in
    // a prop type union, Vue resolves it to the Boolean constructor and casts
    // absent (undefined) props to `false`. Providing any default — even one that
    // returns undefined — sets hasDefault=true so the cast is skipped, letting
    // us distinguish "not passed → undefined (show with defaults)" from
    // "explicitly false → omit the layer".
    fillPaint: (() => undefined) as unknown as () => MapFillPaint | false,
    linePaint: (() => undefined) as unknown as () => MapLinePaint | false,
  },
);

const emit = defineEmits<{
  click: [e: MapGeoJSONEvent<P>];
  hover: [e: MapGeoJSONEvent<P> | null];
}>();

const { map, isLoaded, resolvedTheme } = useMap();
const autoId = useId();
const resolvedId = props.id ?? autoId;
const sourceId = `geojson-source-${resolvedId}`;
const fillLayerId = `geojson-fill-${resolvedId}`;
const lineLayerId = `geojson-line-${resolvedId}`;

// ---------------------------------------------------------------------------
// Derived state (reference lines 1334–1356)
// ---------------------------------------------------------------------------

const defaults = computed(() => GEOJSON_DEFAULT_COLORS[resolvedTheme.value]);

const mergedFillPaint = computed((): MapFillPaint =>
  mergeHoverPaint(
    {
      "fill-color": defaults.value.fill,
      ...(props.fillPaint || {}),
    } as MapFillPaint,
    props.fillHoverPaint,
  ),
);

const mergedLinePaint = computed((): MapLinePaint => ({
  "line-color": defaults.value.line,
  "line-width": 0.5,
  ...(props.linePaint || {}),
} as MapLinePaint));

// ---------------------------------------------------------------------------
// Layer lifecycle — mirrors MapArc.vue pattern.
// Source + initial layers are added inside watch(isLoaded, { immediate: true })
// so they run synchronously during setup (not deferred like watchEffect).
// (reference lines 1359–1422)
// ---------------------------------------------------------------------------

const teardown = () => {
  const m = map.value;
  if (!m) return;
  try {
    if (m.getLayer(lineLayerId)) m.removeLayer(lineLayerId);
    if (m.getLayer(fillLayerId)) m.removeLayer(fillLayerId);
    if (m.getSource(sourceId)) m.removeSource(sourceId);
  } catch { /* style may be mid-reload */ }
};

watch(
  isLoaded,
  (loaded) => {
    if (!loaded || !map.value) return;
    const m = map.value;

    m.addSource(sourceId, {
      type: "geojson",
      data: props.data as string | GeoJSON.GeoJSON,
      ...(props.promoteId ? { promoteId: props.promoteId } : {}),
    });

    if (props.fillPaint !== false) {
      m.addLayer(
        {
          id: fillLayerId,
          type: "fill",
          source: sourceId,
          paint: mergedFillPaint.value,
        },
        props.beforeId,
      );
    }
    if (props.linePaint !== false) {
      m.addLayer(
        {
          id: lineLayerId,
          type: "line",
          source: sourceId,
          paint: mergedLinePaint.value,
        },
        props.beforeId,
      );
    }
  },
  { immediate: true },
);

onBeforeUnmount(teardown);

// ---------------------------------------------------------------------------
// Sync data when it changes (reference lines 1381–1387)
// ---------------------------------------------------------------------------

watchEffect(() => {
  if (!isLoaded.value || !map.value) return;
  const source = map.value.getSource(sourceId) as
    | MapLibreGL.GeoJSONSource
    | undefined;
  source?.setData(props.data as never);
});

// ---------------------------------------------------------------------------
// Sync paint properties reactively — re-runs when theme or paint props change.
// Layer add/remove for dynamic fillPaint/linePaint false changes handled below.
// (reference lines 1424–1453)
// ---------------------------------------------------------------------------

watchEffect(() => {
  if (!isLoaded.value || !map.value) return;
  const m = map.value;

  if (props.fillPaint !== false && m.getLayer(fillLayerId)) {
    for (const [key, value] of Object.entries(mergedFillPaint.value)) {
      m.setPaintProperty(
        fillLayerId,
        key as keyof MapFillPaint,
        value as never,
      );
    }
  }
  if (props.linePaint !== false && m.getLayer(lineLayerId)) {
    for (const [key, value] of Object.entries(mergedLinePaint.value)) {
      m.setPaintProperty(
        lineLayerId,
        key as keyof MapLinePaint,
        value as never,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// Dynamic layer add/remove when fillPaint/linePaint false-ness changes after
// initial mount (reference lines 1396–1422).
// ---------------------------------------------------------------------------

watch(
  [() => props.fillPaint === false, () => props.linePaint === false],
  ([hideFill, hideLine]) => {
    if (!isLoaded.value || !map.value) return;
    const m = map.value;
    try {
      if (!hideFill && !m.getLayer(fillLayerId) && m.getSource(sourceId)) {
        m.addLayer(
          {
            id: fillLayerId,
            type: "fill",
            source: sourceId,
            paint: mergedFillPaint.value,
          },
          props.beforeId,
        );
      } else if (hideFill && m.getLayer(fillLayerId)) {
        m.removeLayer(fillLayerId);
      }
      if (!hideLine && !m.getLayer(lineLayerId) && m.getSource(sourceId)) {
        m.addLayer(
          {
            id: lineLayerId,
            type: "line",
            source: sourceId,
            paint: mergedLinePaint.value,
          },
          props.beforeId,
        );
      } else if (hideLine && m.getLayer(lineLayerId)) {
        m.removeLayer(lineLayerId);
      }
    } catch { /* style may be mid-reload */ }
  },
);

// ---------------------------------------------------------------------------
// Interaction handlers — bound to the fill layer (reference lines 1456–1520).
// Uses watchEffect so dependencies (interactive, showFill, isLoaded) are
// tracked automatically and handlers are re-bound when they change.
// ---------------------------------------------------------------------------

watchEffect((onCleanup) => {
  if (!isLoaded.value || !map.value || !props.interactive || props.fillPaint === false) return;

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

  // Access props inside handlers directly — not tracked as reactive deps
  // (Vue equivalent of React's latestRef pattern).
  const handleMouseMove = (e: MapLibreGL.MapLayerMouseEvent) => {
    const feature = e.features?.[0];
    if (!feature) return;
    m.getCanvas().style.cursor = "pointer";

    const featureId = feature.id;
    if (featureId === hoveredId) return;
    setHover(featureId ?? null);
    emit("hover", {
      feature: feature as unknown as MapGeoJSONFeature<P>,
      longitude: e.lngLat.lng,
      latitude: e.lngLat.lat,
      originalEvent: e,
    });
  };

  const handleMouseLeave = () => {
    setHover(null);
    m.getCanvas().style.cursor = "";
    emit("hover", null);
  };

  const handleClick = (e: MapLibreGL.MapLayerMouseEvent) => {
    const feature = e.features?.[0];
    if (!feature) return;
    emit("click", {
      feature: feature as unknown as MapGeoJSONFeature<P>,
      longitude: e.lngLat.lng,
      latitude: e.lngLat.lat,
      originalEvent: e,
    });
  };

  m.on("mousemove", fillLayerId, handleMouseMove);
  m.on("mouseleave", fillLayerId, handleMouseLeave);
  m.on("click", fillLayerId, handleClick);

  onCleanup(() => {
    m.off("mousemove", fillLayerId, handleMouseMove);
    m.off("mouseleave", fillLayerId, handleMouseLeave);
    m.off("click", fillLayerId, handleClick);
    setHover(null);
    m.getCanvas().style.cursor = "";
  });
});
</script>

<template></template>
