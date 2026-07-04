# vue-mapcn Port Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port mapcn (React/MapLibre shadcn map components) to Vue 3 as a shadcn-vue custom registry with a demo app, per `docs/superpowers/specs/2026-07-04-vue-mapcn-port-design.md`.

**Architecture:** A Vite + Vue 3 + TS + Tailwind v4 + shadcn-vue project. `src/registry/map/` holds the ported core (one SFC per component + shared `.ts` modules), `src/registry/blocks/` holds three ported blocks, `src/` is a router-based demo app exercising everything. `registry.json` + built `public/r/*.json` make it installable via `npx shadcn-vue add <github raw url>`.

**Tech Stack:** Vue ≥3.5 (needs built-in `useId`), Vite, TypeScript strict, Tailwind CSS v4, shadcn-vue, maplibre-gl ^5, lucide-vue-next, vue-router 4, vitest + jsdom.

## Global Constraints

- The reference source is vendored at `reference/map.tsx` (mapcn `src/registry/map.tsx`, 2193 lines). Line references in tasks point THERE. Behavior must match it unless a task states a deliberate divergence.
- MapLibre instances (`Map`, `Marker`, `Popup`) must NEVER be wrapped by Vue reactivity: always `markRaw()` them and hold maps in `shallowRef`.
- Registry install target for the core item: `@/components/ui/map/`. In this repo the source lives at `src/registry/map/` and the demo imports from `@/registry/map`.
- All Tailwind classes are copied verbatim from the reference (they use shadcn theme tokens: `bg-popover`, `text-foreground`, etc.).
- Deliberate API divergences from React (apply consistently, document in README):
  - `viewport`/`onViewportChange` → `viewport` prop + `update:viewport` emit (usable as `v-model:viewport`).
  - Callback props → Vue emits (`onClick` → `@click`, `onHover` → `@hover`, etc.).
  - React's `...props` spread into `MapOptions` → explicit `map-options` prop (`Omit<MapOptions, "container" | "style">`).
  - `className` → `class` (Vue fallthrough attr merged via `cn` where the reference does).
  - `lucide-react` → `lucide-vue-next`.
- Commit after every task. Conventional commit messages, each ending with the Claude co-author trailer.

---

### Task 1: Scaffold project

**Files:**
- Create: entire Vite project in repo root (`package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/main.ts`, `src/App.vue`, `src/assets/main.css`, `components.json`, `src/lib/utils.ts`)
- Create: `reference/map.tsx` (vendored), `.gitignore`

**Interfaces:**
- Produces: working `npm run dev`, `npm run build`, `npm run test`, `npm run typecheck`; `@` alias → `src/`; `cn()` at `src/lib/utils.ts`; shadcn-vue initialized (new-york style, neutral base) so `npx shadcn-vue@latest add <component>` works in later tasks.

- [ ] **Step 1: Scaffold Vite app in-place** (repo root already has `docs/` and `.git`; scaffold in a temp dir and move files in)

```bash
cd /Users/szymon/dev/personal/caredoadmin/vue-mapcn
npm create vite@latest .scaffold -- --template vue-ts
rsync -a .scaffold/ ./ && rm -rf .scaffold
npm install
npm install maplibre-gl lucide-vue-next vue-router@4
npm install -D vitest jsdom @vue/test-utils vue-tsc tailwindcss @tailwindcss/vite
```

- [ ] **Step 2: Configure Tailwind v4 + alias + vitest**

`vite.config.ts`:
```ts
import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "jsdom" },
});
```
(add `/// <reference types="vitest/config" />` at top; if the `test` key errors, use `defineConfig` from `vitest/config`.)

`src/assets/main.css`: `@import "tailwindcss";` (shadcn-vue init extends this). Ensure `main.ts` imports it. Add `"paths": { "@/*": ["./src/*"] }` + `"strict": true` to `tsconfig.app.json`. Add scripts to `package.json`: `"typecheck": "vue-tsc --noEmit"`, `"test": "vitest run"`.

- [ ] **Step 3: Initialize shadcn-vue**

```bash
npx shadcn-vue@latest init
```
Answers: style new-york (or default), base color neutral, CSS variables yes. Verify it created `components.json` and `src/lib/utils.ts` with `cn()` and injected theme tokens into the CSS. Add the dark variant custom property block if init didn't (`.dark` class strategy).

- [ ] **Step 4: Vendor the reference source**

```bash
mkdir -p reference
curl -s -o reference/map.tsx https://raw.githubusercontent.com/AnmolSaini16/mapcn/main/src/registry/map.tsx
wc -l reference/map.tsx   # expect 2193
```

- [ ] **Step 5: Verify toolchain**

