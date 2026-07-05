import { createRouter, createWebHistory } from "vue-router";
import BasicMap from "./pages/BasicMap.vue";
import BlankMap from "./pages/BlankMap.vue";
import Markers from "./pages/Markers.vue";
import Popups from "./pages/Popups.vue";
import Controls from "./pages/Controls.vue";
import Routes from "./pages/Routes.vue";
import Arcs from "./pages/Arcs.vue";
import GeoJson from "./pages/GeoJson.vue";
import Clusters from "./pages/Clusters.vue";
import ControlledViewport from "./pages/ControlledViewport.vue";
import StoreLocatorPage from "./pages/blocks/StoreLocatorPage.vue";
import DeliveryTrackerPage from "./pages/blocks/DeliveryTrackerPage.vue";
import UptimeMonitorPage from "./pages/blocks/UptimeMonitorPage.vue";

const routes = [
  { path: "/", component: BasicMap, meta: { label: "Basic Map" } },
  { path: "/blank", component: BlankMap, meta: { label: "Blank Map" } },
  { path: "/markers", component: Markers, meta: { label: "Markers" } },
  { path: "/popups", component: Popups, meta: { label: "Popups" } },
  { path: "/controls", component: Controls, meta: { label: "Controls" } },
  { path: "/routes", component: Routes, meta: { label: "Routes" } },
  { path: "/arcs", component: Arcs, meta: { label: "Arcs" } },
  { path: "/geojson", component: GeoJson, meta: { label: "GeoJSON" } },
  { path: "/clusters", component: Clusters, meta: { label: "Clusters" } },
  { path: "/controlled", component: ControlledViewport, meta: { label: "Controlled Viewport" } },
  { path: "/blocks/store-locator", component: StoreLocatorPage, meta: { label: "Store Locator" } },
  { path: "/blocks/delivery-tracker", component: DeliveryTrackerPage, meta: { label: "Delivery Tracker" } },
  { path: "/blocks/uptime-monitor", component: UptimeMonitorPage, meta: { label: "Uptime Monitor" } },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

export { routes };
