import { createRouter, createWebHistory } from "vue-router";
import BasicMap from "./pages/BasicMap.vue";
import BlankMap from "./pages/BlankMap.vue";
import Markers from "./pages/Markers.vue";

const routes = [
  { path: "/", component: BasicMap, meta: { label: "Basic Map" } },
  { path: "/blank", component: BlankMap, meta: { label: "Blank Map" } },
  { path: "/markers", component: Markers, meta: { label: "Markers" } },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

export { routes };
