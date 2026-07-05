<script setup lang="ts" generic="P extends GeoJSON.GeoJsonProperties = GeoJSON.GeoJsonProperties">
import MapLibreGL from "maplibre-gl";
import type * as GeoJSON from "geojson";
import { onBeforeUnmount, watch, watchEffect, useId } from "vue";
import { useMap } from "./composables";

// ---------------------------------------------------------------------------
// Props & emits
// ---------------------------------------------------------------------------

const props = withDefaults(
  defineProps<{
    /** GeoJSON FeatureCollection data or URL to fetch GeoJSON from. */
    data: string | GeoJSON.FeatureCollection<GeoJSON.Point, P>;
    /** Maximum zoom level to cluster points on (default: 14). */
    clusterMaxZoom?: number;
    /** Radius of each cluster when clustering points, in pixels (default: 50). */
    clusterRadius?: number;
    /**
     * Colors for cluster circles: [small, medium, large] based on point count.
     * Default: ["#22c55e", "#eab308", "#ef4444"]
     */
    clusterColors?: [string, string, string];
    /**
     * Point-count thresholds for the color/size step expressions: [medium, large].
     * Default: [100, 750]
     */
    clusterThresholds?: [number, number];
    /** Color for unclustered individual points (default: "#3b82f6"). */
    pointColor?: string;
    /**
     * When true (default), clicking a cluster eases the map to the cluster's
     * expansion zoom. The `clusterClick` event is always emitted regardless.
     *
     * DIVERGENCE from React: React suppresses the default expansion-zoom when
     * an `onClusterClick` callback is provided. Vue cannot reliably detect
     * whether a `clusterClick` listener is attached via props/emits, so this
     * explicit boolean is used instead. Set `zoomOnClusterClick=false` to opt
     * out of the built-in zoom while still receiving `clusterClick` events.
     */
    zoomOnClusterClick?: boolean;
  }>(),
  {
    clusterMaxZoom: 14,
    clusterRadius: 50,
    // Inline literals — withDefaults is hoisted by the SFC compiler and cannot
    // reference local <script setup> variables.
    clusterColors: () => ["#22c55e", "#eab308", "#ef4444"] as [string, string, string],
    clusterThresholds: () => [100, 750] as [number, number],
    pointColor: "#3b82f6",
    zoomOnClusterClick: true,
  },
);

const emit = defineEmits<{
  /** Fired when an unclustered point is clicked. */
  pointClick: [feature: GeoJSON.Feature<GeoJSON.Point, P>, coordinates: [number, number]];
  /** Fired when a cluster circle is clicked (always, regardless of zoomOnClusterClick). */
  clusterClick: [clusterId: number, coordinates: [number, number], pointCount: number];
}>();

// ---------------------------------------------------------------------------
// Map context & stable layer IDs
// ---------------------------------------------------------------------------

const { map, isLoaded } = useMap();

// This component has no `id` prop — it always auto-generates one (reference line 1916).
const id = useId();
const sourceId = `cluster-source-${id}`;
const clusterLayerId = `clusters-${id}`;
const clusterCountLayerId = `cluster-count-${id}`;
const unclusteredLayerId = `unclustered-point-${id}`;

// ---------------------------------------------------------------------------
// Layer lifecycle (reference lines 1927–2014)
// Source + three layers are added inside watch(isLoaded, { immediate: true })
// so setup is synchronous when the map is already loaded.
// ---------------------------------------------------------------------------

const teardown = () => {
  const m = map.value;
  if (!m) return;
  try {
    if (m.getLayer(clusterCountLayerId)) m.removeLayer(clusterCountLayerId);
    if (m.getLayer(unclusteredLayerId)) m.removeLayer(unclusteredLayerId);
    if (m.getLayer(clusterLayerId)) m.removeLayer(clusterLayerId);
    if (m.getSource(sourceId)) m.removeSource(sourceId);
  } catch {
    // ignore — style may be mid-reload
  }
};

watch(
  isLoaded,
  (loaded) => {
    if (!loaded || !map.value) return;
    const m = map.value;
    const colors = props.clusterColors;
    const thresholds = props.clusterThresholds;

    // Clustered GeoJSON source
    m.addSource(sourceId, {
      type: "geojson",
      data: props.data as string | GeoJSON.GeoJSON,
      cluster: true,
      clusterMaxZoom: props.clusterMaxZoom,
      clusterRadius: props.clusterRadius,
    });

    // Cluster circles layer (reference lines 1941–1969)
    m.addLayer({
      id: clusterLayerId,
      type: "circle",
      source: sourceId,
      filter: ["has", "point_count"],
      paint: {
        "circle-color": [
          "step",
          ["get", "point_count"],
          colors[0],
          thresholds[0],
          colors[1],
          thresholds[1],
          colors[2],
        ],
        "circle-radius": [
          "step",
          ["get", "point_count"],
          20,
          thresholds[0],
          30,
          thresholds[1],
          40,
        ],
        "circle-stroke-width": 1,
        "circle-stroke-color": "#fff",
        "circle-opacity": 0.85,
      },
    });

    // Cluster count symbol layer (reference lines 1971–1985)
    m.addLayer({
      id: clusterCountLayerId,
      type: "symbol",
      source: sourceId,
      filter: ["has", "point_count"],
      layout: {
        "text-field": "{point_count_abbreviated}",
        "text-font": ["Open Sans"],
        "text-size": 12,
      },
      paint: {
        "text-color": "#fff",
      },
    });

    // Unclustered point layer (reference lines 1987–1999)
    m.addLayer({
      id: unclusteredLayerId,
      type: "circle",
      source: sourceId,
      filter: ["!", ["has", "point_count"]],
      paint: {
        "circle-color": props.pointColor,
        "circle-radius": 5,
        "circle-stroke-width": 2,
        "circle-stroke-color": "#fff",
      },
    });
  },
  { immediate: true },
);

