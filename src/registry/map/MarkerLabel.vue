<script setup lang="ts">
import { cn } from "@/lib/utils";
import { computed } from "vue";

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    position?: "top" | "bottom";
    class?: string;
  }>(),
  { position: "top" },
);

// Position class map (reference lines 765–768)
const positionClasses = {
  top: "bottom-full mb-1",
  bottom: "top-full mt-1",
} as const;

const classes = computed(() =>
  cn(
    "absolute left-1/2 -translate-x-1/2 whitespace-nowrap",
    "text-foreground text-[10px] font-medium",
    positionClasses[props.position],
    props.class,
  ),
);
</script>

<template>
  <div :class="classes">
    <slot />
  </div>
</template>