Run: `npm run build && npm run typecheck` — both pass. `npm run dev` serves the Vite starter page.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "chore: scaffold vite + vue + tailwind + shadcn-vue project"
```

---

### Task 2: Core `utils.ts` (TDD)

**Files:**
- Create: `src/registry/map/utils.ts`
- Test: `src/registry/map/__tests__/utils.test.ts`

**Interfaces:**
- Produces (exact exports later tasks import):
  - `type Theme = "light" | "dark"`
  - `type MapViewport = { center: [number, number]; zoom: number; bearing: number; pitch: number }`
  - `type MapStyleOption = string | MapLibreGL.StyleSpecification`
  - `const defaultStyles: { dark: string; light: string }` (Carto URLs, reference lines 24–27)
  - `const blankMapStyle: MapLibreGL.StyleSpecification` (lines 35–45)
  - `function getViewport(map: MapLibreGL.Map): MapViewport` (lines 209–217)
  - `function mergeHoverPaint<T extends Record<string, unknown>>(paint: T, hoverPaint: T | undefined): T` (lines 47–67)
  - `function buildArcCoordinates(from: [number, number], to: [number, number], curvature: number, samples: number): [number, number][]` (lines 1612–1651)
  - `const GEOJSON_DEFAULT_COLORS: Record<Theme, { fill: string; line: string }>` (lines 1302–1305)
  - `const DEFAULT_ARC_CURVATURE = 0.2`, `DEFAULT_ARC_SAMPLES = 64`, `ARC_HIT_MIN_WIDTH = 12`, `ARC_HIT_PADDING = 6`, `DEFAULT_ARC_PAINT`, `DEFAULT_ARC_LAYOUT` (lines 1596–1610)
  - `function getDocumentTheme(): Theme | null` (lines 72–77), `function getSystemTheme(): Theme` (lines 80–85)

- [ ] **Step 1: Write failing tests**

```ts
// src/registry/map/__tests__/utils.test.ts
import { describe, expect, it } from "vitest";
import { buildArcCoordinates, mergeHoverPaint } from "../utils";

describe("mergeHoverPaint", () => {
  it("returns paint unchanged when hoverPaint is undefined", () => {
    const paint = { "line-color": "#f00" };
    expect(mergeHoverPaint(paint, undefined)).toEqual(paint);
  });

  it("wraps overlapping keys in a feature-state case expression", () => {
    const merged = mergeHoverPaint(
      { "line-color": "#f00" },
      { "line-color": "#0f0" },
    );
    expect(merged["line-color"]).toEqual([
      "case",
      ["boolean", ["feature-state", "hover"], false],
      "#0f0",
      "#f00",
    ]);
  });

  it("passes hover-only keys through directly and skips undefined", () => {
    const merged = mergeHoverPaint(
      { "line-color": "#f00" } as Record<string, unknown>,
      { "line-width": 4, "line-opacity": undefined } as Record<string, unknown>,
    );
    expect(merged["line-width"]).toBe(4);
    expect("line-opacity" in merged).toBe(false);
  });
});

describe("buildArcCoordinates", () => {
  const tokyo: [number, number] = [139.7, 35.7];
  const sf: [number, number] = [-122.4, 37.8];

  it("returns a straight 2-point segment when curvature is 0", () => {
    const pts = buildArcCoordinates([0, 0], [10, 10], 0, 64);
    expect(pts).toEqual([[0, 0], [10, 10]]);
  });

  it("returns samples+1 points for curved arcs, endpoints exact", () => {
    const pts = buildArcCoordinates([0, 0], [10, 0], 0.2, 64);
    expect(pts).toHaveLength(65);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[64]).toEqual([10, 0]);
  });

  it("unwraps destination longitude across the antimeridian", () => {
    const pts = buildArcCoordinates(tokyo, sf, 0.2, 16);
    // -122.4 unwraps to 237.6; every lng stays in the short-way corridor
    expect(pts[pts.length - 1][0]).toBeCloseTo(237.6);
    for (const [lng] of pts) {
      expect(lng).toBeGreaterThan(100);
      expect(lng).toBeLessThan(280);
    }
  });
});
```

- [ ] **Step 2: Run to verify failure** — `npm run test` → FAIL (module `../utils` not found).

- [ ] **Step 3: Implement `src/registry/map/utils.ts`** — copy the logic verbatim from the reference lines listed above (they are pure TS, no React). Include all exports from the Interfaces block. Keep the reference's comments.

- [ ] **Step 4: Run tests** — `npm run test` → PASS. `npm run typecheck` → clean.

- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat: port map utils (arc geometry, hover paint, styles)"`

---

### Task 3: `composables.ts` (contexts + theme detection)

