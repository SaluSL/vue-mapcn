import MapLibreGL from "maplibre-gl";
import {
  type ComputedRef,
  type InjectionKey,
  type ShallowRef,
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  ref,
} from "vue";
import { type Theme, getDocumentTheme, getSystemTheme } from "./utils";

// ---------------------------------------------------------------------------
// Map context
// ---------------------------------------------------------------------------

export type MapContextValue = {
  map: ShallowRef<MapLibreGL.Map | null>;
  isLoaded: ComputedRef<boolean>; // map "load" fired AND style settled
  resolvedTheme: ComputedRef<Theme>;
};

export const MAP_INJECTION_KEY: InjectionKey<MapContextValue> =
  Symbol("MapContext");

export function useMap(): MapContextValue {
  const ctx = inject(MAP_INJECTION_KEY);
  if (!ctx) throw new Error("useMap must be used within a Map component");
  return ctx;
}

// ---------------------------------------------------------------------------
// Marker context
// ---------------------------------------------------------------------------

export type MarkerContextValue = {
  marker: MapLibreGL.Marker;
  map: ShallowRef<MapLibreGL.Map | null>;
};

export const MARKER_INJECTION_KEY: InjectionKey<MarkerContextValue> =
  Symbol("MarkerContext");

export function useMarkerContext(): MarkerContextValue {
  const ctx = inject(MARKER_INJECTION_KEY);
  if (!ctx) throw new Error("Marker components must be used within MapMarker");
  return ctx;
}

// ---------------------------------------------------------------------------
// useResolvedTheme
// Ports React reference/map.tsx lines 87-124 with the deliberate divergence:
//   - Observers are ALWAYS installed (cheap); no early return when prop given.
//   - Theme prop takes precedence via computed(() => themeProp() ?? detected.value).
// ---------------------------------------------------------------------------

export function useResolvedTheme(
  themeProp: () => Theme | undefined,
): ComputedRef<Theme> {
  const detected = ref<Theme>(getDocumentTheme() ?? getSystemTheme());

  let observer: MutationObserver | null = null;
  let mediaQuery: MediaQueryList | null = null;
  let handleSystemChange: ((e: MediaQueryListEvent) => void) | null = null;

  onMounted(() => {
    // Watch document class changes (e.g. next-themes toggling .dark / .light).
    observer = new MutationObserver(() => {
      const docTheme = getDocumentTheme();
      if (docTheme) {
        detected.value = docTheme;
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    // Watch system preference changes; only apply when no document class set.
    mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    handleSystemChange = (e: MediaQueryListEvent) => {
      if (!getDocumentTheme()) {
        detected.value = e.matches ? "dark" : "light";
      }
    };
    mediaQuery.addEventListener("change", handleSystemChange);
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    if (mediaQuery && handleSystemChange) {
      mediaQuery.removeEventListener("change", handleSystemChange);
    }
  });

  return computed(() => themeProp() ?? detected.value);
}
