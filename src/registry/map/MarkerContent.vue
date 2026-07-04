<script setup lang="ts">
import { cn } from "@/lib/utils";
import { useMarkerContext } from "./composables";

defineOptions({ inheritAttrs: false });

const { marker } = useMarkerContext();
const target = marker.getElement();
</script>

<template>
  <Teleport :to="target">
    <div :class="cn('relative cursor-pointer', ($attrs.class as string) ?? '')">
      <slot>
        <!-- Default blue-dot icon (reference lines 592–595) -->
        <div class="relative h-4 w-4 rounded-full border-2 border-white bg-blue-500 shadow-lg" />
      </slot>
    </div>
  </Teleport>
</template>
