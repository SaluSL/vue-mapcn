import { createRouter, createWebHistory } from "vue-router";
import BasicMap from "./pages/BasicMap.vue";
import BlankMap from "./pages/BlankMap.vue";

const routes = [
  { path: "/", component: BasicMap, meta: { label: "Basic Map" } },
  { path: "/blank", component: BlankMap, meta: { label: "Blank Map" } },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

export { routes };
