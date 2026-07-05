<script setup lang="ts">
import { Map as MapCn } from "@/registry/map";
</script>

<template>
  <div class="h-full w-full">
    <MapCn :map-options="{ center: [-74.006, 40.7128], zoom: 11 }" />
  </div>
</template>
