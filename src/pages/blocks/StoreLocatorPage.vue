<script setup lang="ts">
import StoreLocator from "@/registry/blocks/store-locator/StoreLocator.vue";
</script>

<template>
  <!--
    transform-gpu creates a containing block so the shadcn Sidebar's
    `fixed` container positions relative to this page area instead of
    the viewport (the demo app has its own left nav).
  -->
  <div class="h-full transform-gpu">
    <StoreLocator />
  </div>
</template>
