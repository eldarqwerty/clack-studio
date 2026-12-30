import { describe, it, expect } from "vitest";
import {
  advance,
  metrics,
  physical,
  consistency,
  passage,
} from "../lib/typing";
import {
  sizes,
  boardFor,
  color,
  tones,
  switches,
  configSchema,
  initial,
  presets,
  finishes,
  finishInfo,
  plates,
  qualities,
} from "../lib/board";
import { energy, pack, sets, target } from "../scripts/sounds";
import { designPath, pack as packLink, readDesign, unpack } from "../lib/link";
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
  it("compares keys, not letter case or layout, and keeps words aligned", () => {
    const text = "the sound of";
    const type = (keys: string, typed = "") => {
      const seen: boolean[] = [];
      for (const ch of keys) {
        const step = advance(text, typed, typed + ch);
        typed = step.typed;
        seen.push(...step.marks.map((m) => m.ok));
      }
      return { typed, errors: seen.filter((ok) => !ok).length };
    };
    expect(type("THE SOUND OF")).toEqual({ typed: text, errors: 0 });
    expect(type("еру ыщгтв ща")).toEqual({ typed: text, errors: 0 });
    expect(advance("звук", "", "pder").typed).toBe("звук");
    // A real mistake still counts.
    expect(type("tha")).toEqual({ typed: "tha", errors: 1 });
    // A missed letter spoils its own word only.
    expect(type("th sound of")).toEqual({
      typed: "th\0 sound of",
      errors: 1,
    });
    expect(type("thee sound of")).toEqual({ typed: text, errors: 1 });
    // Extra spaces do nothing, and Backspace returns into a skipped word.
    expect(type("  the  s")).toEqual({ typed: "the s", errors: 0 });
    expect(advance(text, "t\0\0 ", "t\0\0").typed).toBe("t");
    expect(advance(text, "the so", "the s")).toEqual({
      typed: "the s",
      marks: [],
    });
    // The text ends where it ends.
    expect(type("the sound offf").typed).toBe(text);
  });
  it("handles the idle state and constant typing", () => {
    expect(metrics(0, 0, 0, 0).wpm).toBe(0);
    expect(consistency([6, 6, 6])).toBe(100);
    expect(consistency([0, 6])).toBe(0);
  });
});

