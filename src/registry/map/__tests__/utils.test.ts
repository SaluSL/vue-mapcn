import { describe, expect, it } from "vitest";
import { buildArcCoordinates, mergeHoverPaint } from "../utils";

describe("mergeHoverPaint", () => {
  it("returns paint unchanged when hoverPaint is undefined", () => {
    const paint = { "line-color": "#f00" };
    expect(mergeHoverPaint(paint, undefined)).toEqual(paint);
  });

  it("wraps overlapping keys in a feature-state case expression", () => {
    const merged = mergeHoverPaint(
      { "line-color": "#f00" },
      { "line-color": "#0f0" },
    );
    expect(merged["line-color"]).toEqual([
      "case",
      ["boolean", ["feature-state", "hover"], false],
      "#0f0",
      "#f00",
    ]);
  });

  it("passes hover-only keys through directly and skips undefined", () => {
    const merged = mergeHoverPaint(
      { "line-color": "#f00" } as Record<string, unknown>,
      { "line-width": 4, "line-opacity": undefined } as Record<string, unknown>,
    );
    expect(merged["line-width"]).toBe(4);
    expect("line-opacity" in merged).toBe(false);
  });
});

describe("buildArcCoordinates", () => {
  const tokyo: [number, number] = [139.7, 35.7];
  const sf: [number, number] = [-122.4, 37.8];

  it("returns a straight 2-point segment when curvature is 0", () => {
    const pts = buildArcCoordinates([0, 0], [10, 10], 0, 64);
    expect(pts).toEqual([[0, 0], [10, 10]]);
  });

  it("returns samples+1 points for curved arcs, endpoints exact", () => {
    const pts = buildArcCoordinates([0, 0], [10, 0], 0.2, 64);
    expect(pts).toHaveLength(65);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[64]).toEqual([10, 0]);
  });

  it("unwraps destination longitude across the antimeridian", () => {
    const pts = buildArcCoordinates(tokyo, sf, 0.2, 16);
    // -122.4 unwraps to 237.6; every lng stays in the short-way corridor
    expect(pts[pts.length - 1][0]).toBeCloseTo(237.6);
    for (const [lng] of pts) {
      expect(lng).toBeGreaterThan(100);
      expect(lng).toBeLessThan(280);
    }
  });
});
