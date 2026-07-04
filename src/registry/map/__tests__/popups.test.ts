import { describe, expect, it, vi, beforeEach } from "vitest";
import { defineComponent, h, provide, shallowRef } from "vue";
import { mount } from "@vue/test-utils";
import MarkerPopup from "../MarkerPopup.vue";
import MarkerTooltip from "../MarkerTooltip.vue";
import MapPopup from "../MapPopup.vue";
import { MAP_INJECTION_KEY, MARKER_INJECTION_KEY } from "../composables";

// ---------------------------------------------------------------------------
// Minimal MapLibreGL stub with Popup support.
// vi.hoisted so instances exist before vi.mock factory runs.
// ---------------------------------------------------------------------------

const { mockPopup, mockMarker, mockMarkerElement } = vi.hoisted(() => {
  const mockMarkerElement = document.createElement("div");

  const mockPopup = {
    setMaxWidth: vi.fn().mockReturnThis(),
    setDOMContent: vi.fn().mockReturnThis(),
    setLngLat: vi.fn().mockReturnThis(),
    setOffset: vi.fn().mockReturnThis(),
    addTo: vi.fn().mockReturnThis(),
    remove: vi.fn(),
    isOpen: vi.fn(() => true),
    on: vi.fn(),
    off: vi.fn(),
    getLngLat: vi.fn(() => ({ lng: -73.98, lat: 40.76 })),
  };

  const mockMarker = {
    setLngLat: vi.fn().mockReturnThis(),
    addTo: vi.fn().mockReturnThis(),
    remove: vi.fn(),
    getElement: vi.fn(() => mockMarkerElement),
    getLngLat: vi.fn(() => ({ lng: -73.98, lat: 40.76 })),
    setPopup: vi.fn().mockReturnThis(),
    on: vi.fn(),
    off: vi.fn(),
  };

  return { mockPopup, mockMarker, mockMarkerElement };
});

vi.mock("maplibre-gl", () => {
  function PopupCtor() {
    return mockPopup;
  }
  function MarkerCtor() {
    return mockMarker;
  }
  return { default: { Popup: PopupCtor, Marker: MarkerCtor } };
});

// ---------------------------------------------------------------------------
// Helper: wrap component in a parent that provides map context.
// ---------------------------------------------------------------------------

function makeMapWrapper(map = shallowRef<any>(null)) {
  return defineComponent({
    setup(_, { slots }) {
      provide(MAP_INJECTION_KEY, {
        map,
        isLoaded: { value: false } as any,
        resolvedTheme: { value: "light" } as any,
      });
      return () => slots.default?.();
    },
  });
}

// Helper: wrap component in a parent that provides both map + marker context.
function makeMarkerWrapper(map = shallowRef<any>(null)) {
  return defineComponent({
    setup(_, { slots }) {
      provide(MAP_INJECTION_KEY, {
        map,
        isLoaded: { value: false } as any,
        resolvedTheme: { value: "light" } as any,
      });
      provide(MARKER_INJECTION_KEY, { marker: mockMarker as any, map });
      return () => slots.default?.();
    },
  });
}

// ---------------------------------------------------------------------------
// MarkerPopup tests
// ---------------------------------------------------------------------------

