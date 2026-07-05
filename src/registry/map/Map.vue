<script setup lang="ts">
import MapLibreGL from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { computed, markRaw, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from "vue";
import { cn } from "@/lib/utils";
import { MAP_INJECTION_KEY, useResolvedTheme } from "./composables";
import { blankMapStyle, defaultStyles, getViewport } from "./utils";
import type { MapStyleOption, MapViewport, Theme } from "./utils";
import DefaultLoader from "./DefaultLoader.vue";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{
  theme?: Theme;
  styles?: { light?: MapStyleOption; dark?: MapStyleOption };
  blank?: boolean;
  projection?: MapLibreGL.ProjectionSpecification;
  viewport?: Partial<MapViewport>;
  loading?: boolean;
  mapOptions?: Omit<MapLibreGL.MapOptions, "container" | "style">;
}>(), { blank: false, loading: false });

const emit = defineEmits<{ "update:viewport": [viewport: MapViewport] }>();

const containerEl = ref<HTMLDivElement | null>(null);
const map = shallowRef<MapLibreGL.Map | null>(null);
const isMapLoaded = ref(false);
const isStyleLoaded = ref(false);
const resolvedTheme = useResolvedTheme(() => props.theme);

let currentStyle: MapStyleOption | null = null;
let styleTimeout: ReturnType<typeof setTimeout> | null = null;
let internalUpdate = false;

const mapStyles = computed(() => {
  if (props.styles) return { dark: props.styles.dark ?? defaultStyles.dark, light: props.styles.light ?? defaultStyles.light };
  if (props.blank) return { dark: blankMapStyle, light: blankMapStyle };
  return defaultStyles;
});

const clearStyleTimeout = () => { if (styleTimeout) { clearTimeout(styleTimeout); styleTimeout = null; } };

onMounted(() => {
  if (!containerEl.value) return;
  const initialStyle = resolvedTheme.value === "dark" ? mapStyles.value.dark : mapStyles.value.light;
  currentStyle = initialStyle;

  const instance = markRaw(new MapLibreGL.Map({
    container: containerEl.value,
    style: initialStyle,
    renderWorldCopies: false,
    attributionControl: { compact: true },
    ...props.mapOptions,
    ...props.viewport,
  }));

  instance.on("load", () => { isMapLoaded.value = true; });
  instance.on("styledata", () => {
    clearStyleTimeout();
    // Delay so the style is fully processed before layer operations (see reference lines 292-303)
    styleTimeout = setTimeout(() => {
      isStyleLoaded.value = true;
      if (props.projection) instance.setProjection(props.projection);
    }, 100);
  });
  instance.on("move", () => {
    if (internalUpdate) return;
    emit("update:viewport", getViewport(instance));
  });
  map.value = instance;
});

onBeforeUnmount(() => { clearStyleTimeout(); map.value?.remove(); map.value = null; });

// Controlled viewport sync (reference lines 331-356)
watch(() => props.viewport, (viewport) => {
  const instance = map.value;
  if (!instance || !viewport || instance.isMoving()) return;
  const current = getViewport(instance);
  const next: MapViewport = {
    center: viewport.center ?? current.center,
    zoom: viewport.zoom ?? current.zoom,
    bearing: viewport.bearing ?? current.bearing,
    pitch: viewport.pitch ?? current.pitch,
  };
  if (next.center[0] === current.center[0] && next.center[1] === current.center[1] &&
      next.zoom === current.zoom && next.bearing === current.bearing && next.pitch === current.pitch) return;
  internalUpdate = true;
  instance.jumpTo(next);
  internalUpdate = false;
}, { deep: true });

// Theme / styles swap (reference lines 359-372)
watch([resolvedTheme, mapStyles], ([theme, styles]) => {
  const instance = map.value;
  if (!instance) return;
  const newStyle = theme === "dark" ? styles.dark : styles.light;
  if (currentStyle === newStyle) return;
  clearStyleTimeout();
  currentStyle = newStyle;
  isStyleLoaded.value = false;
  instance.setStyle(newStyle, { diff: true });
});

// Projection sync after mount (reference lines 375-378)
watch(() => props.projection, (projection) => {
  if (map.value && isStyleLoaded.value && projection) map.value.setProjection(projection);
});

provide(MAP_INJECTION_KEY, {
  map,
  isLoaded: computed(() => isMapLoaded.value && isStyleLoaded.value),
  resolvedTheme: computed(() => resolvedTheme.value),
});

defineExpose({ map });
</script>

<template>
  <div ref="containerEl" :class="cn('relative h-full w-full', $attrs.class as string)">
    <DefaultLoader v-if="!isMapLoaded || props.loading" />
    <slot v-if="map" />
  </div>
</template>
