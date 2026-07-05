<script setup lang="ts">
import { computed } from "vue";
import { cn } from "@/lib/utils";
import { MapMarker, MarkerContent, MarkerTooltip } from "@/registry/map";
import { statusMeta, type EdgeNode } from "../data";

const props = defineProps<{
  node: EdgeNode;
  isHovered?: boolean;
  isSelected?: boolean;
}>();

const emit = defineEmits<{
  hover: [];
  unhover: [];
  select: [];
}>();

const meta = computed(() => statusMeta[props.node.status]);
const showPing = computed(() => props.node.status !== "down");
const isActive = computed(() => props.isHovered || props.isSelected);
</script>

<template>
  <MapMarker
    :longitude="node.lng"
    :latitude="node.lat"
    @mouseenter="emit('hover')"
    @mouseleave="emit('unhover')"
    @click="emit('select')"
  >
    <MarkerContent>
      <div
        :class="
          cn(
            'relative flex items-center justify-center transition-all duration-200 cursor-pointer',
            isActive ? 'size-6' : 'size-4',
          )
        "
      >
        <!-- Pulsing ring for live nodes -->
        <span
          v-if="showPing"
          :class="
            cn(
              'absolute inline-flex animate-ping rounded-full',
              isActive ? 'size-5 opacity-50' : 'size-3.5 opacity-60',
              meta.dot,
            )
          "
        />
        <!-- Solid status dot -->
        <span
          :class="
            cn(
              'relative inline-flex rounded-full transition-all duration-200',
              isActive ? 'size-3' : 'size-2',
              meta.dot,
            )
          "
        />
      </div>
    </MarkerContent>
    <MarkerTooltip
      :offset="10"
      class="bg-popover text-popover-foreground min-w-28 border p-2"
    >
      <div class="flex items-center gap-1.5">
        <span :class="cn('size-1.5 rounded-full', meta.dot)" />
        <span class="text-[11px] font-medium">{{ node.city }}</span>
        <span class="text-muted-foreground ml-auto font-mono text-[11px] uppercase">
          {{ node.id }}
        </span>
      </div>
      <div class="text-muted-foreground mt-1.5 flex items-center justify-between gap-3 text-[11px]">
        <span>{{ node.status === "down" ? "—" : `${node.latency} ms` }}</span>
        <span class="tabular-nums">{{ node.uptime.toFixed(2) }}%</span>
      </div>
    </MarkerTooltip>
  </MapMarker>
</template>
