import { describe, expect, it, vi, beforeEach } from "vitest";
import { defineComponent, h, provide, shallowRef, computed, ref, nextTick } from "vue";
import { mount } from "@vue/test-utils";
import MapRoute from "../MapRoute.vue";
import { MAP_INJECTION_KEY } from "../composables";

// ---------------------------------------------------------------------------
// Minimal MapLibreGL stub — no WebGL needed
// ---------------------------------------------------------------------------

const { mockMap, mockCanvas } = vi.hoisted(() => {
  const mockCanvas = document.createElement("canvas");

  const mockMap = {
    addSource: vi.fn(),
    addLayer: vi.fn(),
    removeLayer: vi.fn(),
    removeSource: vi.fn(),
    getSource: vi.fn().mockReturnValue(null),
    getLayer: vi.fn().mockReturnValue(null),
    setPaintProperty: vi.fn(),
    setLayoutProperty: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    getCanvas: vi.fn(() => mockCanvas),
  };

  return { mockMap, mockCanvas };
});

vi.mock("maplibre-gl", () => ({ default: {} }));

// ---------------------------------------------------------------------------
// Helper: provide MAP context with controllable isLoaded
// ---------------------------------------------------------------------------

function makeWrapper(
  mapRef = shallowRef<any>(null),
  isLoadedRef = ref(false),
) {
  return defineComponent({
    setup(_, { slots }) {
      provide(MAP_INJECTION_KEY, {
        map: mapRef,
        isLoaded: computed(() => isLoadedRef.value),
        resolvedTheme: computed(() => "light" as const),
      });
      return () => slots.default?.();
    },
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("MapRoute", () => {
  const coords: [number, number][] = [
    [-74.006, 40.713],
    [-73.95, 40.76],
    [-73.9, 40.8],
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mockMap.getSource.mockReturnValue(null);
    mockMap.getLayer.mockReturnValue(null);
    mockMap.getCanvas.mockReturnValue(mockCanvas);
  });

  it("does not add source/layer while isLoaded is false", () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapRoute, { id: "r1", coordinates: coords }),
      },
    });

    expect(mockMap.addSource).not.toHaveBeenCalled();
    expect(mockMap.addLayer).not.toHaveBeenCalled();
  });

  it("adds source and layer when isLoaded becomes true", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapRoute, { id: "r2", coordinates: coords }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    expect(mockMap.addSource).toHaveBeenCalledWith(
      "route-source-r2",
      expect.objectContaining({ type: "geojson" }),
    );
    expect(mockMap.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({ id: "route-layer-r2", type: "line" }),
    );
  });

  it("removes source and layer on unmount", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    // Simulate source/layer existing (setData needed for the sync watchEffect)
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapRoute, { id: "r3", coordinates: coords }),
      },
    });

    wrapper.unmount();

    expect(mockMap.removeLayer).toHaveBeenCalledWith("route-layer-r3");
    expect(mockMap.removeSource).toHaveBeenCalledWith("route-source-r3");
  });

  it("teardown is try/catch tolerant when removeLayer throws", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});
    mockMap.removeLayer.mockImplementationOnce(() => { throw new Error("style mid-reload"); });

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapRoute, { id: "r4", coordinates: coords }),
      },
    });

    // Should NOT throw
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("syncs coordinates via source.setData when coordinates prop changes", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);

    const mockSource = { setData: vi.fn() };
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const coordsRef = ref<[number, number][]>([
      [-74.006, 40.713],
      [-73.95, 40.76],
    ]);

    const DynWrapper = defineComponent({
      setup() {
        provide(MAP_INJECTION_KEY, {
          map: mapRef,
          isLoaded: computed(() => isLoadedRef.value),
          resolvedTheme: computed(() => "light" as const),
        });
        return () =>
          h(MapRoute, {
            id: "r5",
            coordinates: coordsRef.value,
          });
      },
    });

    mount(DynWrapper);
    await nextTick();

    // Update coordinates
    coordsRef.value = [
      [-74.0, 40.7],
      [-73.9, 40.8],
      [-73.8, 40.9],
    ];
    await nextTick();

    expect(mockSource.setData).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "Feature",
        geometry: expect.objectContaining({ type: "LineString" }),
      }),
    );
  });

  it("syncs paint properties on color change", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});

    const colorRef = ref("#4285F4");

    const DynWrapper = defineComponent({
      setup() {
        provide(MAP_INJECTION_KEY, {
          map: mapRef,
          isLoaded: computed(() => isLoadedRef.value),
          resolvedTheme: computed(() => "light" as const),
        });
        return () =>
          h(MapRoute, {
            id: "r6",
            coordinates: coords,
            color: colorRef.value,
          });
      },
    });

    mount(DynWrapper);
    await nextTick();

    colorRef.value = "#FF0000";
    await nextTick();

    expect(mockMap.setPaintProperty).toHaveBeenCalledWith(
      "route-layer-r6",
      "line-color",
      "#FF0000",
    );
  });

  it("registers click/mouseenter/mouseleave when interactive=true and isLoaded", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapRoute, { id: "r7", coordinates: coords, interactive: true }),
      },
    });

    await nextTick();

    const onCalls = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls;
    const events = onCalls.map((c: unknown[]) => c[0]);
    expect(events).toContain("click");
    expect(events).toContain("mouseenter");
    expect(events).toContain("mouseleave");
  });

  it("emits click event when the map fires click on the layer", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapRoute, { id: "r8", coordinates: coords }),
      },
    });

    await nextTick();

    const routeVm = wrapper.findComponent(MapRoute);
    const clickCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "click" && c[1] === "route-layer-r8",
    );
    expect(clickCall).toBeDefined();
    clickCall![2](); // invoke the click handler

    expect(routeVm.emitted("click")).toBeTruthy();
  });

  it("sets cursor to pointer on mouseenter", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapRoute, { id: "r9", coordinates: coords }),
      },
    });

    await nextTick();

    const enterCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "mouseenter" && c[1] === "route-layer-r9",
    );
    expect(enterCall).toBeDefined();
    enterCall![2]();

    expect(mockCanvas.style.cursor).toBe("pointer");
  });

  it("does not register event handlers when interactive=false", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapRoute, { id: "r10", coordinates: coords, interactive: false }),
      },
    });

    await nextTick();

    expect(mockMap.on).not.toHaveBeenCalled();
  });
});