**Files:**
- Create: `src/registry/map/composables.ts`
- Test: `src/registry/map/__tests__/composables.test.ts`

**Interfaces:**
- Consumes: `Theme`, `getDocumentTheme`, `getSystemTheme` from `./utils`.
- Produces:
  ```ts
  type MapContextValue = {
    map: ShallowRef<MapLibreGL.Map | null>;
    isLoaded: ComputedRef<boolean>;       // map "load" fired AND style settled
    resolvedTheme: ComputedRef<Theme>;
  };
  const MAP_INJECTION_KEY: InjectionKey<MapContextValue>;
  function useMap(): MapContextValue;      // throws "useMap must be used within a Map component"

  type MarkerContextValue = { marker: MapLibreGL.Marker; map: ShallowRef<MapLibreGL.Map | null> };
  const MARKER_INJECTION_KEY: InjectionKey<MarkerContextValue>;
  function useMarkerContext(): MarkerContextValue; // throws "Marker components must be used within MapMarker"

  function useResolvedTheme(themeProp: () => Theme | undefined): ComputedRef<Theme>;
  ```

- [ ] **Step 1: Write failing tests** — mount tiny test components with `@vue/test-utils`:

```ts
import { describe, expect, it } from "vitest";
import { defineComponent, h, provide, shallowRef, computed } from "vue";
import { mount } from "@vue/test-utils";
import { MAP_INJECTION_KEY, useMap, useMarkerContext } from "../composables";

describe("useMap", () => {
  it("throws outside a Map provider", () => {
    const Child = defineComponent({ setup: () => { useMap(); return () => h("div"); } });
    expect(() => mount(Child)).toThrow("useMap must be used within a Map component");
  });

  it("returns the provided context", () => {
    const ctx = { map: shallowRef(null), isLoaded: computed(() => false), resolvedTheme: computed(() => "light" as const) };
    const Child = defineComponent({ setup: () => { expect(useMap()).toBe(ctx); return () => h("div"); } });
    const Parent = defineComponent({
      setup: (_, { slots }) => { provide(MAP_INJECTION_KEY, ctx); return () => slots.default?.(); },
    });
    mount(Parent, { slots: { default: () => h(Child) } });
  });
});

describe("useMarkerContext", () => {
  it("throws outside MapMarker", () => {
    const Child = defineComponent({ setup: () => { useMarkerContext(); return () => h("div"); } });
    expect(() => mount(Child)).toThrow("Marker components must be used within MapMarker");
  });
});
```

- [ ] **Step 2: Run to verify failure**, then implement. `useResolvedTheme` ports reference lines 87–124: `ref` seeded from `getDocumentTheme() ?? getSystemTheme()`; `onMounted` installs the MutationObserver on `documentElement` (attributeFilter `["class"]`) and the `prefers-color-scheme` media listener (media change only applies when no document class); `onBeforeUnmount` disconnects both. Divergence: observers are always installed (cheap), precedence handled by the returned `computed(() => themeProp() ?? detected.value)`.

- [ ] **Step 3: Tests pass, typecheck clean.**

- [ ] **Step 4: Commit** — `git commit -m "feat: add map/marker injection contexts and theme detection"`

---

### Task 4: `Map.vue` + demo shell

**Files:**
- Create: `src/registry/map/Map.vue`, `src/registry/map/DefaultLoader.vue`
- Create: `src/router.ts`, rewrite `src/App.vue` (nav sidebar + theme toggle + `<RouterView>`), `src/pages/BasicMap.vue`, `src/pages/BlankMap.vue`
- Modify: `src/main.ts` (install router)

**Interfaces:**
- Consumes: Task 2 utils, Task 3 composables.
- Produces: `Map.vue` with:
  - props: `{ theme?: Theme; styles?: { light?: MapStyleOption; dark?: MapStyleOption }; blank?: boolean; projection?: MapLibreGL.ProjectionSpecification; viewport?: Partial<MapViewport>; loading?: boolean; mapOptions?: Omit<MapLibreGL.MapOptions, "container" | "style"> }`
  - emits: `{ "update:viewport": [viewport: MapViewport] }`
  - `defineExpose({ map })` where `map: ShallowRef<MapLibreGL.Map | null>`
  - default slot rendered only when the map instance exists; provides `MAP_INJECTION_KEY`.

- [ ] **Step 1: Implement `DefaultLoader.vue`** — port lines 197–207 (three pulsing dots, classes verbatim).

- [ ] **Step 2: Implement `Map.vue`** (ports lines 219–401):

