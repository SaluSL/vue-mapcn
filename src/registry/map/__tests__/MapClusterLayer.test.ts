import { describe, expect, it, vi, beforeEach } from "vitest";
import { defineComponent, h, provide, shallowRef, computed, ref, nextTick } from "vue";
import { mount, type VueWrapper } from "@vue/test-utils";
import MapClusterLayer from "../MapClusterLayer.vue";
import { MAP_INJECTION_KEY } from "../composables";

// ---------------------------------------------------------------------------
// Minimal MapLibreGL stub — no WebGL needed
// ---------------------------------------------------------------------------

const { mockMap, mockCanvas, mockSource } = vi.hoisted(() => {
  const mockCanvas = document.createElement("canvas");

  const mockSource = {
    setData: vi.fn(),
    getClusterExpansionZoom: vi.fn().mockResolvedValue(5),
  };

  const mockMap = {
    addSource: vi.fn(),
    addLayer: vi.fn(),
    removeLayer: vi.fn(),
    removeSource: vi.fn(),
    getSource: vi.fn().mockReturnValue(null),
    getLayer: vi.fn().mockReturnValue(null),
    setPaintProperty: vi.fn(),
    queryRenderedFeatures: vi.fn().mockReturnValue([]),
    easeTo: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    getCanvas: vi.fn(() => mockCanvas),
  };

  return { mockMap, mockCanvas, mockSource };
});

vi.mock("maplibre-gl", () => ({ default: {} }));

// ---------------------------------------------------------------------------
// Helper: provide MAP context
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

