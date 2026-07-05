import { describe, expect, it, vi, beforeEach } from "vitest";
import { defineComponent, h, provide, shallowRef, inject } from "vue";
import { mount } from "@vue/test-utils";
import MapMarker from "../MapMarker.vue";
import { MAP_INJECTION_KEY, MARKER_INJECTION_KEY } from "../composables";

// ---------------------------------------------------------------------------
// Minimal MapLibreGL stub — we only need Marker behaviour, no WebGL.
// vi.hoisted so the instances exist before the hoisted vi.mock factory runs.
// ---------------------------------------------------------------------------

const { mockMarker, mockElement } = vi.hoisted(() => {
  const mockElement = document.createElement("div");

  const mockMarker = {
    setLngLat: vi.fn().mockReturnThis(),
    addTo: vi.fn().mockReturnThis(),
    remove: vi.fn(),
    getElement: vi.fn(() => mockElement),
    getLngLat: vi.fn(() => ({ lng: -73.98, lat: 40.76 })),
    isDraggable: vi.fn(() => false),
    setDraggable: vi.fn(),
    getOffset: vi.fn(() => ({ x: 0, y: 0 })),
    setOffset: vi.fn(),
    getRotation: vi.fn(() => 0),
    setRotation: vi.fn(),
    getRotationAlignment: vi.fn(() => "auto"),
    setRotationAlignment: vi.fn(),
    getPitchAlignment: vi.fn(() => "auto"),
    setPitchAlignment: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
  };

  return { mockMarker, mockElement };
});

vi.mock("maplibre-gl", () => {
  // Regular function so `new MapLibreGL.Marker()` works as a constructor.
  function MarkerCtor() {
    return mockMarker;
  }
  return { default: { Marker: MarkerCtor } };
});

// ---------------------------------------------------------------------------
// Helper: wrap MapMarker in a parent that provides the map context.
// ---------------------------------------------------------------------------

function makeWrapper(map = shallowRef<any>(null)) {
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

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("MapMarker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Restore return values cleared by clearAllMocks
    (mockMarker.setLngLat as ReturnType<typeof vi.fn>).mockReturnValue(mockMarker);
    (mockMarker.addTo as ReturnType<typeof vi.fn>).mockReturnValue(mockMarker);
    (mockMarker.getElement as ReturnType<typeof vi.fn>).mockReturnValue(mockElement);
    (mockMarker.getLngLat as ReturnType<typeof vi.fn>).mockReturnValue({ lng: -73.98, lat: 40.76 });
    (mockMarker.isDraggable as ReturnType<typeof vi.fn>).mockReturnValue(false);
    (mockMarker.getOffset as ReturnType<typeof vi.fn>).mockReturnValue({ x: 0, y: 0 });
    (mockMarker.getRotation as ReturnType<typeof vi.fn>).mockReturnValue(0);
    (mockMarker.getRotationAlignment as ReturnType<typeof vi.fn>).mockReturnValue("auto");
    (mockMarker.getPitchAlignment as ReturnType<typeof vi.fn>).mockReturnValue("auto");
  });

  it("throws when used outside a Map context", () => {
    expect(() =>
      mount(MapMarker, { props: { longitude: 0, latitude: 0 } }),
    ).toThrow("useMap must be used within a Map component");
  });

  it("calls setLngLat with the given coordinates on setup", () => {
    const Wrapper = makeWrapper();
    mount(Wrapper, {
      slots: { default: () => h(MapMarker, { longitude: -73.98, latitude: 40.76 }) },
    });
    expect(mockMarker.setLngLat).toHaveBeenCalledWith([-73.98, 40.76]);
  });

  it("calls marker.addTo when the map shallowRef becomes non-null", async () => {
    const map = shallowRef<any>(null);
    const Wrapper = makeWrapper(map);
    mount(Wrapper, {
      slots: { default: () => h(MapMarker, { longitude: 0, latitude: 0 }) },
    });
    expect(mockMarker.addTo).not.toHaveBeenCalled();

    map.value = { __isMap: true };
    await new Promise((r) => setTimeout(r, 0));
    expect(mockMarker.addTo).toHaveBeenCalledWith(map.value);
  });

  it("calls marker.remove on unmount", () => {
    const Wrapper = makeWrapper();
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapMarker, { longitude: 0, latitude: 0 }) },
    });
    wrapper.unmount();
    expect(mockMarker.remove).toHaveBeenCalled();
  });

  it("provides MARKER_INJECTION_KEY to children", () => {
    let injected: any;
    const Child = defineComponent({
      setup() {
        injected = inject(MARKER_INJECTION_KEY);
        return () => h("div");
      },
    });

    const Wrapper = makeWrapper();
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapMarker, { longitude: 0, latitude: 0 }, { default: () => h(Child) }),
      },
    });
    expect(injected).toBeDefined();
    expect(injected.marker).toBe(mockMarker);
  });

  it("emits click when the marker element fires a click event", () => {
    const Wrapper = makeWrapper();
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapMarker, { longitude: 0, latitude: 0 }) },
    });

    const markerVm = wrapper.findComponent(MapMarker);
    const clickEvent = new MouseEvent("click");
    mockElement.dispatchEvent(clickEvent);

    expect(markerVm.emitted("click")).toBeTruthy();
    expect(markerVm.emitted("click")![0][0]).toBe(clickEvent);
  });

  it("emits dragstart/drag/dragend via marker.on callbacks", () => {
    const Wrapper = makeWrapper();
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapMarker, { longitude: 0, latitude: 0 }) },
    });
    const markerVm = wrapper.findComponent(MapMarker);

    // Find the registered 'dragstart', 'drag', 'dragend' callbacks
    const calls = (mockMarker.on as ReturnType<typeof vi.fn>).mock.calls;
    const cb = (event: string) =>
      calls.find((c: unknown[]) => c[0] === event)?.[1] as (() => void) | undefined;

    cb("dragstart")?.();
    cb("drag")?.();
    cb("dragend")?.();

    expect(markerVm.emitted("dragstart")?.[0][0]).toEqual({ lng: -73.98, lat: 40.76 });
    expect(markerVm.emitted("drag")?.[0][0]).toEqual({ lng: -73.98, lat: 40.76 });
    expect(markerVm.emitted("dragend")?.[0][0]).toEqual({ lng: -73.98, lat: 40.76 });
  });
});
