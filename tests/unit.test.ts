import { describe, it, expect } from "vitest";
import { metrics, physical, consistency, passage } from "../lib/typing";
import {
  sizes,
  boardFor,
  tones,
  switches,
  configSchema,
  initial,
  presets,
} from "../lib/board";
describe("ANSI layout", () => {
  const keys = boardFor("60%").keys;
  it("defaults to 75% and accepts previous builds", () => {
    expect(initial.size).toBe("75%");
    expect(
      configSchema.parse({ ...initial, size: undefined, tone: undefined }),
    ).toMatchObject({ size: "60%", tone: "Stock" });
    for (const tone of tones)
      for (const sw of switches)
        expect(
          configSchema.safeParse({ ...initial, switch: sw, tone }).success,
        ).toBe(true);
  });
  for (const [i, size] of sizes.entries())
    it(size + " has distinct, non-overlapping keys inside the case", () => {
      const { keys, codes, width, depth } = boardFor(size);
      expect(keys.length).toBe([61, 68, 82, 87, 104][i]);
      expect(codes.size).toBe(keys.length);
      for (const [n, k] of keys.entries()) {
        expect(Math.abs(k.x) + k.w / 2).toBeLessThanOrEqual(width / 2);
        expect(Math.abs(k.z) + k.h / 2).toBeLessThanOrEqual(depth / 2);
        const overlaps = keys
          .slice(n + 1)
          .filter(
            (b) =>
              Math.abs(k.x - b.x) < (k.w + b.w) / 2 &&
              Math.abs(k.z - b.z) < (k.h + b.h) / 2,
          );
        expect(overlaps).toHaveLength(0);
      }
    });
  it("has 61 unique physical keys and five rows of 15u", () => {
    expect(new Set(keys.map((k) => k.code)).size).toBe(61);
    for (let i = 0; i < 5; i++)
      expect(keys.filter((k) => k.row === i).reduce((a, k) => a + k.w, 0)).toBe(
        15,
      );
    expect(keys.find((k) => k.code === "Space")?.w).toBe(6.25);
  });
  it("maps Cyrillic letters to the physical keyboard", () => {
    expect(physical("ф")).toBe("KeyA");
    expect(physical("ю")).toBe("Period");
    expect(passage("RU", 25).split(" ")).toHaveLength(25);
  });
});
describe("configuration validation", () => {
  it("accepts every official preset", () =>
    presets.forEach((p) =>
      expect(configSchema.parse(p.config)).toEqual(p.config),
    ));
  it("rejects invalid materials, codes and colors", () => {
    for (const patch of [
      { paint: { F20: "#fedcba" } },
      { shell: "pink" },
      { finish: "void" },
      { brightness: 1.1 },
      { userId: "other" },
    ])
      expect(configSchema.safeParse({ ...initial, ...patch }).success).toBe(
        false,
      );
  });
});
describe("typing metrics", () => {
  it("normalizes by five characters and elapsed minutes", () =>
    expect(metrics(150, 160, 10, 30)).toEqual({
      wpm: 60,
      rawWpm: 64,
      accuracy: 93.8,
    }));
  it("keeps corrected errors in accuracy and gross speed", () =>
    expect(metrics(100, 125, 25, 60)).toEqual({
      wpm: 20,
      rawWpm: 25,
      accuracy: 80,
    }));
  it("handles the idle state and constant typing", () => {
    expect(metrics(0, 0, 0, 0).wpm).toBe(0);
    expect(consistency([6, 6, 6])).toBe(100);
    expect(consistency([0, 6])).toBe(0);
  });
});

import { patterns, step, settings, defaultSession } from "../lib/session";
import { engravingFor } from "../lib/legends";
describe("CLACK 2", () => {
  it("uses physical keys from each layout for all ASMR patterns", () => {
    for (const size of sizes)
      for (const pattern of patterns)
        for (let i = 0; i < 100; i++) {
          const { code, ms } = step(pattern, i, 180);
          expect(boardFor(size).codes.has(code), code + " in " + size).toBe(
            true,
          );
          expect(ms).toBeGreaterThan(0);
        }
    expect(settings.safeParse({ ...defaultSession, wpm: 181 }).success).toBe(
      false,
    );
  });
  it("includes 18 valid builds with multiple sizes and materials", () => {
    expect(presets.length).toBe(18);
    expect(new Set(presets.map((p) => p.config.size)).size).toBe(5);
    expect(new Set(presets.map((p) => p.config.cap)).size).toBe(6);
  });
  it("prints Russian and dual legends without changing key bindings", () => {
    const key = boardFor("75%").keys.find((k) => k.code === "KeyF")!;
    expect(engravingFor(key, { ...initial, language: "Russian" })).toBe("А");
    expect(engravingFor(key, { ...initial, language: "EN / RU" })).toBe("F А");
    expect(engravingFor(key, { ...initial, language: "Blank" })).toBe("");
  });
  it("rejects remote URLs and invalid display settings", () => {
    expect(
      configSchema.safeParse({
        ...initial,
        art: { Escape: { src: "https://example.org", x: 0, y: 0, scale: 1 } },
      }).success,
    ).toBe(false);
    expect(configSchema.safeParse({ ...initial, luminance: 2 }).success).toBe(
      false,
    );
  });
});