```vue
<script setup lang="ts">
import MapLibreGL from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { computed, markRaw, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from "vue";
import { cn } from "@/lib/utils";
import { MAP_INJECTION_KEY, useResolvedTheme } from "./composables";
import { blankMapStyle, defaultStyles, getViewport } from "./utils";
import type { MapStyleOption, MapViewport, Theme } from "./utils";
import DefaultLoader from "./DefaultLoader.vue";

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
```

Also set `defineOptions({ inheritAttrs: false })` since `class` is merged manually.

- [ ] **Step 3: Demo shell** — `src/router.ts` with `createWebHistory` routes (start: `/` → BasicMap, `/blank` → BlankMap; later tasks append routes). `App.vue`: left nav listing routes, a dark-mode toggle button that toggles the `dark` class on `document.documentElement`, `<RouterView>` filling remaining space (`h-screen` flex). `BasicMap.vue`:

```vue
<script setup lang="ts">
import { Map } from "@/registry/map";  // via index.ts added in this task with just Map export; extended later
</script>
<template>
  <div class="h-full w-full"><Map :map-options="{ center: [-74.006, 40.7128], zoom: 11 }" /></div>
</template>
```
Create `src/registry/map/index.ts` now exporting `Map` (as `Map`), `useMap`, and all types; later tasks append exports. Note: name-clash with global `Map` — export as `Map` but demo imports may alias `Map as MapView` if templates complain; prefer `<Map>` usage which works since the SFC import shadows the global.

- [ ] **Step 4: Visual verify** — `npm run dev`, check: basic map renders Carto tiles; toggling dark class swaps the basemap style; blank page shows empty themed background; loader dots appear briefly. `npm run typecheck` clean.

- [ ] **Step 5: Commit** — `git commit -m "feat: port Map component with theme swap and controlled viewport; add demo shell"`

---

### Task 5: Marker family — `MapMarker.vue`, `MarkerContent.vue`, `MarkerLabel.vue`

**Files:**
- Create: `src/registry/map/MapMarker.vue`, `src/registry/map/MarkerContent.vue`, `src/registry/map/MarkerLabel.vue`
- Create: `src/pages/Markers.vue` (+ route `/markers`)
- Modify: `src/registry/map/index.ts` (append exports)

**Interfaces:**
- Consumes: `useMap`, `MARKER_INJECTION_KEY` (Task 3).
- Produces:
  - `MapMarker` props `{ longitude: number; latitude: number; draggable?: boolean } & Omit<MarkerOptions, "element" | "draggable">` (declare the used MarkerOptions explicitly: `offset`, `rotation`, `rotationAlignment`, `pitchAlignment`, `anchor`, `color`, `scale`); emits `{ click: [e: MouseEvent]; mouseenter: [e: MouseEvent]; mouseleave: [e: MouseEvent]; dragstart: [lngLat: { lng: number; lat: number }]; drag: [lngLat: {...}]; dragend: [lngLat: {...}] }`; default slot; provides `MARKER_INJECTION_KEY`.
  - `MarkerContent` — default slot, `class` attr; teleports into `marker.getElement()`; renders blue-dot default icon when slot empty (reference lines 592–596).
  - `MarkerLabel` props `{ position?: "top" | "bottom" }`, default slot (lines 751–782, pure template).

- [ ] **Step 1: Implement `MapMarker.vue`** (ports lines 439–572). Key structure: create `markRaw(new MapLibreGL.Marker({ ...options, element: document.createElement("div"), draggable }))` in setup; attach DOM listeners (click/mouseenter/mouseleave → emits) and marker drag events (dragstart/drag/dragend → emit `marker.getLngLat()` as plain `{lng, lat}`); `watch(() => [map ref], ...)` with `{ immediate: true }` to `addTo(map)` once map exists; `onBeforeUnmount(() => marker.remove())`; a `watch` on `[longitude, latitude, draggable, offset, rotation, rotationAlignment, pitchAlignment]` replicating the diff-and-set logic of lines 528–565. Template: `<template><slot /></template>` wrapped in nothing — provide happens in setup.

- [ ] **Step 2: Implement `MarkerContent.vue`** — 

```vue
<script setup lang="ts">
import { cn } from "@/lib/utils";
import { useMarkerContext } from "./composables";
const { marker } = useMarkerContext();
const target = marker.getElement();
</script>
<template>
  <Teleport :to="target">
    <div :class="cn('relative cursor-pointer', $attrs.class as string)">
      <slot>
        <div class="relative h-4 w-4 rounded-full border-2 border-white bg-blue-500 shadow-lg" />
      </slot>
    </div>
  </Teleport>
</template>
```

- [ ] **Step 3: Implement `MarkerLabel.vue`** (verbatim class port of lines 760–782).

