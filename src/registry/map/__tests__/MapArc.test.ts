import { describe, expect, it, vi, beforeEach } from "vitest";
import { defineComponent, h, provide, shallowRef, computed, ref, nextTick } from "vue";
import { mount, type VueWrapper } from "@vue/test-utils";
import MapArc from "../MapArc.vue";
import { MAP_INJECTION_KEY } from "../composables";
import type { MapArcDatum } from "../utils";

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
    setFeatureState: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    getCanvas: vi.fn(() => mockCanvas),
  };

  return { mockMap, mockCanvas };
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

// ---------------------------------------------------------------------------
// Test data
// ---------------------------------------------------------------------------

const testArcs: MapArcDatum[] = [
  { id: "a1", from: [-74.006, 40.713], to: [-0.128, 51.507] },
  { id: "a2", from: [139.692, 35.689], to: [151.209, -33.868] },
];

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("MapArc", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMap.getSource.mockReturnValue(null);
    mockMap.getLayer.mockReturnValue(null);
    mockMap.getCanvas.mockReturnValue(mockCanvas);
  });

  it("does not add layers while isLoaded is false", () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: {
        default: () => h(MapArc, { id: "arc-off", data: testArcs }),
      },
    });

    expect(mockMap.addSource).not.toHaveBeenCalled();
    expect(mockMap.addLayer).not.toHaveBeenCalled();
  });

  it("adds source, hit layer, and visible layer when isLoaded becomes true", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(false);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: {
        default: () => h(MapArc, { id: "arc1", data: testArcs }),
      },
    });

    isLoadedRef.value = true;
    await nextTick();

    expect(mockMap.addSource).toHaveBeenCalledWith(
      "arc-source-arc1",
      expect.objectContaining({ type: "geojson", promoteId: "id" }),
    );

    const layerCalls = (mockMap.addLayer as ReturnType<typeof vi.fn>).mock.calls;
    const layerIds = layerCalls.map((c: unknown[]) => (c[0] as { id: string }).id);
    expect(layerIds).toContain("arc-hit-layer-arc1");
    expect(layerIds).toContain("arc-layer-arc1");
  });

  it("hit layer uses transparent color", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    const Wrapper = makeWrapper(mapRef, isLoadedRef);

    mount(Wrapper, {
      slots: {
        default: () => h(MapArc, { id: "arc2", data: testArcs }),
      },
    });

    await nextTick();

    const hitCall = (mockMap.addLayer as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => (c[0] as { id: string }).id === "arc-hit-layer-arc2",
    );
    expect(hitCall).toBeDefined();
    const hitPaint = (hitCall![0] as { paint: Record<string, unknown> }).paint;
    expect(hitPaint["line-color"]).toBe("rgba(0, 0, 0, 0)");
    // Hit width >= 12 (ARC_HIT_MIN_WIDTH)
    expect(Number(hitPaint["line-width"])).toBeGreaterThanOrEqual(12);
  });

  it("builds FeatureCollection with properties (id + extra, from/to stripped)", async () => {
    type CustomArc = MapArcDatum & { label: string; weight: number };
    const richArcs: CustomArc[] = [
      { id: "x1", from: [0, 0], to: [10, 10], label: "Alpha", weight: 5 },
    ];

    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);

    let capturedData: unknown = null;
    mockMap.addSource.mockImplementation((_id: string, spec: unknown) => {
      capturedData = (spec as { data: unknown }).data;
    });

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () => h(MapArc, { id: "arc3", data: richArcs }),
      },
    });

    await nextTick();

    expect(capturedData).toBeDefined();
    const fc = capturedData as { type: string; features: unknown[] };
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features).toHaveLength(1);

    const feat = fc.features[0] as {
      type: string;
      properties: Record<string, unknown>;
      geometry: { type: string; coordinates: unknown[] };
    };
    expect(feat.type).toBe("Feature");
    expect(feat.geometry.type).toBe("LineString");
    // Must include id + extra fields, NOT from/to
    expect(feat.properties).toMatchObject({ id: "x1", label: "Alpha", weight: 5 });
    expect(feat.properties).not.toHaveProperty("from");
    expect(feat.properties).not.toHaveProperty("to");
    // coordinates must have more than 2 points (curved)
    expect(feat.geometry.coordinates.length).toBeGreaterThan(2);
  });

  it("removes all three layers/source on unmount", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () => h(MapArc, { id: "arc4", data: testArcs }),
      },
    });

    wrapper.unmount();

    expect(mockMap.removeLayer).toHaveBeenCalledWith("arc-layer-arc4");
    expect(mockMap.removeLayer).toHaveBeenCalledWith("arc-hit-layer-arc4");
    expect(mockMap.removeSource).toHaveBeenCalledWith("arc-source-arc4");
  });

  it("teardown is try/catch tolerant when removeLayer throws", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });
    mockMap.getLayer.mockReturnValue({});
    mockMap.removeLayer.mockImplementation(() => {
      throw new Error("style mid-reload");
    });

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () => h(MapArc, { id: "arc5", data: testArcs }),
      },
    });

    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("syncs source data when data prop changes", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);

    const mockSource = { setData: vi.fn() };
    mockMap.getSource.mockReturnValue(mockSource);
    mockMap.getLayer.mockReturnValue({});

    const dataRef = ref<MapArcDatum[]>([
      { id: "d1", from: [0, 0], to: [10, 10] },
    ]);

    const DynWrapper = defineComponent({
      setup() {
        provide(MAP_INJECTION_KEY, {
          map: mapRef,
          isLoaded: computed(() => isLoadedRef.value),
          resolvedTheme: computed(() => "light" as const),
        });
        return () =>
          h(MapArc, { id: "arc6", data: dataRef.value });
      },
    });

    mount(DynWrapper);
    await nextTick();

    dataRef.value = [
      { id: "d2", from: [20, 20], to: [30, 30] },
    ];
    await nextTick();

    expect(mockSource.setData).toHaveBeenCalled();
  });

  it("emits hover event with matched datum when mousemove fires on hit layer", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapArc, { id: "arc7", data: testArcs, interactive: true }),
      },
    });

    await nextTick();

    // Generic components lack a `new` signature, so we cast through unknown
    const arcVm = wrapper.findComponent(MapArc) as unknown as VueWrapper<any>;

    // Find mousemove handler on hit layer
    const mmCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "mousemove" && c[1] === "arc-hit-layer-arc7",
    );
    expect(mmCall).toBeDefined();

    // Simulate mousemove with featureId = "a1"
    const fakeEvent = {
      features: [{ id: "a1" }],
      lngLat: { lng: -10, lat: 20 },
    };
    mmCall![2](fakeEvent);

    const emitted = arcVm.emitted("hover");
    expect(emitted).toBeTruthy();
    const payload = emitted![0][0] as {
      arc: MapArcDatum;
      longitude: number;
      latitude: number;
    };
    expect(payload.arc.id).toBe("a1");
    expect(payload.longitude).toBe(-10);
    expect(payload.latitude).toBe(20);
  });

  it("emits hover null when mouseleave fires on hit layer", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapArc, { id: "arc8", data: testArcs, interactive: true }),
      },
    });

    await nextTick();

    // Generic components lack a `new` signature, so we cast through unknown
    const arcVm = wrapper.findComponent(MapArc) as unknown as VueWrapper<any>;

    const mlCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "mouseleave" && c[1] === "arc-hit-layer-arc8",
    );
    expect(mlCall).toBeDefined();
    mlCall![2]();

    const emitted = arcVm.emitted("hover");
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toBeNull();
  });

  it("emits click event with matched datum", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapArc, { id: "arc9", data: testArcs, interactive: true }),
      },
    });

    await nextTick();

    // Generic components lack a `new` signature, so we cast through unknown
    const arcVm = wrapper.findComponent(MapArc) as unknown as VueWrapper<any>;

    const clickCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "click" && c[1] === "arc-hit-layer-arc9",
    );
    expect(clickCall).toBeDefined();

    const fakeEvent = {
      features: [{ id: "a2" }],
      lngLat: { lng: 140, lat: 35 },
    };
    clickCall![2](fakeEvent);

    const emitted = arcVm.emitted("click");
    expect(emitted).toBeTruthy();
    const payload = emitted![0][0] as { arc: MapArcDatum };
    expect(payload.arc.id).toBe("a2");
  });

  it("sets feature hover state when arc is hovered", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});
    mockMap.getSource.mockReturnValue({ setData: vi.fn() });

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapArc, { id: "arc10", data: testArcs, interactive: true }),
      },
    });

    await nextTick();

    const mmCall = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls.find(
      (c: unknown[]) => c[0] === "mousemove" && c[1] === "arc-hit-layer-arc10",
    );

    mmCall![2]({ features: [{ id: "a1" }], lngLat: { lng: 0, lat: 0 } });

    expect(mockMap.setFeatureState).toHaveBeenCalledWith(
      { source: "arc-source-arc10", id: "a1" },
      { hover: true },
    );
  });

  it("does not register event handlers when interactive=false", async () => {
    const mapRef = shallowRef<any>(mockMap);
    const isLoadedRef = ref(true);
    mockMap.getLayer.mockReturnValue({});

    const Wrapper = makeWrapper(mapRef, isLoadedRef);
    mount(Wrapper, {
      slots: {
        default: () =>
          h(MapArc, { id: "arc11", data: testArcs, interactive: false }),
      },
    });

    await nextTick();

    expect(mockMap.on).not.toHaveBeenCalled();
  });
});
