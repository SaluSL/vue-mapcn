<script setup lang="ts">
import MapLibreGL from "maplibre-gl";
import type { PopupOptions } from "maplibre-gl";
import { markRaw, onBeforeUnmount, watch } from "vue";
import { cn } from "@/lib/utils";
import { useMarkerContext } from "./composables";

// Omit className, closeButton, and closeOnClick — all handled internally.
type MarkerTooltipPropsBase = Omit<
  PopupOptions,
  "className" | "closeButton" | "closeOnClick"
>;

const props = defineProps<MarkerTooltipPropsBase>();

defineOptions({ inheritAttrs: false });

const { marker, map } = useMarkerContext();

// Create the DOM container once — the tooltip's DOM content target.
const container = document.createElement("div");

// Create tooltip once. closeOnClick: true matches React reference (line 700).
const tooltip = markRaw(
  new MapLibreGL.Popup({
    offset: 16,
    ...(props.anchor !== undefined && { anchor: props.anchor }),
    ...(props.closeOnMove !== undefined && { closeOnMove: props.closeOnMove }),
    ...(props.focusAfterOpen !== undefined && { focusAfterOpen: props.focusAfterOpen }),
    ...(props.subpixelPositioning !== undefined && {
      subpixelPositioning: props.subpixelPositioning,
    }),
    ...(props.offset !== undefined && { offset: props.offset }),
    ...(props.maxWidth !== undefined && { maxWidth: props.maxWidth }),
    closeOnClick: true,
    closeButton: false,
  }).setMaxWidth("none"),
);

// Store event handlers so they can be removed on cleanup.
let handleMouseEnter: (() => void) | null = null;
let handleMouseLeave: (() => void) | null = null;

// Attach mouseenter/mouseleave listeners once map is ready (ref. lines 708–727).
watch(
  map,
  (mapInstance) => {
    if (!mapInstance) return;

    tooltip.setDOMContent(container);

    handleMouseEnter = () => {
      tooltip.setLngLat(marker.getLngLat()).addTo(mapInstance);
    };
    handleMouseLeave = () => tooltip.remove();

    const el = marker.getElement();
    el?.addEventListener("mouseenter", handleMouseEnter);
    el?.addEventListener("mouseleave", handleMouseLeave);
  },
  { immediate: true },
);

// Sync mutable options when props change (ref. lines 729–735).
// immediate: true mirrors React's useEffect which also runs on initial mount.
watch(
  () => [props.offset, props.maxWidth] as const,
  ([offset, maxWidth]) => {
    tooltip.setOffset(offset ?? 16);
    if (maxWidth) {
      tooltip.setMaxWidth(maxWidth);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  const el = marker.getElement();
  if (handleMouseEnter) el?.removeEventListener("mouseenter", handleMouseEnter);
  if (handleMouseLeave) el?.removeEventListener("mouseleave", handleMouseLeave);
  tooltip.remove();
});
</script>

<template>
  <!-- Teleport the styled content into the container div that maplibre uses -->
  <Teleport :to="container">
    <div
      :class="
        cn(
          'bg-foreground text-background pointer-events-none rounded-md px-2 py-1 text-xs text-balance shadow-md',
          'animate-in fade-in-0 zoom-in-95 duration-200 ease-out',
          ($attrs.class as string) ?? '',
        )
      "
    >
      <slot />
    </div>
  </Teleport>
</template>
