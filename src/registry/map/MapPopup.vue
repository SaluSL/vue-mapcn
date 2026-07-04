<script setup lang="ts">
import MapLibreGL from "maplibre-gl";
import type { PopupOptions } from "maplibre-gl";
import { markRaw, onBeforeUnmount, watch } from "vue";
import { cn } from "@/lib/utils";
import { useMap } from "./composables";
import PopupCloseButton from "./PopupCloseButton.vue";

// Omit className and closeButton from PopupOptions (handled internally).
type MapPopupPropsBase = Omit<PopupOptions, "className" | "closeButton">;

const props = withDefaults(
  defineProps<
    MapPopupPropsBase & {
      /** Longitude coordinate for popup position */
      longitude: number;
      /** Latitude coordinate for popup position */
      latitude: number;
      /** Show a close button in the popup (default: false) */
      closeButton?: boolean;
    }
  >(),
  { closeButton: false },
);

defineOptions({ inheritAttrs: false });

const emit = defineEmits<{
  close: [];
}>();

const { map } = useMap();

// Create the DOM container once — the popup's DOM content target.
const container = document.createElement("div");

// Create popup once with initial position and options (ref. lines 1026–1037).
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
    .setLngLat([props.longitude, props.latitude]),
);

// Stable close handler — emits the Vue 'close' event (ref. lines 1042–1044).
const onCloseProp = () => emit("close");

// Add popup to map once map is ready; wire the close event (ref. lines 1039–1056).
watch(
  map,
  (mapInstance) => {
    if (!mapInstance) return;

    popup.on("close", onCloseProp);
    popup.setDOMContent(container);
    popup.addTo(mapInstance);
  },
  { immediate: true },
);

// Sync position and mutable options when props change (ref. lines 1059–1068).
// immediate: true mirrors React's useEffect which also runs on initial mount.
watch(
  () => [props.longitude, props.latitude, props.offset, props.maxWidth] as const,
  ([longitude, latitude, offset, maxWidth]) => {
    const current = popup.getLngLat();
    if (!current || current.lng !== longitude || current.lat !== latitude) {
      popup.setLngLat([longitude, latitude]);
    }
    popup.setOffset(offset ?? 16);
    if (maxWidth) {
      popup.setMaxWidth(maxWidth);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  popup.off("close", onCloseProp);
  if (popup.isOpen()) {
    popup.remove();
  }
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
