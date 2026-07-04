# vue-mapcn — Vue port of mapcn (design)

Date: 2026-07-04
Status: approved

## Goal

Port [mapcn](https://www.mapcn.dev/) ([AnmolSaini16/mapcn](https://github.com/AnmolSaini16/mapcn)) — a shadcn-style map component library built on MapLibre GL — from React to Vue 3, packaged as a **shadcn-vue custom registry** so components can be installed into any shadcn-vue project (including the user's caredoadmin app) with:

```sh
npx shadcn-vue@latest add https://raw.githubusercontent.com/<owner>/vue-mapcn/main/public/r/map.json
```

## Scope

**In scope**
- The core `map` registry item — everything exported by mapcn's `src/registry/map.tsx` (~2,200 lines):
  `Map`, `useMap`, `MapMarker`, `MarkerContent`, `MarkerPopup`, `MarkerTooltip`, `MarkerLabel`, `MapPopup`, `MapControls`, `MapRoute`, `MapArc`, `MapGeoJSON`, `MapClusterLayer`, and types `MapRef`, `MapViewport`, `MapArcDatum`, `MapArcEvent`, `MapGeoJSONEvent`.
- Three blocks as registry items: **store-locator**, **delivery-tracker**, **uptime-monitor**.
- A Vite demo app in the same repo that exercises every component and block (serves as manual verification and a visual reference).
- `registry.json` + built `public/r/*.json` output, committed so GitHub raw URLs serve them with zero infrastructure.

**Out of scope**
- The mapcn docs website, remaining blocks (analytics-map, choropleth, heatmap, logistics-network), llms.txt routes, analytics.
- npm packaging / publishing.
- Hosting beyond GitHub raw URLs.

## Chosen approach

**Idiomatic multi-file Vue port** (Approach A). One SFC per component in a `map/` folder plus small `.ts` modules for shared logic, installed together as a single registry item — the same pattern shadcn-vue uses for its multi-file `sidebar` component. Rejected: single-file `h()` render-function port (unreadable, defeats "you own the code"); wrapping `vue-maplibre-gl` (different API, extra dependency).

## Repository layout

```
vue-mapcn/                            # Vite + Vue 3 + TS + Tailwind v4 + shadcn-vue
├── registry.json                     # items: map, store-locator, delivery-tracker, uptime-monitor
├── public/r/*.json                   # `shadcn-vue build` output, committed
├── src/registry/
│   ├── map/
│   │   ├── Map.vue                   # provider, theme detection, viewport v-model, loader, style swap
│   │   ├── MapMarker.vue
│   │   ├── MarkerContent.vue
│   │   ├── MarkerPopup.vue
│   │   ├── MarkerTooltip.vue
│   │   ├── MarkerLabel.vue
│   │   ├── MapPopup.vue
│   │   ├── MapControls.vue           # zoom / compass / locate / fullscreen groups
│   │   ├── MapRoute.vue
│   │   ├── MapArc.vue
│   │   ├── MapGeoJSON.vue
│   │   ├── MapClusterLayer.vue
│   │   ├── composables.ts            # useMap(), marker injection key, useResolvedTheme()
│   │   ├── utils.ts                  # blankMapStyle, defaultStyles, mergeHoverPaint, buildArcCoordinates
│   │   └── index.ts                  # barrel export (components + types)
│   └── blocks/
│       ├── store-locator/            # page + data + StoreList + LocatorMap (deps: input, sidebar)
│       ├── delivery-tracker/         # page + data (deps: card, badge, button)
│       └── uptime-monitor/           # page + data + EdgeNodeMarker + StatusSidebar
└── src/                              # demo app: router page per doc example + per block
```

Registry install target for the core item: `@/components/ui/map/`.

## React → Vue translation rules

| React (mapcn) | Vue (vue-mapcn) |
|---|---|
| `createContext` / `useContext` | `provide` / `inject` with typed `InjectionKey`; `useMap()` throws outside `<Map>` |
| MapLibre instances in state | `shallowRef` + `markRaw` — MapLibre `Map`/`Marker`/`Popup` must never be wrapped by Vue's reactivity proxy |
| `createPortal(node, el)` | `<Teleport :to="el">` into `marker.getElement()` / popup container divs |
| `useEffect` prop-sync | `watch` with cleanup in `onBeforeUnmount` / watcher `onCleanup` |
| mount-only `useEffect` | `onMounted` + `onBeforeUnmount` |
| `forwardRef` + `useImperativeHandle` | `defineExpose({ map })`; consumers use a template ref → `mapRef.value.map` is the raw MapLibre instance |
| `viewport` + `onViewportChange` | `viewport` prop + `update:viewport` emit → usable as `v-model:viewport`; also emitted standalone for observation |
| callback props (`onClick`, `onHover`, `onDragEnd`, …) | component emits with identical payload types |
| `useId` | Vue 3.5 built-in `useId` |
| `lucide-react` | `lucide-vue-next` |
| `cn` from `@/lib/utils` | same (standard shadcn-vue util) |
| `children` gated on `mapInstance` | default slot rendered under `v-if="mapInstance"` |

Behavior to preserve exactly:
- Theme resolution: explicit `theme` prop > `document.documentElement` class (MutationObserver) > `prefers-color-scheme` media query; style swap via `setStyle(style, { diff: true })` with the 100 ms `styledata` settle timeout before layers re-add.
- `blank` prop → transparent tile-less style; explicit `styles` prop wins over `blank`.
- Layer components (`MapRoute`, `MapArc`, `MapGeoJSON`, `MapClusterLayer`) render nothing; they add/remove sources & layers keyed on `isLoaded`, with guarded `try/catch` teardown (style may be mid-reload).
- Hover feature-state pattern (`mergeHoverPaint` case expressions, `promoteId`), arc antimeridian unwrapping, cluster expansion-zoom default click behavior, invisible widened hit layer for arcs.
- Controlled-viewport loop guard (internal-update flag, skip while `isMoving()`, deep-equality check before `jumpTo`).

## Registry design

`registry.json` items:

| item | type | dependencies | registryDependencies |
|---|---|---|---|
| `map` | registry:ui (multi-file) | `maplibre-gl`, `lucide-vue-next` | — |
| `store-locator` | registry:block | `lucide-vue-next` | map (raw URL), `input`, `sidebar` |
| `delivery-tracker` | registry:block | `lucide-vue-next` | map (raw URL), `card`, `badge`, `button` |
| `uptime-monitor` | registry:block | `maplibre-gl` | map (raw URL) |

Built with `shadcn-vue build` (canary CLI) into `public/r/`; output committed. Block items reference the core via its absolute raw.githubusercontent URL so installs resolve transitively. Note: `maplibre-gl/dist/maplibre-gl.css` is imported by `Map.vue`, so consumers get map CSS automatically.

## Demo app

Vue Router pages mirroring mapcn's docs examples: basic map, blank map, custom style, controlled viewport, markers (+ draggable), popups (marker & standalone), tooltips/labels, controls, route, arcs (+ interactive), GeoJSON/choropleth hover, clusters, plus one page per ported block. Light/dark toggle in the header to verify theme-reactive style swapping.

## Error handling

Same posture as upstream: guarded teardown around layer/source removal; geolocation errors logged, spinner reset; popup close events unhooked before removal; no new error surfaces introduced.

## Verification

- `vue-tsc --noEmit` and `vite build` pass.
- Vitest unit tests for pure helpers: `buildArcCoordinates` (antimeridian cases, curvature 0), `mergeHoverPaint`.
- Manual pass through every demo page: marker drag emits, popups open/close, tooltips on hover, theme toggle swaps basemap without losing layers, `v-model:viewport` round-trips without feedback loops, cluster click zooms, arc hover highlights single arc.
- `shadcn-vue build` output validates; a scratch shadcn-vue project can `add` the raw-URL item successfully (final acceptance test once pushed to GitHub).
