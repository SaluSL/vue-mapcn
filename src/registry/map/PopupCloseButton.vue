<script setup lang="ts">
import { X } from "@lucide/vue";

defineEmits<{ click: [] }>();
</script>

<template>
  <button
    type="button"
    aria-label="Close popup"
    class="focus-visible:ring-ring hover:bg-muted text-foreground absolute top-1 right-1 z-10 inline-flex size-5 cursor-pointer items-center justify-center rounded-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset"
    @click="$emit('click')"
  >
    <X class="size-3.5" />
  </button>
</template>
