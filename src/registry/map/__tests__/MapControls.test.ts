import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { defineComponent, h, provide, shallowRef, nextTick } from "vue";
import { mount } from "@vue/test-utils";
import MapControls from "../MapControls.vue";
import { MAP_INJECTION_KEY } from "../composables";

// ---------------------------------------------------------------------------
// Minimal MapLibreGL stub — no WebGL needed.
// ---------------------------------------------------------------------------

const { mockMap } = vi.hoisted(() => {
  const mockMap = {
    getZoom: vi.fn(() => 10),
    zoomTo: vi.fn(),
    resetNorthPitch: vi.fn(),
    flyTo: vi.fn(),
    getContainer: vi.fn(() => document.createElement("div")),
    getBearing: vi.fn(() => 0),
    getPitch: vi.fn(() => 0),
    on: vi.fn(),
    off: vi.fn(),
  };
  return { mockMap };
});

vi.mock("maplibre-gl", () => ({
  default: {},
}));

// ---------------------------------------------------------------------------
// Helper: wrap MapControls in a Map context provider.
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

describe("MapControls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMap.getZoom.mockReturnValue(10);
    mockMap.getContainer.mockReturnValue(document.createElement("div"));
    mockMap.getBearing.mockReturnValue(0);
    mockMap.getPitch.mockReturnValue(0);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders zoom buttons by default", () => {
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapControls) },
    });
    expect(wrapper.find("[aria-label='Zoom in']").exists()).toBe(true);
    expect(wrapper.find("[aria-label='Zoom out']").exists()).toBe(true);
  });

  it("does not render zoom buttons when showZoom is false", () => {
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapControls, { showZoom: false }) },
    });
    expect(wrapper.find("[aria-label='Zoom in']").exists()).toBe(false);
    expect(wrapper.find("[aria-label='Zoom out']").exists()).toBe(false);
  });

  it("zoom in calls zoomTo with getZoom() + 1 and duration 300", async () => {
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapControls) },
    });

    await wrapper.find("[aria-label='Zoom in']").trigger("click");
    expect(mockMap.zoomTo).toHaveBeenCalledWith(11, { duration: 300 });
  });

  it("zoom out calls zoomTo with getZoom() - 1 and duration 300", async () => {
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapControls) },
    });

    await wrapper.find("[aria-label='Zoom out']").trigger("click");
    expect(mockMap.zoomTo).toHaveBeenCalledWith(9, { duration: 300 });
  });

  it("compass button calls resetNorthPitch with duration 300", async () => {
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapControls, { showZoom: false, showCompass: true }) },
    });

    await wrapper.find("[aria-label='Reset bearing to north']").trigger("click");
    expect(mockMap.resetNorthPitch).toHaveBeenCalledWith({ duration: 300 });
  });

  it("locate button emits locate event and calls flyTo on success", async () => {
    const coords = { latitude: 40.7128, longitude: -74.006 };
    const getCurrentPositionMock = vi.fn((success) => {
      success({ coords });
    });
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: getCurrentPositionMock },
      configurable: true,
    });

    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapControls, { showZoom: false, showLocate: true }),
      },
    });

    const controlsVm = wrapper.findComponent(MapControls);

    await wrapper.find("[aria-label='Find my location']").trigger("click");
    await new Promise((r) => setTimeout(r, 0));

    expect(mockMap.flyTo).toHaveBeenCalledWith({
      center: [coords.longitude, coords.latitude],
      zoom: 14,
      duration: 1500,
    });

    expect(controlsVm.emitted("locate")).toBeTruthy();
    expect(controlsVm.emitted("locate")![0][0]).toEqual({
      longitude: coords.longitude,
      latitude: coords.latitude,
    });
  });

  it("locate button is disabled while waiting for geolocation", async () => {
    // getCurrentPosition that never resolves — keeps us in waiting state
    const getCurrentPositionMock = vi.fn(() => {
      // intentionally never calls success/error
    });
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition: getCurrentPositionMock },
      configurable: true,
    });

    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapControls, { showZoom: false, showLocate: true }),
      },
    });

    const btn = wrapper.find("[aria-label='Find my location']");
    expect((btn.element as HTMLButtonElement).disabled).toBe(false);

    await btn.trigger("click");
    await new Promise((r) => setTimeout(r, 0));

    expect((wrapper.find("[aria-label='Find my location']").element as HTMLButtonElement).disabled).toBe(true);
  });

  it("fullscreen button calls requestFullscreen when not in fullscreen", async () => {
    const container = document.createElement("div");
    container.requestFullscreen = vi.fn().mockResolvedValue(undefined);
    mockMap.getContainer.mockReturnValue(container);

    // Ensure fullscreenElement is null (not in fullscreen)
    Object.defineProperty(document, "fullscreenElement", {
      value: null,
      configurable: true,
      writable: true,
    });

    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapControls, { showZoom: false, showFullscreen: true }),
      },
    });

    await wrapper.find("[aria-label='Toggle fullscreen']").trigger("click");
    expect(container.requestFullscreen).toHaveBeenCalled();
  });

  it("fullscreen button calls exitFullscreen when already in fullscreen", async () => {
    const container = document.createElement("div");
    container.requestFullscreen = vi.fn().mockResolvedValue(undefined);
    mockMap.getContainer.mockReturnValue(container);

    // Define exitFullscreen on document for jsdom (not available by default)
    const exitFullscreenMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(document, "exitFullscreen", {
      value: exitFullscreenMock,
      configurable: true,
      writable: true,
    });
    // Simulate being in fullscreen
    Object.defineProperty(document, "fullscreenElement", {
      value: container,
      configurable: true,
      writable: true,
    });

    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () =>
          h(MapControls, { showZoom: false, showFullscreen: true }),
      },
    });

    await wrapper.find("[aria-label='Toggle fullscreen']").trigger("click");
    expect(exitFullscreenMock).toHaveBeenCalled();

    // Clean up
    Object.defineProperty(document, "fullscreenElement", {
      value: null,
      configurable: true,
      writable: true,
    });
  });

  it("applies correct position class for bottom-right (default)", () => {
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapControls) },
    });

    // The root div of MapControls should contain position classes
    const controlsVm = wrapper.findComponent(MapControls);
    const rootEl = controlsVm.element as HTMLElement;
    expect(rootEl.className).toContain("bottom-10");
    expect(rootEl.className).toContain("right-2");
  });

  it("applies correct position class for top-left", () => {
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: { default: () => h(MapControls, { position: "top-left" }) },
    });

    const controlsVm = wrapper.findComponent(MapControls);
    const rootEl = controlsVm.element as HTMLElement;
    expect(rootEl.className).toContain("top-2");
    expect(rootEl.className).toContain("left-2");
  });
});

