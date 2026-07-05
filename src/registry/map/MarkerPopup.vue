<script setup lang="ts">
import MapLibreGL from "maplibre-gl";
import type { PopupOptions } from "maplibre-gl";
import { markRaw, onBeforeUnmount, watch } from "vue";
import { cn } from "@/lib/utils";
import { useMarkerContext } from "./composables";
import PopupCloseButton from "./PopupCloseButton.vue";

// Omit className and closeButton from PopupOptions (handled internally).
type MarkerPopupPropsBase = Omit<PopupOptions, "className" | "closeButton">;

const props = withDefaults(
  defineProps<
    MarkerPopupPropsBase & {
      /** Show a close button in the popup (default: false) */
      closeButton?: boolean;
    }
  >(),
  { closeButton: false },
);

defineOptions({ inheritAttrs: false });

const { marker, map } = useMarkerContext();

// Create the DOM container once — the popup's DOM content target.
const container = document.createElement("div");

// Create popup once with initial options. closeButton is always false;
// we render our own via PopupCloseButton. Ref. lines 630–641.
const popup = markRaw(
  new MapLibreGL.Popup({
    offset: 16,
    ...(props.anchor !== undefined && { anchor: props.anchor }),
    ...(props.closeOnClick !== undefined && { closeOnClick: props.closeOnClick }),
    ...(props.closeOnMove !== undefined && { closeOnMove: props.closeOnMove }),
    ...(props.focusAfterOpen !== undefined && { focusAfterOpen: props.focusAfterOpen }),
    ...(props.subpixelPositioning !== undefined && {
      subpixelPositioning: props.subpixelPositioning,
    }),
    ...(props.offset !== undefined && { offset: props.offset }),
    ...(props.maxWidth !== undefined && { maxWidth: props.maxWidth }),
    closeButton: false,
  })
    .setMaxWidth("none")
    .setDOMContent(container),
);

// Attach popup to marker once map is ready (ref. lines 643–653).
watch(
  map,
  (mapInstance) => {
    if (!mapInstance) return;
    popup.setDOMContent(container);
    marker.setPopup(popup);
  },
  { immediate: true },
);

// Sync mutable options when props change (ref. lines 656–661).
// immediate: true mirrors React's useEffect which also runs on initial mount.
watch(
  () => [props.offset, props.maxWidth] as const,
  ([offset, maxWidth]) => {
    popup.setOffset(offset ?? 16);
    if (maxWidth) {
      popup.setMaxWidth(maxWidth);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  marker.setPopup(null);
});

const handleClose = () => popup.remove();
</script>

<template>
  <!-- Teleport the styled content into the container div that maplibre uses -->
  <Teleport :to="container">
    <div
      :class="
        cn(
          'bg-popover text-popover-foreground relative max-w-62 rounded-md border p-3 shadow-md',
          'animate-in fade-in-0 zoom-in-95 duration-200 ease-out',
          ($attrs.class as string) ?? '',
        )
      "
    >
      <PopupCloseButton v-if="closeButton" @click="handleClose" />
      <slot />
    </div>
  </Teleport>
</template>