- [ ] **Step 4: Demo page `/markers`** — a few static markers with custom content + labels, one draggable marker whose page shows live lng/lat from `@dragend`, click handler logging. Port the flavor of mapcn docs `markers-example` + `draggable-marker-example` (raw URLs: `https://raw.githubusercontent.com/AnmolSaini16/mapcn/main/src/app/(main)/docs/_components/examples/markers-example.tsx`, `.../draggable-marker-example.tsx`).

- [ ] **Step 5: Visual verify** (markers render, drag emits, default dot shows when no content given), typecheck, commit — `git commit -m "feat: port MapMarker, MarkerContent, MarkerLabel"`

---

### Task 6: Popups — `MarkerPopup.vue`, `MarkerTooltip.vue`, `MapPopup.vue`

**Files:**
- Create: `src/registry/map/MarkerPopup.vue`, `src/registry/map/MarkerTooltip.vue`, `src/registry/map/MapPopup.vue`, `src/registry/map/PopupCloseButton.vue`
- Create: `src/pages/Popups.vue` (+ route `/popups`)
- Modify: `src/registry/map/index.ts`

**Interfaces:**
- Consumes: `useMap`, `useMarkerContext`.
- Produces:
  - `PopupCloseButton` — emits `click`; X icon from `lucide-vue-next`, classes verbatim from lines 598–609.
  - `MarkerPopup` props `{ closeButton?: boolean; offset?: PopupOptions["offset"]; maxWidth?: string } & Omit<PopupOptions, "className" | "closeButton">` — attaches via `marker.setPopup(popup)` (lines 620–678).
  - `MarkerTooltip` — same minus closeButton/closeOnClick; opens on marker mouseenter, closes on mouseleave (lines 687–749).
  - `MapPopup` props `{ longitude: number; latitude: number; closeButton?: boolean } & Omit<PopupOptions, "className" | "closeButton">`; emits `{ close: [] }`; standalone popup added to map (lines 1011–1087).

- [ ] **Step 1: Implement all four.** Shared pattern per popup component: in setup create `const container = document.createElement("div")` and `const popup = markRaw(new MapLibreGL.Popup({ offset: 16, ...options, closeButton: false }).setMaxWidth("none"))`; `popup.setDOMContent(container)`; Teleport the styled div into `container`. Watches sync `offset`/`maxWidth` (and lng/lat for `MapPopup`, with the null-safe `getLngLat()` comparison of lines 1059–1068). Cleanup in `onBeforeUnmount` mirrors each reference cleanup (`marker.setPopup(null)`, `tooltip.remove()`, `popup.remove()` if open, close-listener unhook). Popup body classes verbatim, e.g. MarkerPopup/MapPopup: `bg-popover text-popover-foreground relative max-w-62 rounded-md border p-3 shadow-md` + `animate-in fade-in-0 zoom-in-95 duration-200 ease-out`; tooltip: `bg-foreground text-background pointer-events-none rounded-md px-2 py-1 text-xs text-balance shadow-md`.

- [ ] **Step 2: Demo page `/popups`** — marker with click popup (with close button), marker with hover tooltip, a controlled standalone `MapPopup` toggled by clicking the map (`map.on("click")` via `useMap` in a small inline component or template ref).

- [ ] **Step 3: Visual verify** (popup opens/closes/animates, tooltip follows hover, standalone popup close emits), typecheck, commit — `git commit -m "feat: port MarkerPopup, MarkerTooltip, MapPopup"`

---

### Task 7: `MapControls.vue`

**Files:**
- Create: `src/registry/map/MapControls.vue`, `src/registry/map/ControlButton.vue`, `src/registry/map/ControlGroup.vue`, `src/registry/map/CompassButton.vue`
- Create: `src/pages/Controls.vue` (+ route `/controls`)
- Modify: `src/registry/map/index.ts`

**Interfaces:**
- Produces: `MapControls` props `{ position?: "top-left" | "top-right" | "bottom-left" | "bottom-right"; showZoom?: boolean; showCompass?: boolean; showLocate?: boolean; showFullscreen?: boolean }` (defaults: bottom-right, zoom true, rest false); emits `{ locate: [coords: { longitude: number; latitude: number }] }`.

- [ ] **Step 1: Port lines 784–994.** Mechanical template port: `ControlGroup`/`ControlButton` (props `label`, `disabled`; emits `click`; classes verbatim), zoom/locate/fullscreen handlers identical (`zoomTo ±1`, geolocation with spinner state (`Loader2`/`Locate` icons), `requestFullscreen` toggle), `CompassButton` with the 3D-rotating SVG updated on map `rotate`/`pitch` events (bind listeners in `onMounted`-style watch on `map`, clean up on unmount).

- [ ] **Step 2: Demo page `/controls`** with all four groups enabled, `@locate` logging coords.

