<script setup lang="ts">
import { computed, ref } from "vue";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import StoreList from "./components/StoreList.vue";
import LocatorMap from "./components/LocatorMap.vue";
import { MAP_CENTER, stores } from "./data";

const query = ref("");
const selectedId = ref<string | null>(stores[0].id);

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return stores;
  return stores.filter(
    (store) =>
      store.name.toLowerCase().includes(q) ||
      store.address.toLowerCase().includes(q) ||
      store.neighborhood.toLowerCase().includes(q),
  );
});
</script>

<template>
  <SidebarProvider :style="{ '--sidebar-width': '20rem' }">
    <StoreList
      :stores="filtered"
      :query="query"
      :selected-id="selectedId"
      @update:query="query = $event"
      @select="selectedId = $event"
    />

    <SidebarInset>
      <LocatorMap
        :stores="filtered"
        :selected-id="selectedId"
        :center="MAP_CENTER"
        @select="selectedId = $event"
        @clear-selection="selectedId = null"
      />
    </SidebarInset>
  </SidebarProvider>
</template>