describe("MarkerPopup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (mockPopup.setMaxWidth as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.setDOMContent as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.setLngLat as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.setOffset as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.addTo as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.isOpen as ReturnType<typeof vi.fn>).mockReturnValue(true);
    (mockPopup.getLngLat as ReturnType<typeof vi.fn>).mockReturnValue({ lng: -73.98, lat: 40.76 });
    (mockMarker.setPopup as ReturnType<typeof vi.fn>).mockReturnValue(mockMarker);
    (mockMarker.getElement as ReturnType<typeof vi.fn>).mockReturnValue(mockMarkerElement);
    (mockMarker.getLngLat as ReturnType<typeof vi.fn>).mockReturnValue({ lng: -73.98, lat: 40.76 });
  });

  it("calls marker.setPopup when map becomes available", async () => {
    const map = shallowRef<any>(null);
    const Wrapper = makeMarkerWrapper(map);

    mount(Wrapper, {
      slots: { default: () => h(MarkerPopup, {}, { default: () => "content" }) },
    });

    expect(mockMarker.setPopup).not.toHaveBeenCalled();

    map.value = { __isMap: true };
    await new Promise((r) => setTimeout(r, 0));

    expect(mockMarker.setPopup).toHaveBeenCalledWith(mockPopup);
  });

  it("calls marker.setPopup(null) on unmount", () => {
    const map = shallowRef<any>({ __isMap: true });
    const Wrapper = makeMarkerWrapper(map);

    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MarkerPopup, {}, { default: () => "content" }) },
    });

    wrapper.unmount();
    expect(mockMarker.setPopup).toHaveBeenLastCalledWith(null);
  });

  it("calls setMaxWidth('none') during popup construction", () => {
    const Wrapper = makeMarkerWrapper();
    mount(Wrapper, {
      slots: { default: () => h(MarkerPopup, {}, { default: () => "hi" }) },
    });
    expect(mockPopup.setMaxWidth).toHaveBeenCalledWith("none");
  });

  it("calls setOffset when offset prop changes", async () => {
    const Wrapper = makeMarkerWrapper();
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MarkerPopup, { offset: 10 }, { default: () => "hi" }),
      },
    });

    // Trigger a re-render with a new offset by updating props
    await wrapper.setProps({});
    // The watch fires immediately on the initial value
    expect(mockPopup.setOffset).toHaveBeenCalledWith(10);
  });

  it("calls setMaxWidth when maxWidth prop is set", async () => {
    const Wrapper = makeMarkerWrapper();
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MarkerPopup, { maxWidth: "300px" }, { default: () => "hi" }),
      },
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(mockPopup.setMaxWidth).toHaveBeenCalledWith("300px");
  });
});

// ---------------------------------------------------------------------------
// MarkerTooltip tests
// ---------------------------------------------------------------------------

describe("MarkerTooltip", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (mockPopup.setMaxWidth as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.setDOMContent as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.setLngLat as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.addTo as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockMarker.getElement as ReturnType<typeof vi.fn>).mockReturnValue(mockMarkerElement);
    (mockMarker.getLngLat as ReturnType<typeof vi.fn>).mockReturnValue({ lng: -73.98, lat: 40.76 });
  });

  it("adds mouseenter/mouseleave listeners when map is available", async () => {
    const addEventSpy = vi.spyOn(mockMarkerElement, "addEventListener");
    const map = shallowRef<any>({ __isMap: true });
    const Wrapper = makeMarkerWrapper(map);

    mount(Wrapper, {
      slots: {
        default: () => h(MarkerTooltip, {}, { default: () => "tooltip" }),
      },
    });

    await new Promise((r) => setTimeout(r, 0));
    expect(addEventSpy).toHaveBeenCalledWith("mouseenter", expect.any(Function));
    expect(addEventSpy).toHaveBeenCalledWith("mouseleave", expect.any(Function));

    addEventSpy.mockRestore();
  });

  it("calls tooltip.remove and removes listeners on unmount", async () => {
    const removeEventSpy = vi.spyOn(mockMarkerElement, "removeEventListener");
    const map = shallowRef<any>({ __isMap: true });
    const Wrapper = makeMarkerWrapper(map);

    const wrapper = mount(Wrapper, {
      slots: {
        default: () => h(MarkerTooltip, {}, { default: () => "tooltip" }),
      },
    });

    wrapper.unmount();
    expect(mockPopup.remove).toHaveBeenCalled();
    expect(removeEventSpy).toHaveBeenCalledWith("mouseenter", expect.any(Function));
    expect(removeEventSpy).toHaveBeenCalledWith("mouseleave", expect.any(Function));

    removeEventSpy.mockRestore();
  });
});

