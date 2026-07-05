# vue-mapcn

Vue 3 port of [mapcn](https://github.com/AnmolSaini16/mapcn) by [AnmolSaini16](https://github.com/AnmolSaini16) — delivered as a **shadcn-vue custom registry**.

mapcn provides shadcn-style MapLibre map components; this port adapts them to Vue 3 with composables, Vue emits, and `@lucide/vue`. Licensed MIT, derived from the upstream MIT source.

---

## Installation

> **Note:** These raw URLs work after you push the repo to GitHub as `SaluSL/vue-mapcn` on `main`. For local testing use the path form (see Acceptance Smoke Test below).

### Core map primitives

```sh
npx shadcn-vue@latest add https://raw.githubusercontent.com/SaluSL/vue-mapcn/main/public/r/map.json
```

### Blocks (each installs the core automatically via `registryDependencies`)

```sh
# Store Locator — sidebar search + map
npx shadcn-vue@latest add https://raw.githubusercontent.com/SaluSL/vue-mapcn/main/public/r/store-locator.json

# Delivery Tracker — animated route + status cards
npx shadcn-vue@latest add https://raw.githubusercontent.com/SaluSL/vue-mapcn/main/public/r/delivery-tracker.json

# Uptime Monitor — GeoJSON heatmap overlay
npx shadcn-vue@latest add https://raw.githubusercontent.com/SaluSL/vue-mapcn/main/public/r/uptime-monitor.json
```

---

## Quick Start

```vue
<script setup lang="ts">
import { ref } from "vue";
import { Map, MapMarker, MarkerPopup } from "@/components/ui/map";
import type { MapViewport } from "@/components/ui/map";

const viewport = ref<MapViewport>({ center: [-74.006, 40.7128], zoom: 12 });
</script>

<template>
  <Map v-model:viewport="viewport" style="height: 500px; width: 100%;">
    <MapMarker :lng-lat="[-74.006, 40.7128]">
      <MarkerPopup>
        <p class="font-medium">New York City</p>
      </MarkerPopup>
    </MapMarker>
  </Map>
</template>
```

---

## Component List

| Component | Description |
|-----------|-------------|
| `Map` | Root map container; wraps MapLibre GL, provides injection context |
| `MapMarker` | Custom marker positioned at a lng/lat |
| `MarkerContent` | Slot-based content rendered inside a marker |
| `MarkerLabel` | Text label anchored to a marker |
| `MarkerPopup` | Popup panel attached to a `MapMarker` |
| `MarkerTooltip` | Hover tooltip attached to a `MapMarker` |
| `MapPopup` | Standalone popup at an arbitrary lng/lat |
| `MapControls` | Compass, zoom, and locate control group |
| `MapRoute` | Draws an OSRM/GeoJSON polyline route on the map |
| `MapArc` | Animated great-circle arc between two points |
| `MapGeoJSON` | Renders a GeoJSON source with fill/line/circle layers |
| `MapClusterLayer` | Clustered point layer with zoom-on-click |
| `useMap` | Composable — returns the MapLibre map instance and viewport ref |

---

## API Divergences from React mapcn

| React mapcn | Vue mapcn |
|-------------|-----------|
| `viewport` prop + `onViewportChange` callback | `v-model:viewport` (or `:viewport` + `@update:viewport` emit) |
| `onMoveEnd`, `onLoad`, `onMarkerClick` callback props | `@move-end`, `@load`, `@marker-click` Vue emits |
| `<Map {...MapOptions}>` prop spread | `:map-options="{ ... }"` prop |
| `lucide-react` icon imports | `@lucide/vue` icon imports |
| `onClusterClick` suppresses default zoom | `zoomOnClusterClick` boolean prop (default `true`) |
| `alignment` prop supports `"horizon"` | `alignment` prop omits `"horizon"` (not supported by MapLibre marker API in this form) |

---

## Demo App

```sh
git clone https://github.com/SaluSL/vue-mapcn.git
cd vue-mapcn
npm install
npm run dev
```

Demos: `/` (Map primitives), `/store-locator`, `/delivery-tracker`, `/uptime-monitor`, `/viewport` (controlled viewport), `/theme` (dark/light toggle).

---

## Rebuild the Registry

After editing source files, regenerate `public/r/*.json`:

```sh
npm run build:registry
```

Commit `public/r/` to make the raw-URL installs reflect your changes.

---

## Publishing to GitHub

1. Create a public GitHub repo named `vue-mapcn` under the `SaluSL` account.
2. Push this branch: `git push -u origin main`
3. The raw-URL installs in the **Installation** section above become active immediately.

---

## License

MIT. This project is a Vue 3 port derived from [mapcn](https://github.com/AnmolSaini16/mapcn) (MIT) by AnmolSaini16. The original React source and this Vue port are both distributed under MIT.