- [ ] **Step 3: Visual verify (zoom buttons work, compass rotates after right-drag rotate, fullscreen toggles), typecheck, commit** — `git commit -m "feat: port MapControls with zoom, compass, locate, fullscreen"`

---

### Task 8: `MapRoute.vue` + `MapArc.vue`

**Files:**
- Create: `src/registry/map/MapRoute.vue`, `src/registry/map/MapArc.vue`
- Create: `src/pages/Routes.vue` (+ `/routes`), `src/pages/Arcs.vue` (+ `/arcs`)
- Modify: `src/registry/map/index.ts` (components + `MapArcDatum`, `MapArcEvent` types)

**Interfaces:**
- Produces:
  - `MapRoute` props `{ id?: string; coordinates: [number, number][]; color?: string; width?: number; opacity?: number; dashArray?: [number, number]; interactive?: boolean }` (defaults `#4285F4`, 3, 0.8, true); emits `{ click: []; mouseenter: []; mouseleave: [] }` (lines 1089–1226).
  - `MapArc` props `{ data: T[]; id?: string; curvature?: number; samples?: number; paint?: MapArcLinePaint; layout?: MapArcLineLayout; hoverPaint?: MapArcLinePaint; interactive?: boolean; beforeId?: string }`; emits `{ click: [e: MapArcEvent<T>]; hover: [e: MapArcEvent<T> | null] }`; generic via `<script setup lang="ts" generic="T extends MapArcDatum = MapArcDatum">` (lines 1525–1865). Types `MapArcDatum`/`MapArcEvent` move to `utils.ts`.

**Layer lifecycle pattern (used by Tasks 8–10 — this is the load-bearing translation):** React re-runs the add-layers effect when `isLoaded` flips (style swap sets it false→true), which re-adds layers after every theme change. Vue equivalent, used verbatim in all four layer components:

```ts
const { map, isLoaded } = useMap();
const teardown = () => {
  const m = map.value; if (!m) return;
  try {
    if (m.getLayer(layerId)) m.removeLayer(layerId);
    if (m.getSource(sourceId)) m.removeSource(sourceId);
  } catch { /* style may be mid-reload */ }
};
watch(isLoaded, (loaded) => {
  if (loaded && map.value) addSourceAndLayers(map.value);
  // no manual removal on false: setStyle already dropped old layers
}, { immediate: true });
onBeforeUnmount(teardown);
```
Data/paint sync watches guard on `isLoaded.value && map.value` and check `getSource`/`getLayer` before touching, exactly like the reference.

- [ ] **Step 1: Implement `MapRoute.vue`** per lines 1112–1226 (source+line layer, `useId` fallback id, setData on coordinates change, setPaintProperty sync, cursor/interaction handlers behind `interactive`).

- [ ] **Step 2: Implement `MapArc.vue`** per lines 1653–1865: computed `geoJSON` FeatureCollection from `data`/`curvature`/`samples` via `buildArcCoordinates`; `promoteId: "id"`; invisible hit layer (width `max(line-width + 6, 12)`) + visible layer with `mergeHoverPaint`; hover feature-state set/clear; click/hover emits carrying the matched datum.

- [ ] **Step 3: Demo pages** — `/routes`: dashed + solid routes with click/hover logging; `/arcs`: blank globe-ish world with several arcs, `hoverPaint` highlight, hover card showing the hovered arc id (mirrors docs `interactive-arc-example`).

- [ ] **Step 4: Visual verify (theme toggle keeps routes/arcs alive — this proves the lifecycle pattern), typecheck, commit** — `git commit -m "feat: port MapRoute and MapArc layers"`

---

### Task 9: `MapGeoJSON.vue`

**Files:**
- Create: `src/registry/map/MapGeoJSON.vue`
- Create: `src/pages/GeoJson.vue` (+ `/geojson`)
- Modify: `src/registry/map/index.ts` (+ `MapGeoJSONEvent` type)

**Interfaces:**
- Produces: `MapGeoJSON` generic `P extends GeoJSON.GeoJsonProperties`; props `{ data: FeatureCollection | Feature | Geometry | string; id?: string; promoteId?: string; fillPaint?: MapFillPaint | false; linePaint?: MapLinePaint | false; fillHoverPaint?: MapFillPaint; interactive?: boolean; beforeId?: string }`; emits `{ click: [e: MapGeoJSONEvent<P>]; hover: [e: MapGeoJSONEvent<P> | null] }` (lines 1228–1523).

