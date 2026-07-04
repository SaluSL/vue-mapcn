import { describe, expect, it } from "vitest";
import { defineComponent, h, provide, shallowRef, computed } from "vue";
import { mount } from "@vue/test-utils";
import { MAP_INJECTION_KEY, useMap, useMarkerContext } from "../composables";

describe("useMap", () => {
  it("throws outside a Map provider", () => {
    const Child = defineComponent({ setup: () => { useMap(); return () => h("div"); } });
    expect(() => mount(Child)).toThrow("useMap must be used within a Map component");
  });

  it("returns the provided context", () => {
    const ctx = { map: shallowRef(null), isLoaded: computed(() => false), resolvedTheme: computed(() => "light" as const) };
    const Child = defineComponent({ setup: () => { expect(useMap()).toBe(ctx); return () => h("div"); } });
    const Parent = defineComponent({
      setup: (_, { slots }) => { provide(MAP_INJECTION_KEY, ctx); return () => slots.default?.(); },
    });
    mount(Parent, { slots: { default: () => h(Child) } });
  });
});

describe("useMarkerContext", () => {
  it("throws outside MapMarker", () => {
    const Child = defineComponent({ setup: () => { useMarkerContext(); return () => h("div"); } });
    expect(() => mount(Child)).toThrow("Marker components must be used within MapMarker");
  });
});
