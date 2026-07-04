import { createRouter, createWebHistory } from "vue-router";
import BasicMap from "./pages/BasicMap.vue";
import BlankMap from "./pages/BlankMap.vue";
import Markers from "./pages/Markers.vue";
import Popups from "./pages/Popups.vue";
import Controls from "./pages/Controls.vue";

const routes = [
  { path: "/", component: BasicMap, meta: { label: "Basic Map" } },
  { path: "/blank", component: BlankMap, meta: { label: "Blank Map" } },
  { path: "/markers", component: Markers, meta: { label: "Markers" } },
  { path: "/popups", component: Popups, meta: { label: "Popups" } },
  { path: "/controls", component: Controls, meta: { label: "Controls" } },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

export { routes };