// ---------------------------------------------------------------------------
// CompassButton tests
// ---------------------------------------------------------------------------

describe("CompassButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMap.getBearing.mockReturnValue(0);
    mockMap.getPitch.mockReturnValue(0);
    mockMap.on.mockImplementation(() => {});
    mockMap.off.mockImplementation(() => {});
  });

  it("binds rotate and pitch listeners when map is available", async () => {
    const map = shallowRef<any>(null);
    const Wrapper = makeWrapper(map);
    mount(Wrapper, {
      slots: {
        default: () => h(MapControls, { showZoom: false, showCompass: true }),
      },
    });

    map.value = mockMap;
    await new Promise((r) => setTimeout(r, 0));

    const onCalls = (mockMap.on as ReturnType<typeof vi.fn>).mock.calls;
    const events = onCalls.map((c: unknown[]) => c[0]);
    expect(events).toContain("rotate");
    expect(events).toContain("pitch");
  });

  it("removes rotate and pitch listeners on unmount", async () => {
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () => h(MapControls, { showZoom: false, showCompass: true }),
      },
    });

    await new Promise((r) => setTimeout(r, 0));
    wrapper.unmount();

    const offCalls = (mockMap.off as ReturnType<typeof vi.fn>).mock.calls;
    const events = offCalls.map((c: unknown[]) => c[0]);
    expect(events).toContain("rotate");
    expect(events).toContain("pitch");
  });

  it("updates compass transform when map has non-zero bearing and pitch at mount", async () => {
    mockMap.getBearing.mockReturnValue(45);
    mockMap.getPitch.mockReturnValue(30);

    // Map is already available BEFORE the component mounts — the immediate
    // watcher run happens before the template ref is populated, so the
    // update must re-fire post-render.
    const map = shallowRef<any>(mockMap);
    const Wrapper = makeWrapper(map);
    const wrapper = mount(Wrapper, {
      slots: {
        default: () => h(MapControls, { showZoom: false, showCompass: true }),
      },
    });

    await nextTick();

    const compassSvg = wrapper.find("svg");
    expect(compassSvg.exists()).toBe(true);
    const transform = (compassSvg.element as SVGSVGElement).style.transform;
    expect(transform).toBe("rotateX(30deg) rotateZ(-45deg)");
  });
});