onBeforeUnmount(teardown);

// ---------------------------------------------------------------------------
// Data sync — skipped for URL strings (reference line 2018)
// ---------------------------------------------------------------------------

watchEffect(() => {
  if (!isLoaded.value || !map.value || typeof props.data === "string") return;
  const source = map.value.getSource(sourceId) as MapLibreGL.GeoJSONSource | undefined;
  source?.setData(props.data as never);
});

// ---------------------------------------------------------------------------
// Style-prop sync — compare against a plain (non-reactive) snapshot to avoid
// redundant setPaintProperty calls (reference stylePropsRef pattern, lines 2026–2071).
// The snapshot is a plain `let` — deliberately NOT shallowRef/ref so watchEffect
// does not track it as a dependency.
// ---------------------------------------------------------------------------

let styleSnapshot = {
  clusterColors: props.clusterColors,
  clusterThresholds: props.clusterThresholds,
  pointColor: props.pointColor,
};

watchEffect(() => {
  if (!isLoaded.value || !map.value) return;
  const m = map.value;
  const colors = props.clusterColors;
  const thresholds = props.clusterThresholds;
  const pColor = props.pointColor;
  const prev = styleSnapshot;

  const colorsChanged =
    prev.clusterColors !== colors || prev.clusterThresholds !== thresholds;

  if (m.getLayer(clusterLayerId) && colorsChanged) {
    m.setPaintProperty(clusterLayerId, "circle-color", [
      "step",
      ["get", "point_count"],
      colors[0],
      thresholds[0],
      colors[1],
      thresholds[1],
      colors[2],
    ]);
    m.setPaintProperty(clusterLayerId, "circle-radius", [
      "step",
      ["get", "point_count"],
      20,
      thresholds[0],
      30,
      thresholds[1],
      40,
    ]);
  }

  if (m.getLayer(unclusteredLayerId) && prev.pointColor !== pColor) {
    m.setPaintProperty(unclusteredLayerId, "circle-color", pColor);
  }

  styleSnapshot = { clusterColors: colors, clusterThresholds: thresholds, pointColor: pColor };
});

// ---------------------------------------------------------------------------
// Click & cursor event handlers (reference lines 2073–2172)
//
// DIVERGENCE from React cursor behavior: React only sets pointer cursor for
// unclustered points when an onPointClick callback is provided. In Vue,
// listener presence cannot be detected without an extra boolean prop. We
// always set the pointer cursor on unclustered points for consistent UX.
// ---------------------------------------------------------------------------

watchEffect((onCleanup) => {
  if (!isLoaded.value || !map.value) return;
  const m = map.value;

  // Cluster click — zoom to expansion zoom when zoomOnClusterClick is true
  const handleClusterClick = async (e: MapLibreGL.MapLayerMouseEvent) => {
    const features = m.queryRenderedFeatures(e.point, { layers: [clusterLayerId] });
    if (!features.length) return;

    const feature = features[0];
    const clusterId = feature.properties?.cluster_id as number;
    const pointCount = feature.properties?.point_count as number;
    const coordinates = (feature.geometry as GeoJSON.Point).coordinates as [number, number];

    emit("clusterClick", clusterId, coordinates, pointCount);

    if (props.zoomOnClusterClick) {
      const source = m.getSource(sourceId) as MapLibreGL.GeoJSONSource;
      const zoom = await source.getClusterExpansionZoom(clusterId);
      m.easeTo({ center: coordinates, zoom });
    }
  };

  // Unclustered point click — world-copy longitude normalization (reference lines 2123–2125)
  const handlePointClick = (e: MapLibreGL.MapLayerMouseEvent) => {
    if (!e.features?.length) return;

    const feature = e.features[0];
    const coordinates = (feature.geometry as GeoJSON.Point).coordinates.slice() as [number, number];

    while (Math.abs(e.lngLat.lng - coordinates[0]) > 180) {
      coordinates[0] += e.lngLat.lng > coordinates[0] ? 360 : -360;
    }

    emit("pointClick", feature as unknown as GeoJSON.Feature<GeoJSON.Point, P>, coordinates);
  };

  const handleMouseEnterCluster = () => { m.getCanvas().style.cursor = "pointer"; };
  const handleMouseLeaveCluster = () => { m.getCanvas().style.cursor = ""; };
  // Always pointer cursor for points (see divergence note above)
  const handleMouseEnterPoint = () => { m.getCanvas().style.cursor = "pointer"; };
  const handleMouseLeavePoint = () => { m.getCanvas().style.cursor = ""; };

  m.on("click", clusterLayerId, handleClusterClick);
  m.on("click", unclusteredLayerId, handlePointClick);
  m.on("mouseenter", clusterLayerId, handleMouseEnterCluster);
  m.on("mouseleave", clusterLayerId, handleMouseLeaveCluster);
  m.on("mouseenter", unclusteredLayerId, handleMouseEnterPoint);
  m.on("mouseleave", unclusteredLayerId, handleMouseLeavePoint);

  onCleanup(() => {
    m.off("click", clusterLayerId, handleClusterClick);
    m.off("click", unclusteredLayerId, handlePointClick);
    m.off("mouseenter", clusterLayerId, handleMouseEnterCluster);
    m.off("mouseleave", clusterLayerId, handleMouseLeaveCluster);
    m.off("mouseenter", unclusteredLayerId, handleMouseEnterPoint);
    m.off("mouseleave", unclusteredLayerId, handleMouseLeavePoint);
    m.getCanvas().style.cursor = "";
  });
});
</script>

<template></template>