import { patterns, step, settings, defaultSession } from "../lib/session";
import { readFileSync } from "node:fs";
import {
  categories,
  groupFor,
  grouped,
  offered,
  recordings,
} from "../lib/recordings";
import { official } from "../lib/official";
import { materialTone } from "../lib/audio";
import { engravingFor, hasIcon, winSquares } from "../lib/legends";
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
    for (const [keyboard, ok] of [
      [1, true],
      [2, true],
      [2.1, false],
    ] as const)
      expect(settings.safeParse({ ...defaultSession, keyboard }).success).toBe(
        ok,
      );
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
  it("prints the four-square icon on Win keys in every size and language", () => {
    const counts = sizes.map((size) => {
      const icons = boardFor(size).keys.filter(hasIcon);
      expect(icons.every((k) => /^Meta(Left|Right)$/.test(k.code))).toBe(true);
      for (const language of ["English", "Russian", "EN / RU"] as const)
        for (const k of icons)
          expect(engravingFor(k, { ...initial, language })).toBe("Win");
      expect(engravingFor(icons[0], { ...initial, language: "Blank" })).toBe(
        "",
      );
      return icons.length;
    });
    expect(counts).toEqual([2, 1, 1, 2, 2]);
    const [a, b, c, d] = winSquares(10, 20, 50);
    expect(b.x).toBeGreaterThan(a.x + a.side);
    expect(c.y).toBeGreaterThan(a.y + a.side);
    expect(d.x + d.side).toBeCloseTo(60);
    expect(d.y + d.side).toBeCloseTo(70);
  });
  it("fits the knob and display inside the usual case", () => {
    for (const size of sizes)
      for (const knob of [false, true])
        for (const lcd of [false, true]) {
          const plain = boardFor(size),
            board = boardFor(size, { knob, lcd }),
            name = size + (knob ? " knob" : "") + (lcd ? " display" : "");
          expect([board.width, board.depth]).toEqual([
            plain.width,
            plain.depth,
          ]);
          expect(!!board.knob, name).toBe(knob);
          expect(!!board.lcd, name).toBe(lcd);
          if (board.knob)
            expect([board.knob.x + 0.5, board.knob.z - 0.5]).toEqual([
              board.width / 2,
              -board.depth / 2,
            ]);
          const parts = [
            ...board.keys,
            ...[board.knob, board.lcd].filter((p) => !!p),
          ];
          parts.forEach((a, i) => {
            expect(Math.abs(a.x) + a.w / 2).toBeLessThan(
              board.width / 2 + 0.001,
            );
            expect(Math.abs(a.z) + a.h / 2).toBeLessThan(
              board.depth / 2 + 0.001,
            );
            for (const b of parts.slice(i + 1))
              expect(
                Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 0.001 ||
                  Math.abs(a.z - b.z) >= (a.h + b.h) / 2 - 0.001,
                name,
              ).toBe(true);
          });
          // Only navigation keys give way. Typing and Win keys always stay.
          for (const code of plain.codes)
            if (!board.codes.has(code))
              expect(["End", "PageDown", "PageUp", "Pause"], name).toContain(
                code,
              );
          expect(plain.keys.length - board.keys.length).toBeLessThanOrEqual(3);
        }
  });
  it("gives every official build a real recording and uses them all", () => {
    const used = [...official, ...presets].map((b) => b.config.switch);
    expect(used).toHaveLength(30);
    expect(new Set(used)).toEqual(new Set(Object.keys(recordings)));
    expect(initial.switch).toBe("Epomaker SK71");
    // Builds that people saved with the first nine sounds still open.
    expect(switches.slice(0, 9)).toEqual([
      "Linear",
      "Tactile",
      "Clicky",
      "Creamy Yellow",
      "Creamy Blue",
      "Oil King",
      "Milky Yellow",
      "Silent Red",
      "North Pole",
    ]);
    for (const old of switches.slice(0, 9))
      expect(configSchema.parse({ ...initial, switch: old }).switch).toBe(old);
  });
  const older = [
    "Topre Purple Hybrid",
    "EG Oreo",
    "Keychron K10 Linear",
    "Gateron Yellow (modded)",
    "Rainy 75",
  ];
  it("packs distinct press and release takes inside each recording", () => {
    for (const [name, r] of Object.entries(recordings)) {
      expect(switches).toContain(name);
      const wav = readFileSync("public" + r.file);
      expect(wav.readUInt16LE(22)).toBe(1);
      expect(wav.readUInt32LE(24)).toBe(48000);
      const frames = (wav.length - 44) / 2;
      expect(r.key.length).toBeGreaterThanOrEqual(
        ["Topre Purple Hybrid", "EG Oreo"].includes(name) ? 7 : 5,
      );
      const leveled = r.key[0].length === 4;
      expect(leveled).toBe(older.includes(name));
      if (leveled) {
        expect(r.big!.length).toBeGreaterThanOrEqual(3);
        expect(r.space!.length).toBeGreaterThanOrEqual(1);
      } else {
        // Large keys are the regular takes played lower. The note says so.
        expect(r.big).toBeUndefined();
        expect(r.key.length).toBe(5);
        expect(r.note).toMatch(/processed/);
        expect(!!r.space).toBe(!!r.enter);
        expect(!!r.space).toBe(/MX (Black|Red)/.test(name));
      }
      let end = 0;
      // Only the K10 spacebar and Enter are complete keystrokes.
      const whole = name === "Keychron K10 Linear" ? [r.space!, r.enter!] : [];
      if (leveled) expect(r.enter).toEqual(whole[1]);
      const groups = [r.key, r.big ?? [], r.space ?? [], r.enter ?? []];
      for (const group of groups)
        for (const take of group)
          expect(take.length).toBe(whole.includes(group) ? 2 : leveled ? 4 : 5);
      for (const [press, a, lift = press + a, b = 0, db = 0] of groups.flat()) {
        expect(press).toBeGreaterThanOrEqual(end);
        expect(lift).toBeGreaterThanOrEqual(press + a);
        end = lift + b;
        // The hit lands within 12 ms, so there is no silence before it.
        let peak = 0,
          at = 0;
        const sample = (i: number) =>
          Math.abs(wav.readInt16LE(44 + (press + i) * 2));
        for (let i = 0; i < a; i++) {
          const v = sample(i);
          if (v > peak) [peak, at] = [v, i];
        }
        // A clicky switch can be louder at the bottom than at its click.
        if (!leveled)
          at = [...Array(a).keys()].find((i) => sample(i) > peak / 4)!;
        expect(at / 48).toBeLessThan(leveled ? 12 : 5);
        expect(peak).toBeLessThan(32767);
        expect((peak / 32768) * 10 ** (db / 20)).toBeLessThan(1);
      }
      expect(end).toBeLessThanOrEqual(frames);
    }
    expect(groupFor("Space")).toBe("space");
    expect(groupFor("NumpadEnter")).toBe("big");
    expect(groupFor("KeyQ")).toBe("key");
  });
  it("plays every keyboard equally loud", () => {
    for (const [name, r] of Object.entries(recordings)) {
      const wav = readFileSync("public" + r.file);
      const loud = r.key
        .map(([press, a, lift, b, db = 0]) =>
          energy(
            [
              [press, a],
              [lift, b],
            ].map(([from, length]) =>
              Float64Array.from(
                { length },
                (_, i) =>
                  (wav.readInt16LE(44 + (from + i) * 2) / 32768) *
                  10 ** (db / 20),
              ),
            ),
          ),
        )
        .sort((x, y) => x - y);
      const middle = loud[Math.floor(loud.length / 2)];
      expect(Math.abs(middle - target), name).toBeLessThan(1.5);
      // No take jumps out of the others.
      expect(loud.at(-1)! - loud[0], name).toBeLessThan(6);
    }
  });
  it("offers fifteen credited recordings in six categories", () => {
    const list = grouped.flatMap(([, types]) => types),
      credits = readFileSync("public/sounds/CREDITS.md", "utf8");
    expect(grouped.map(([category]) => category)).toEqual([...categories]);
    for (const [category, types] of grouped)
      expect(types.length, category).toBeGreaterThan(0);
    expect(new Set(list).size).toBe(15);
    expect(offered("Rainy 75")).toEqual(list);
    expect(offered("Oil King")).toEqual(["Oil King", ...list]);
    expect(initial.switch).toBe("Epomaker SK71");
    for (const name of list) {
      const { author, source, license } = recordings[name]!;
      for (const text of [name, author.split(",")[0], source, license[1]])
        expect(credits, name).toContain(text);
    }
  });
  it("builds the combined recordings from the takes in the manifest", () => {
    const names = {
      "epomaker-sk71": "Epomaker SK71",
      "miya-brown": "Varmilo Miya",
      "gmmk-gateron-red": "Gateron Red",
      "cherrymx-black-abs": "Cherry MX Black",
      "cherrymx-red-abs": "Cherry MX Red",
      "gateron-brown": "Gateron Brown",
      "ws-brown": "WS Brown",
      "cherrymx-blue-pbt": "Cherry MX Blue",
      "kailh-box-jade": "Kailh Box Jade",
      "custom-at2035": "Custom Keyboard",
      "keychron-k10-linear": "Keychron K10 Linear",
      "gateron-yellow-modified": "Gateron Yellow (modded)",
      "rainy-75": "Rainy 75",
    } as const;
    expect(sets.toSorted()).toEqual(Object.keys(names).toSorted());
    for (const [id, name] of Object.entries(names)) {
      const { wav, takes } = pack(id),
        r = recordings[name]!,
        file = readFileSync("public" + r.file);
      expect(r).toMatchObject(takes);
      expect(wav.length).toBe(file.length);
      let off = 0;
      for (let i = 44; i < wav.length; i += 2)
        off = Math.max(off, Math.abs(wav.readInt16LE(i) - file.readInt16LE(i)));
      expect(off).toBeLessThanOrEqual(1);
      expect(r.note).toMatch(/processed/);
    }
  });
  it("opens builds saved before plates and build quality existed", () => {
    const old: Record<string, unknown> = { ...initial };
    delete old.plate;
    delete old.quality;
    for (const finish of [
      "Matte Plastic",
      "Anodized Aluminum",
      "Brushed Metal",
    ])
      expect(configSchema.parse({ ...old, finish })).toEqual({
        ...initial,
        finish,
        plate: "Aluminum",
        quality: "Premium",
      });
    for (const finish of finishes)
      for (const plate of plates)
        for (const quality of qualities)
          expect(
            configSchema.safeParse({ ...old, finish, plate, quality }).success,
          ).toBe(true);
    expect(configSchema.safeParse({ ...old, plate: "Gold" }).success).toBe(
      false,
    );
    expect(new Set(finishes.map((f) => finishInfo[f][0])).size).toBe(
      finishes.length,
    );
  });
  it("keeps the simulated tone of case and plate subtle", () => {
    expect(materialTone("Matte Plastic", "Aluminum")).toEqual([0, 0, 0]);
    for (const finish of finishes)
      for (const plate of plates)
        for (const db of materialTone(finish, plate))
          expect(Math.abs(db)).toBeLessThanOrEqual(4.5);
  });
  it("ships twelve distinct official designs with readable legends", () => {
    expect(official.length).toBe(12);
    const names = [...official, ...presets].map((b) => b.name);
    expect(new Set(names).size).toBe(names.length);
    for (const key of ["main", "shell"] as const)
      expect(new Set(official.map((b) => b.config[key])).size).toBe(12);
    for (const key of ["finish", "plate", "quality", "size"] as const)
      expect(new Set(official.map((b) => b.config[key])).size).toBe(
        { finish: 6, plate: 5, quality: 3, size: 5 }[key],
      );
    const light = (hex: string) =>
      [0.2126, 0.7152, 0.0722].reduce((sum, k, i) => {
        const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
        return (
          sum + k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        );
      }, 0);
    for (const { name, config: c } of official) {
      expect(configSchema.parse(JSON.parse(JSON.stringify(c)))).toEqual(c);
      if (c.language === "Blank") continue;
      for (const k of boardFor(c.size).keys) {
        const [a, b] = [
          light(color(c, k)),
          light(c.inks[k.code] || c.legend),
        ].sort((x, y) => y - x);
        expect(
          (a + 0.05) / (b + 0.05),
          name + " " + k.code,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("keeps every design intact in a short link", () => {
    for (const { config } of [...official, ...presets]) {
      const c = configSchema.parse(config);
      expect(unpack(packLink(c))).toEqual({ ...c, art: {} });
      expect(designPath(c, "Name").length).toBeLessThan(2000);
    }
    // A link sent earlier must always open the same design.
    expect(readDesign("eyJzaXplIjoiNjAlIiwic2hlbGwiOiIjMTEyMjMzIn0")).toEqual({
      ...initial,
      switch: "Creamy Yellow",
      size: "60%",
      shell: "#112233",
    });
    for (const bad of ["", "%%%", "e30x", "eyJzaXplIjoiMSJ9", undefined])
      expect(readDesign(bad)).toBeUndefined();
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