// ---------------------------------------------------------------------------
// MapPopup tests
// ---------------------------------------------------------------------------

describe("MapPopup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (mockPopup.setMaxWidth as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.setDOMContent as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.setLngLat as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.setOffset as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.addTo as ReturnType<typeof vi.fn>).mockReturnValue(mockPopup);
    (mockPopup.isOpen as ReturnType<typeof vi.fn>).mockReturnValue(true);
    (mockPopup.getLngLat as ReturnType<typeof vi.fn>).mockReturnValue({ lng: -73.98, lat: 40.76 });
  });

  it("calls popup.addTo when map becomes available", async () => {
    const map = shallowRef<any>(null);
    const Wrapper = makeMapWrapper(map);

    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapPopup, { longitude: -73.98, latitude: 40.76 }, { default: () => "popup" }),
      },
    });

    expect(mockPopup.addTo).not.toHaveBeenCalled();

    map.value = { __isMap: true };
    await new Promise((r) => setTimeout(r, 0));

    expect(mockPopup.addTo).toHaveBeenCalledWith(map.value);
  });

  it("emits 'close' when the maplibre popup close event fires", async () => {
    const map = shallowRef<any>({ __isMap: true });
    const Wrapper = makeMapWrapper(map);

    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapPopup, { longitude: -73.98, latitude: 40.76 }, { default: () => "popup" }),
      },
    });

    await new Promise((r) => setTimeout(r, 0));

    // Find the 'close' handler registered with popup.on
    const onCalls = (mockPopup.on as ReturnType<typeof vi.fn>).mock.calls;
    const closeHandler = onCalls.find((c: unknown[]) => c[0] === "close")?.[1] as
      | (() => void)
      | undefined;

    expect(closeHandler).toBeDefined();

    // Simulate maplibre firing the close event
    closeHandler?.();

    const popupVm = wrapper.findComponent(MapPopup);
    expect(popupVm.emitted("close")).toBeTruthy();
    expect(popupVm.emitted("close")!.length).toBe(1);
  });

  it("removes close listener and calls popup.remove on unmount when open", async () => {
    const map = shallowRef<any>({ __isMap: true });
    const Wrapper = makeMapWrapper(map);

    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapPopup, { longitude: -73.98, latitude: 40.76 }, { default: () => "popup" }),
      },
    });

    await new Promise((r) => setTimeout(r, 0));
    wrapper.unmount();

    expect(mockPopup.off).toHaveBeenCalledWith("close", expect.any(Function));
    expect(mockPopup.remove).toHaveBeenCalled();
  });

  it("calls setOffset and setMaxWidth when props change", async () => {
    const Wrapper = makeMapWrapper();
    mount(Wrapper, {
      slots: {
        default: () =>
          h(
            MapPopup,
            { longitude: -73.98, latitude: 40.76, offset: 20, maxWidth: "400px" },
            { default: () => "popup" },
          ),
      },
    });

    await new Promise((r) => setTimeout(r, 0));
    expect(mockPopup.setOffset).toHaveBeenCalledWith(20);
    expect(mockPopup.setMaxWidth).toHaveBeenCalledWith("400px");
  });

  it("calls setLngLat when longitude/latitude props change", async () => {
    // Return a different lngLat so the comparison triggers the update
    (mockPopup.getLngLat as ReturnType<typeof vi.fn>).mockReturnValue({
      lng: -73.98,
      lat: 40.76,
    });

    const Wrapper = makeMapWrapper();

    // Mount with a different coordinate than what getLngLat returns
    mount(Wrapper, {
      slots: {
        default: () =>
          h(
            MapPopup,
            { longitude: -74.0, latitude: 40.0 },
            { default: () => "popup" },
          ),
      },
    });

    await new Promise((r) => setTimeout(r, 0));
    expect(mockPopup.setLngLat).toHaveBeenCalledWith([-74.0, 40.0]);
  });
});