const TEST_DATA = {
  type: "FeatureCollection" as const,
  features: [],
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("MapClusterLayer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMap.getSource.mockReturnValue(null);
    mockMap.getLayer.mockReturnValue(null);
    mockMap.getCanvas.mockReturnValue(mockCanvas);
    mockMap.queryRenderedFeatures.mockReturnValue([]);
    mockSource.getClusterExpansionZoom.mockResolvedValue(5);
  });

  // -------------------------------------------------------------------------
  // Source creation
  // -------------------------------------------------------------------------

  it("adds clustered GeoJSON source with correct options when isLoaded", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapClusterLayer, {
            data: TEST_DATA,
            clusterMaxZoom: 12,
            clusterRadius: 40,
          }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    expect(mockMap.addSource).toHaveBeenCalledWith(
      expect.stringMatching(/^cluster-source-/),
      expect.objectContaining({
        type: "geojson",
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 40,
      }),
    );
  });

  it("does not add source while isLoaded is false", () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: { default: () => h(MapClusterLayer, { data: TEST_DATA }) },
    });

    expect(mockMap.addSource).not.toHaveBeenCalled();
    expect(mockMap.addLayer).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Three layers with correct filters
  // -------------------------------------------------------------------------

  it("creates three layers with correct filters", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: { default: () => h(MapClusterLayer, { data: TEST_DATA }) },
    });

    isLoadedRef.value = true;
    await nextTick();

    const calls = (mockMap.addLayer as ReturnType<typeof vi.fn>).mock.calls;
    const layers = calls.map((c: unknown[]) => c[0] as { id: string; filter: unknown[] });

    // Cluster circles
    const clusterLayer = layers.find((l) => l.id.startsWith("clusters-"));
    expect(clusterLayer).toBeDefined();
    expect(clusterLayer!.filter).toEqual(["has", "point_count"]);

    // Cluster count symbol
    const countLayer = layers.find((l) => l.id.startsWith("cluster-count-"));
    expect(countLayer).toBeDefined();
    expect(countLayer!.filter).toEqual(["has", "point_count"]);

    // Unclustered points
    const pointLayer = layers.find((l) => l.id.startsWith("unclustered-point-"));
    expect(pointLayer).toBeDefined();
    expect(pointLayer!.filter).toEqual(["!", ["has", "point_count"]]);
  });

  it("cluster circle layer has step expressions with default colors and radii", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: { default: () => h(MapClusterLayer, { data: TEST_DATA }) },
    });

    isLoadedRef.value = true;
    await nextTick();

    const calls = (mockMap.addLayer as ReturnType<typeof vi.fn>).mock.calls;
    const clusterCall = calls.find(
      (c: unknown[]) => (c[0] as { id: string }).id.startsWith("clusters-"),
    );
    expect(clusterCall).toBeDefined();
    const paint = (clusterCall![0] as { paint: Record<string, unknown> }).paint;

    expect(paint["circle-color"]).toEqual([
      "step",
      ["get", "point_count"],
      "#22c55e",
      100,
      "#eab308",
      750,
      "#ef4444",
    ]);
    expect(paint["circle-radius"]).toEqual([
      "step",
      ["get", "point_count"],
      20,
      100,
      30,
      750,
      40,
    ]);
  });

  // -------------------------------------------------------------------------
  // setData skipped for string data
  // -------------------------------------------------------------------------

  it("does not call setData when data is a URL string", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapClusterLayer, {
            data: "https://example.com/data.geojson",
          }),
      },
    });

    await nextTick();

    expect(mockSource.setData).not.toHaveBeenCalled();
  });

  it("calls setData when data prop changes (non-string)", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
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
        return () => h(MapClusterLayer, { data: dataRef.value });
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
  // Teardown
  // -------------------------------------------------------------------------

  it("removes three layers and source on unmount", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapClusterLayer, { data: TEST_DATA }) },
    });

    await nextTick();

    const addedLayerIds: string[] = (mockMap.addLayer as ReturnType<typeof vi.fn>).mock.calls.map(
      (c: unknown[]) => (c[0] as { id: string }).id,
    );

    wrapper.unmount();

    for (const id of addedLayerIds) {
      expect(mockMap.removeLayer).toHaveBeenCalledWith(id);
    }
    expect(mockMap.removeSource).toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // zoomOnClusterClick=false suppresses easeTo but still emits clusterClick
  // -------------------------------------------------------------------------

  it("emits clusterClick and skips easeTo when zoomOnClusterClick=false", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapClusterLayer, {
            data: TEST_DATA,
            zoomOnClusterClick: false,
          }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    // Find the cluster click handler
    const onCalls = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls;
    const clusterClickCall = onCalls.find(
      (c: unknown[]) => c[0] === "click" && (c[1] as string).startsWith("clusters-"),
    );
    expect(clusterClickCall).toBeDefined();

    // Set up queryRenderedFeatures to return a fake cluster feature
    mockMap.queryRenderedFeatures.mockReturnValue([
      {
        properties: { cluster_id: 42, point_count: 150 },
        geometry: { type: "Point", coordinates: [-73.99, 40.71] },
      },
    ]);

    const fakeEvent = {
      point: { x: 100, y: 100 },
      lngLat: { lng: -73.99, lat: 40.71 },
      features: [],
    };

    // Invoke the handler
    await clusterClickCall![2](fakeEvent);

    const clusterVm = wrapper.findComponent(MapClusterLayer) as unknown as VueWrapper<any>;
    const emitted = clusterVm.emitted("clusterClick");
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual([42, [-73.99, 40.71], 150]);

    // easeTo must NOT have been called
    expect(mockMap.easeTo).not.toHaveBeenCalled();
    expect(mockSource.getClusterExpansionZoom).not.toHaveBeenCalled();
  });

  it("emits clusterClick and calls easeTo when zoomOnClusterClick=true", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapClusterLayer, {
            data: TEST_DATA,
            zoomOnClusterClick: true,
          }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    const onCalls = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls;
    const clusterClickCall = onCalls.find(
      (c: unknown[]) => c[0] === "click" && (c[1] as string).startsWith("clusters-"),
    );

    mockMap.queryRenderedFeatures.mockReturnValue([
      {
        properties: { cluster_id: 7, point_count: 300 },
        geometry: { type: "Point", coordinates: [2.35, 48.85] },
      },
    ]);

    const fakeEvent = {
      point: { x: 50, y: 50 },
      lngLat: { lng: 2.35, lat: 48.85 },
      features: [],
    };

    await clusterClickCall![2](fakeEvent);

    const clusterVm = wrapper.findComponent(MapClusterLayer) as unknown as VueWrapper<any>;
    expect(clusterVm.emitted("clusterClick")).toBeTruthy();
    expect(mockSource.getClusterExpansionZoom).toHaveBeenCalledWith(7);
    expect(mockMap.easeTo).toHaveBeenCalledWith({ center: [2.35, 48.85], zoom: 5 });
  });

  // -------------------------------------------------------------------------
  // Point click emits normalized coordinates (world-copy lng normalization)
  // -------------------------------------------------------------------------

  it("emits pointClick with world-copy-normalized coordinates", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapClusterLayer, { data: TEST_DATA }) },
    });

    isLoadedRef.value = true;
    await nextTick();

    const onCalls = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls;
    const pointClickCall = onCalls.find(
      (c: unknown[]) => c[0] === "click" && (c[1] as string).startsWith("unclustered-point-"),
    );
    expect(pointClickCall).toBeDefined();

    // Simulate a world-copy scenario: feature at lng=-73.99, but the event's
    // lngLat has crossed the antimeridian so lng=286.01 (360 - 73.99).
    const fakeEvent = {
      point: { x: 100, y: 100 },
      lngLat: { lng: 286.01, lat: 40.71 },
      features: [
        {
          geometry: { type: "Point", coordinates: [-73.99, 40.71] },
          properties: { mag: 4.5 },
        },
      ],
    };

    pointClickCall![2](fakeEvent);

    const clusterVm = wrapper.findComponent(MapClusterLayer) as unknown as VueWrapper<any>;
    const emitted = clusterVm.emitted("pointClick");
    expect(emitted).toBeTruthy();
    // coordinates[0] should have been adjusted by +360 so it is 286.01
    const coords1 = emitted![0][1] as [number, number];
    expect(coords1[0]).toBeCloseTo(286.01);
  });

  it("emits pointClick with un-shifted coordinates when no world-copy crossing", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapClusterLayer, { data: TEST_DATA }) },
    });

    isLoadedRef.value = true;
    await nextTick();

    const onCalls = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls;
    const pointClickCall = onCalls.find(
      (c: unknown[]) => c[0] === "click" && (c[1] as string).startsWith("unclustered-point-"),
    );

    const fakeEvent = {
      point: { x: 100, y: 100 },
      lngLat: { lng: 2.35, lat: 48.85 },
      features: [
        {
          geometry: { type: "Point", coordinates: [2.35, 48.85] },
          properties: { mag: 3.1 },
        },
      ],
    };

    pointClickCall![2](fakeEvent);

    const clusterVm = wrapper.findComponent(MapClusterLayer) as unknown as VueWrapper<any>;
    const emitted = clusterVm.emitted("pointClick");
    expect(emitted).toBeTruthy();
    const coords2 = emitted![0][1] as [number, number];
    expect(coords2[0]).toBeCloseTo(2.35);
    expect(coords2[1]).toBeCloseTo(48.85);
  });

  // -------------------------------------------------------------------------
  // Event handler registration
  // -------------------------------------------------------------------------

  it("registers six event handlers on the map when isLoaded", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: { default: () => h(MapClusterLayer, { data: TEST_DATA }) },
    });

    isLoadedRef.value = true;
    await nextTick();

    // click cluster, click point, mouseenter cluster, mouseleave cluster,
    // mouseenter point, mouseleave point
    expect(mockMap.on).toHaveBeenCalledTimes(6);
  });
});
