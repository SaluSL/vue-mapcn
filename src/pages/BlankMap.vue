<script setup lang="ts">
import { Map as MapCn } from "@/registry/map";
</script>

<template>
  <div class="h-full w-full">
    <MapCn blank :map-options="{ center: [0, 20], zoom: 2 }" />
  </div>
</template>