- [ ] **Step 1: Implement** using the Task 8 lifecycle pattern. Computed merged paints: fill = `mergeHoverPaint({ "fill-color": GEOJSON_DEFAULT_COLORS[resolvedTheme].fill, ...fillPaint }, fillHoverPaint)`; line = `{ "line-color": defaults.line, "line-width": 0.5, ...linePaint }` — note `resolvedTheme` comes from `useMap()` so fills re-theme on toggle. Layer add/remove respects `fillPaint === false` / `linePaint === false`. Hover uses feature-state via `promoteId`; emits typed events.

- [ ] **Step 2: Demo page `/geojson`** — choropleth-style world map on `blank` Map, data from `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson` (pass the URL string as `data`, `promoteId: "NAME"`), `fillHoverPaint` highlight + hover card with country name, click logs.

- [ ] **Step 3: Visual verify, typecheck, commit** — `git commit -m "feat: port MapGeoJSON with hover feature-state"`

---

### Task 10: `MapClusterLayer.vue`

**Files:**
- Create: `src/registry/map/MapClusterLayer.vue`
- Create: `src/pages/Clusters.vue` (+ `/clusters`)
- Modify: `src/registry/map/index.ts` (final barrel: all 12 components + `useMap` + all public types)

**Interfaces:**
- Produces: props `{ data: string | FeatureCollection<Point, P>; clusterMaxZoom?: number; clusterRadius?: number; clusterColors?: [string, string, string]; clusterThresholds?: [number, number]; pointColor?: string }` (defaults per lines 1895–1900); emits `{ pointClick: [feature: Feature<Point, P>, coordinates: [number, number]]; clusterClick: [clusterId: number, coordinates: [number, number], pointCount: number] }`. Default cluster-click behavior (expansion zoom `easeTo`) applies only when no `clusterClick` listener is attached — detect via `props.onClusterClick`-style check: in Vue use a `clusterClick?: never` … **divergence decision:** add prop `zoomOnClusterClick?: boolean` (default `true`); when true do the expansion zoom, and always emit `clusterClick`. Simpler than sniffing listeners.

- [ ] **Step 1: Implement** per lines 1902–2175 with the Task 8 lifecycle pattern: clustered source + three layers (cluster circles with step expressions, count symbols with `"text-font": ["Open Sans"]`, unclustered points), paint sync on prop change, click handlers (`getClusterExpansionZoom` await, world-copy lng normalization for points), cursor handlers.

- [ ] **Step 2: Demo page `/clusters`** using mapcn's example data URL (`https://maplibre.org/maplibre-gl-js/docs/assets/earthquakes.geojson`), `@point-click` opening a `MapPopup` at the point.

- [ ] **Step 3: Visual verify (cluster click zoom-expands, counts render, popup on point click), typecheck, `npm run build` passes, commit** — `git commit -m "feat: port MapClusterLayer; complete core barrel exports"`

---

### Task 11: Controlled viewport demo + full core verification

**Files:**
- Create: `src/pages/ControlledViewport.vue` (+ `/controlled`)
- Modify: none expected (fix anything the pass shakes out)

- [ ] **Step 1: Demo page** — `v-model:viewport` bound to local `ref<MapViewport>`, inputs/readout showing center/zoom live, buttons ("Fly to Tokyo/NYC" mutating the ref), proving both directions sync without feedback loops (guard: no jitter while dragging).

- [ ] **Step 2: Full manual pass** across all demo routes in light AND dark; `npm run test && npm run typecheck && npm run build` all green.

- [ ] **Step 3: Commit** — `git commit -m "feat: add controlled viewport demo; core verification pass"`

---

### Task 12: Block — store-locator

**Files:**
- Create: `src/registry/blocks/store-locator/{StoreLocator.vue,data.ts,components/StoreList.vue,components/LocatorMap.vue}`
- Create: `src/pages/blocks/StoreLocatorPage.vue` (+ route `/blocks/store-locator`)

**Interfaces:**
- Consumes: core barrel `@/registry/map`; shadcn-vue `input` + `sidebar` components.
- Produces: self-contained `StoreLocator.vue` (the block root; original `page.tsx`).

- [ ] **Step 1: Install shadcn-vue deps** — `npx shadcn-vue@latest add input sidebar`.
- [ ] **Step 2: Fetch originals** from raw URLs (`https://raw.githubusercontent.com/AnmolSaini16/mapcn/main/src/registry/blocks/store-locator/` + `page.tsx`, `data.ts`, `components/store-list.tsx`, `components/locator-map.tsx`) into scratchpad; copy `data.ts` verbatim (pure TS); port the three TSX files applying the Global Constraints translation table (state → `ref`, filtered list → `computed`, `flyTo` on select via template ref to `Map`).
- [ ] **Step 3: Demo route, visual verify (search filters, selecting store flies + opens popup), typecheck, commit** — `git commit -m "feat: port store-locator block"`

