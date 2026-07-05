import { describe, expect, it, vi, beforeEach } from "vitest";
import { defineComponent, h, provide, shallowRef, computed, ref, nextTick } from "vue";
import { mount, type VueWrapper } from "@vue/test-utils";
import MapGeoJSON from "../MapGeoJSON.vue";
import { MAP_INJECTION_KEY } from "../composables";
import type { Theme } from "../utils";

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
    setFeatureState: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    getCanvas: vi.fn(() => mockCanvas),
  };

  return { mockMap, mockCanvas };
});

vi.mock("maplibre-gl", () => ({ default: {} }));

// ---------------------------------------------------------------------------
// Helper: provide MAP context with controllable theme
// ---------------------------------------------------------------------------

function makeWrapper(
  mapRef = shallowRef<any>(null),
  isLoadedRef = ref(false),
  themeRef = ref<Theme>("light"),
) {
  return defineComponent({
    setup(_, { slots }) {
      provide(MAP_INJECTION_KEY, {
        map: mapRef,
        isLoaded: computed(() => isLoadedRef.value),
        resolvedTheme: computed(() => themeRef.value),
      });
      return () => slots.default?.();
    },
  });
}

const TEST_DATA = {
  type: "FeatureCollection" as const,
  features: [],
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("MapGeoJSON", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMap.getSource.mockReturnValue(null);
    mockMap.getLayer.mockReturnValue(null);
    mockMap.getCanvas.mockReturnValue(mockCanvas);
  });

  // -------------------------------------------------------------------------
  // Basic lifecycle
  // -------------------------------------------------------------------------

  it("does not add source while isLoaded is false", () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: { default: () => h(MapGeoJSON, { id: "gj-off", data: TEST_DATA }) },
    });

    expect(mockMap.addSource).not.toHaveBeenCalled();
    expect(mockMap.addLayer).not.toHaveBeenCalled();
  });

  it("adds source with promoteId when isLoaded becomes true", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapGeoJSON, { id: "gj1", data: TEST_DATA, promoteId: "NAME" }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    expect(mockMap.addSource).toHaveBeenCalledWith(
      "geojson-source-gj1",
      expect.objectContaining({ type: "geojson", promoteId: "NAME" }),
    );
  });

  it("adds fill and line layers when isLoaded is true and source exists", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue(null);

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () => h(MapGeoJSON, { id: "gj2", data: TEST_DATA }),
      },
    });

    // Mirror MapArc test pattern: flip isLoaded after mount so watch fires reactively
    isLoadedRef.value = true;
    await nextTick();

    const layerCalls = (mockMap.addLayer as ReturnType<typeof vi.fn>).mock.calls;
    const layerIds = layerCalls.map((c: unknown[]) => (c[0] as { id: string }).id);
    expect(layerIds).toContain("geojson-fill-gj2");
    expect(layerIds).toContain("geojson-line-gj2");
  });

  it("fillPaint false ⇒ only line layer is added", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue(null);

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapGeoJSON, { id: "gj3", data: TEST_DATA, fillPaint: false }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    const layerCalls = (mockMap.addLayer as ReturnType<typeof vi.fn>).mock.calls;
    const layerIds = layerCalls.map((c: unknown[]) => (c[0] as { id: string }).id);
    expect(layerIds).not.toContain("geojson-fill-gj3");
    expect(layerIds).toContain("geojson-line-gj3");
  });

  it("linePaint false ⇒ only fill layer is added", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue(null);

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapGeoJSON, { id: "gj4", data: TEST_DATA, linePaint: false }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    const layerCalls = (mockMap.addLayer as ReturnType<typeof vi.fn>).mock.calls;
    const layerIds = layerCalls.map((c: unknown[]) => (c[0] as { id: string }).id);
    expect(layerIds).toContain("geojson-fill-gj4");
    expect(layerIds).not.toContain("geojson-line-gj4");
  });

  it("removes fill and line layers and source on unmount", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () => h(MapGeoJSON, { id: "gj5", data: TEST_DATA }),
      },
    });

    wrapper.unmount();

    expect(mockMap.removeLayer).toHaveBeenCalledWith("geojson-fill-gj5");
    expect(mockMap.removeLayer).toHaveBeenCalledWith("geojson-line-gj5");
    expect(mockMap.removeSource).toHaveBeenCalledWith("geojson-source-gj5");
  });

  it("teardown is try/catch tolerant when removeLayer throws", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () => h(MapGeoJSON, { id: "gj6", data: TEST_DATA }),
      },
    });

    // Flush pending effects before mocking removeLayer to throw
    await nextTick();
    mockMap.removeLayer.mockImplementation(() => {
      throw new Error("style mid-reload");
    });

    expect(() => wrapper.unmount()).not.toThrow();
  });

  // -------------------------------------------------------------------------
  // Data sync
  // -------------------------------------------------------------------------

  it("syncs source data when data prop changes", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    const mockSource = { setData: vi.fn() };
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const dataRef = ref<typeof TEST_DATA>(TEST_DATA);

    const DynWrapper = defineComponent({
      setup() {
        provide(MAP_INJECTION_KEY, {
          map: mapRef,
          isLoaded: computed(() => isLoadedRef.value),
          resolvedTheme: computed(() => "light" as const),
        });
        return () => h(MapGeoJSON, { id: "gj7", data: dataRef.value });
      },
    });

    mount(DynWrapper);
    await nextTick();

    const newData = { type: "FeatureCollection" as const, features: [] };
    dataRef.value = newData;
    await nextTick();

    expect(mockSource.setData).toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Hover interactions
  // -------------------------------------------------------------------------

  it("does not register event handlers when interactive=false", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapGeoJSON, { id: "gj8", data: TEST_DATA, interactive: false }),
      },
    });

    await nextTick();
    expect(mockMap.on).not.toHaveBeenCalled();
  });

  it("hover sets feature-state and emits typed payload", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapGeoJSON, {
            id: "gj9",
            data: TEST_DATA,
            interactive: true,
            promoteId: "NAME",
          }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    const geoVm = wrapper.findComponent(MapGeoJSON) as unknown as VueWrapper<any>;

    const mmCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "mousemove" && c[1] === "geojson-fill-gj9",
    );
    expect(mmCall).toBeDefined();

    const fakeFeature = { id: "Germany", properties: { NAME: "Germany" } };
    const fakeEvent = {
      features: [fakeFeature],
      lngLat: { lng: 13.4, lat: 52.5 },
    };
    mmCall![2](fakeEvent);

    // Feature state set to hover=true
    expect(mockMap.setFeatureState).toHaveBeenCalledWith(
      { source: "geojson-source-gj9", id: "Germany" },
      { hover: true },
    );

    // Emits hover event with typed payload
    const emitted = geoVm.emitted("hover");
    expect(emitted).toBeTruthy();
    const payload = emitted![0][0] as {
      feature: { properties: { NAME: string } };
      longitude: number;
      latitude: number;
    };
    expect(payload.feature.properties.NAME).toBe("Germany");
    expect(payload.longitude).toBeCloseTo(13.4);
    expect(payload.latitude).toBeCloseTo(52.5);
  });

  it("emits hover null when mouseleave fires", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapGeoJSON, { id: "gj10", data: TEST_DATA, interactive: true }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    const geoVm = wrapper.findComponent(MapGeoJSON) as unknown as VueWrapper<any>;

    const mlCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "mouseleave" && c[1] === "geojson-fill-gj10",
    );
    expect(mlCall).toBeDefined();
    mlCall![2]();

    const emitted = geoVm.emitted("hover");
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toBeNull();
  });

  it("emits click event with feature payload", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapGeoJSON, { id: "gj11", data: TEST_DATA, interactive: true }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    const geoVm = wrapper.findComponent(MapGeoJSON) as unknown as VueWrapper<any>;

    const clickCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "click" && c[1] === "geojson-fill-gj11",
    );
    expect(clickCall).toBeDefined();

    const fakeEvent = {
      features: [{ id: "France", properties: { NAME: "France" } }],
      lngLat: { lng: 2.35, lat: 48.85 },
    };
    clickCall![2](fakeEvent);

    const emitted = geoVm.emitted("click");
    expect(emitted).toBeTruthy();
    const payload = emitted![0][0] as { feature: { properties: { NAME: string } } };
    expect(payload.feature.properties.NAME).toBe("France");
  });

  // -------------------------------------------------------------------------
  // Theme reactivity
  // -------------------------------------------------------------------------

  it("theme change updates fill-color via setPaintProperty", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const themeRef = ref<Theme>("light");
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef, themeRef);
    mount(Wrapper, {
      slots: {
        default: () => h(MapGeoJSON, { id: "gj12", data: TEST_DATA }),
      },
    });

    // Bring to loaded state so watchEffect(paintSync) runs and tracks mergedFillPaint
    isLoadedRef.value = true;
    await nextTick();
    vi.clearAllMocks();
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    // Switch to dark theme
    themeRef.value = "dark";
    await nextTick();

    // setPaintProperty should have been called with fill-color = dark fill default
    const fillColorCall = (mockMap.setPaintProperty as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "geojson-fill-gj12" && c[1] === "fill-color",
    );
    expect(fillColorCall).toBeDefined();
    // Dark fill default is "#404040"
    expect(fillColorCall![2]).toBe("#404040");
  });
});
