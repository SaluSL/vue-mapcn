<script setup lang="ts">
import UptimeMonitor from "@/registry/blocks/uptime-monitor/UptimeMonitor.vue";
</script>

<template>
  <!--
    transform-gpu creates a containing block so the shadcn Sidebar's
    `fixed` container positions relative to this page area instead of
    the viewport (the demo app has its own left nav).
  -->
  <div class="h-full transform-gpu">
    <UptimeMonitor />
  </div>
</template>