---

### Task 13: Block — delivery-tracker

**Files:**
- Create: `src/registry/blocks/delivery-tracker/{DeliveryTracker.vue,data.ts}`
- Create: `src/pages/blocks/DeliveryTrackerPage.vue` (+ route `/blocks/delivery-tracker`)

- [ ] **Step 1: Install deps** — `npx shadcn-vue@latest add card badge button`.
- [ ] **Step 2: Fetch + port** `page.tsx`/`data.ts` from `.../blocks/delivery-tracker/`. The animation loop (interval advancing the courier along route coordinates) becomes `setInterval` in `onMounted` cleared in `onBeforeUnmount`; progress state → `ref`.
- [ ] **Step 3: Visual verify (courier moves along route, status card updates, restart works), typecheck, commit** — `git commit -m "feat: port delivery-tracker block"`

---

### Task 14: Block — uptime-monitor

**Files:**
- Create: `src/registry/blocks/uptime-monitor/{UptimeMonitor.vue,data.ts,components/EdgeNodeMarker.vue,components/StatusSidebar.vue}`
- Create: `src/pages/blocks/UptimeMonitorPage.vue` (+ route `/blocks/uptime-monitor`)

- [ ] **Step 1: Fetch + port** the four files from `.../blocks/uptime-monitor/` (no extra shadcn deps; uses core + maplibre only). Pulsing status markers → `MarkerContent` with animated Tailwind classes, sidebar node list syncs hover/selection with map markers.
- [ ] **Step 2: Visual verify, typecheck, commit** — `git commit -m "feat: port uptime-monitor block"`

---

### Task 15: Registry build + README + acceptance

**Files:**
- Create: `registry.json`, `public/r/*.json` (built), `README.md`
- Possibly create: `scripts/build-registry.mjs` (fallback builder)

**Interfaces:**
- Consumes: everything.
- Produces: installable registry items `map`, `store-locator`, `delivery-tracker`, `uptime-monitor`.

- [ ] **Step 1: Write `registry.json`** — `$schema: "https://shadcn-vue.com/schema/registry.json"`, name `vue-mapcn`, items per the spec table. Core item: `type: "registry:ui"`, files = all `src/registry/map/*` with `"target": "components/ui/map/<file>"`, dependencies `["maplibre-gl", "lucide-vue-next"]`. Blocks: `type: "registry:block"`, registryDependencies mixing shadcn names (`"input"`, `"sidebar"`, `"card"`, `"badge"`, `"button"`) and the absolute raw URL of `map.json` (`https://raw.githubusercontent.com/<OWNER>/vue-mapcn/main/public/r/map.json` — ask user for the GitHub owner/repo name at this step).

- [ ] **Step 2: Build** — `npx shadcn-vue@canary build` → `public/r/*.json`. If the canary build command fails, write `scripts/build-registry.mjs`: read `registry.json`, for each item read each file's content, emit `{ $schema: "https://shadcn-vue.com/schema/registry-item.json", name, type, dependencies, registryDependencies, files: [{ path, type, target, content }] }` to `public/r/<name>.json` plus an index `registry.json` copy — mirror the shape of mapcn's `public/r/map.json` (already fetched, kept in scratchpad) exactly.

- [ ] **Step 3: Smoke-test install locally** — `mkdir /tmp-scratch-app && npm create vite … && shadcn-vue init && npx shadcn-vue@latest add ./public/r/map.json` (local path form) → files land in `components/ui/map/`, `npm run build` passes in the scratch app. (Raw-URL install can only be tested after the user pushes to GitHub — note it in README.)

- [ ] **Step 4: README** — what it is (Vue port of mapcn, credit + MIT license reference to upstream), install commands with raw URLs, component list + props/emits tables (condensed), API divergences from React mapcn (the Global Constraints list), demo instructions (`npm run dev`), registry rebuild instructions.

- [ ] **Step 5: Final gate** — `npm run test && npm run typecheck && npm run build` green; commit — `git commit -m "feat: add shadcn-vue registry build and README"`. Tell the user: create the GitHub repo, push, then run the raw-URL install from caredoadmin.

---

## Self-Review Notes

- Spec coverage: all 12 core components (Tasks 4–10), useMap (Task 3), types barrel (Task 10), 3 blocks (12–14), registry + raw-URL hosting (15), demo pages incl. controlled viewport & theme toggle (4, 11), vitest for pure helpers (2), vue-tsc/build gates (every task).
- Known divergences are centralized in Global Constraints; Task 10 adds one more (`zoomOnClusterClick`) — recorded in README step.
- Line references verified against the vendored 2193-line file fetched this session.
