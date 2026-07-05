<script setup lang="ts">
import { cn } from "@/lib/utils";

const props = withDefaults(
  defineProps<{
    label: string;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  click: [];
}>();
</script>

<template>
  <button
    type="button"
    :aria-label="props.label"
    :disabled="props.disabled"
    :class="
      cn(
        'flex size-8 items-center justify-center transition-all',
        'first:rounded-t-md last:rounded-b-md',
        'hover:bg-accent dark:hover:bg-accent/40',
        'focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset',
        'disabled:pointer-events-none disabled:opacity-50',
      )
    "
    @click="emit('click')"
  >
    <slot />
  </button>
</template>
