import { test, expect, type Page } from "@playwright/test";
import { offered, recordings } from "../lib/recordings";
import { initial, type Switch } from "../lib/board";

test("recorded switches load on demand and fall back to synthesis", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    const counts = { recorded: 0, synth: 0 };
    Object.assign(window, { counts });
    AudioBufferSourceNode.prototype.start = function (...args) {
      counts[this.buffer!.duration > 0.5 ? "recorded" : "synth"]++;
      return start.apply(this, args);
    };
  });
  const counts = () =>
    page.evaluate(
      () =>
        (window as unknown as { counts: { recorded: number; synth: number } })
          .counts,
    );
  const files: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith(".wav")) files.push(new URL(r.url()).pathname);
  });
  await page.goto("/sound-lab");
  await expect(page.locator(".board canvas")).toBeVisible();
  // Only the switch in use is loaded.
  const first = "/sounds/epomaker-sk71.wav";
  await expect.poll(() => files).toEqual([first]);
  await page.getByRole("button", { name: /EG Oreo/ }).click();
  await expect.poll(async () => (await counts()).recorded).toBe(2);
  await page.keyboard.press("Space");
  await expect.poll(async () => (await counts()).recorded).toBe(4);
  expect((await counts()).synth).toBe(0);
  expect(files).toEqual([first, "/sounds/eg-oreo.wav"]);
  await expect(page.getByText("Real recording.")).toBeVisible();
  await page.route("**/sounds/*.wav", (route) => route.abort());
  await page.getByRole("button", { name: /Topre Purple Hybrid/ }).click();
  await expect(page.getByText(/Recording unavailable/)).toBeVisible();
  await expect.poll(async () => (await counts()).synth).toBeGreaterThan(0);
  expect((await counts()).recorded).toBe(4);
});

for (const [name, file, author, whole] of [
  ["Keychron K10 Linear", "keychron-k10-linear", "Sadiquecat", true],
  ["Gateron Yellow (modded)", "gateron-yellow-modified", "zrrion", false],
  ["Rainy 75", "rainy-75", "Techrul", false],
] as const)
  test(
    name + " alternates takes, credits the author and has a fallback",
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript(() => {
        const start = AudioBufferSourceNode.prototype.start;
        const takes: number[] = [];
        Object.assign(window, { takes });
        // The synthesized voice plays a short noise buffer instead: -1.
        AudioBufferSourceNode.prototype.start = function (
          when,
          offset,
          length,
        ) {
          takes.push(
            this.buffer!.duration > 0.5 ? Math.round(offset! * 48000) : -1,
          );
          return start.call(this, when, offset, length);
        };
      });
      const takes = () =>
        page.evaluate(() => (window as unknown as { takes: number[] }).takes);
      const clear = () =>
        page.evaluate(() => {
          (window as unknown as { takes: number[] }).takes.length = 0;
        });
      const r = recordings[name]!;
      expect(r.file).toBe("/sounds/" + file + ".wav");
      await page.goto("/sound-lab");
      await expect(page.locator(".board canvas")).toBeVisible();
      const button = page.locator(".switches button", { hasText: name });
      await button.click();
      await expect.poll(async () => (await takes()).length).toBe(2);
      await expect(page.locator(".simNote")).toContainText(author);
      await expect(page.locator(".simNote")).toContainText("processed");
      // Fast typing with overlapping keys.
      await clear();
      const keys = [..."qwertyuiopasdfghjklzxcvbnm"];
      for (const [i, key] of keys.entries()) {
        await page.keyboard.down(key);
        if (i) await page.keyboard.up(keys[i - 1]);
      }
      await page.keyboard.up("m");
      const played = await takes();
      expect(played.length).toBe(keys.length * 2);
      const presses = played.filter((v) => r.key.some((t) => t[0] === v)),
        lifts = played.filter((v) => r.key.some((t) => t[2] === v));
      expect(presses.length).toBe(keys.length);
      expect(new Set(presses).size).toBeGreaterThan(1);
      presses.forEach((v, i) => {
        if (i) expect(v).not.toBe(presses[i - 1]);
        expect(lifts[i]).toBe(r.key.find((t) => t[0] === v)![2]);
      });
      for (const [key, group] of [
        ["Space", r.space!],
        ["Enter", r.enter ?? r.big!],
      ] as const) {
        await clear();
        await page.keyboard.down(key);
        const [press] = await takes();
        const used = group.find((t) => t[0] === press)!;
        expect(used).toBeDefined();
        await page.keyboard.up(key);
        expect(await takes()).toEqual(whole ? [press] : [press, used[2]]);
      }
      // Without the file the same keys play the synthesized voice.
      await page.route("**/sounds/*.wav", (route) => route.abort());
      await page.reload();
      await expect(page.getByText(/Recording unavailable/)).toBeVisible();
      await page.keyboard.press("a");
      await page.keyboard.press("Space");
      const synth = await takes();
      expect(synth.length).toBeGreaterThan(0);
      expect(new Set(synth)).toEqual(new Set([-1]));
      expect(errors).toEqual([]);
    },
  );

// Remembers where each sound starts in its file. The synthesized voice: -1.
async function watchTakes(page: Page) {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start,
      stop = AudioScheduledSourceNode.prototype.stop;
    const played: number[] = [],
      cut: number[] = [];
    Object.assign(window, { played, cut });
    AudioBufferSourceNode.prototype.start = function (when, offset, length) {
      played.push(
        this.buffer!.duration > 0.5 ? Math.round(offset! * 48000) : -1,
      );
      return start.call(this, when, offset, length);
    };
    AudioScheduledSourceNode.prototype.stop = function (when) {
      cut.push(1);
      return stop.call(this, when);
    };
  });
  const read = (name: "played" | "cut") =>
    page.evaluate(
      (name) => (window as unknown as Record<string, number[]>)[name],
      name,
    );
  return {
    played: () => read("played"),
    cut: () => read("cut"),
    clear: () =>
      page.evaluate(() => {
        (window as unknown as { played: number[] }).played.length = 0;
      }),
  };
}

// Three groups, so that a slow machine finishes each of them in time.
const all = offered("Rainy 75");
test("fifteen recordings are offered", () => {
  expect(all.length).toBe(15);
  expect(new Set(all.map((name) => recordings[name]!.file)).size).toBe(15);
});
for (const group of [all.slice(0, 5), all.slice(5, 10), all.slice(10)])
  test(
    group.join(", ") + " play real pairs in fast typing",
    async ({ page }) => {
      const errors: string[] = [],
        files: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (r.url().endsWith(".wav")) files.push(new URL(r.url()).pathname);
      });
      const sound = await watchTakes(page);
      await page.goto("/sound-lab");
      await expect(page.locator(".board canvas")).toBeVisible();
      await expect(page.getByLabel("Switches · 15")).toBeVisible();
      for (const name of group) {
        const r = recordings[name]!;
        await sound.clear();
        await page
          .locator(".switches button")
          .filter({ has: page.getByText(name, { exact: true }) })
          .click();
        await expect.poll(async () => (await sound.played()).length).toBe(2);
        await expect(page.locator(".simNote")).toContainText(r.author);
        await expect(page.locator(".simNote")).toContainText(r.license[0]);
        await sound.clear();
        const keys = [..."qwertyuiopasdfgh"];
        for (const [i, key] of keys.entries()) {
          await page.keyboard.down(key);
          if (i) await page.keyboard.up(keys[i - 1]);
        }
        await page.keyboard.up("h");
        const played = await sound.played(),
          presses = played.filter((v) => r.key.some((t) => t[0] === v)),
          lifts = played.filter((v) => r.key.some((t) => t[2] === v));
        expect(played.length, name).toBe(32);
        expect(presses.length, name).toBe(16);
        presses.forEach((v, i) => {
          if (i) expect(v, name).not.toBe(presses[i - 1]);
          expect(lifts[i], name).toBe(r.key.find((t) => t[0] === v)![2]);
        });
        // A held key sounds once, and its release waits for the finger.
        for (const [key, takes] of [
          ["Space", r.space ?? r.key],
          ["Enter", r.enter ?? r.big ?? r.key],
          ["ShiftLeft", r.big ?? r.key],
        ] as const) {
          await sound.clear();
          await page.keyboard.down(key);
          for (let i = 0; i < 3; i++) await page.keyboard.down(key);
          const [press, ...more] = await sound.played();
          expect(more, name + key).toEqual([]);
          const take = takes.find((t) => t[0] === press)!;
          expect(take, name + key).toBeDefined();
          await page.keyboard.up(key);
          expect(await sound.played(), name + key).toEqual(
            take.length === 2 ? [press] : [press, take[2]],
          );
        }
      }
      // No sound was stopped early, and every file was fetched once at most.
      expect(await sound.cut()).toEqual([]);
      const wanted = [initial.switch, ...group].map((n) => recordings[n]!.file);
      expect(files.length).toBe(new Set(files).size);
      expect(new Set(files)).toEqual(new Set(wanted));
      expect(errors).toEqual([]);
    },
  );

test("a key waits for its recording instead of a synthesized stand-in", async ({
  page,
}) => {
  const sound = await watchTakes(page);
  // The site waits up to 2.5 seconds. Its clock stands still for the first
  // presses, because a slow machine may need longer than that for them.
  await page.addInitScript(() => {
    const now = performance.now.bind(performance);
    let still: number | undefined;
    performance.now = () => still ?? now();
    Object.assign(window, {
      hold: (on: boolean) => (still = on ? now() : undefined),
    });
  });
  const clock = (on: boolean) =>
    page.evaluate(
      (on) =>
        void (window as unknown as { hold: (on: boolean) => void }).hold(on),
      on,
    );
  let release = () => {};
  const hold = new Promise<void>((done) => (release = done));
  await page.route("**/rainy-75.wav", async (route) => {
    await hold;
    await route.continue();
  });
  await page.goto("/sound-lab");
  await expect(page.locator(".board canvas")).toBeVisible();
  await clock(true);
  await page.getByLabel(/^Switches ·/).selectOption("Rainy 75");
  await page.locator("h2").first().click();
  await page.keyboard.press("a");
  await page.keyboard.press("s");
  expect(await sound.played()).toEqual([]);
  await clock(false);
  // On a very slow connection the synthesized voice takes over.
  await page.waitForTimeout(2700);
  await page.keyboard.press("d");
  const early = await sound.played();
  expect(early.length).toBeGreaterThan(0);
  expect(new Set(early)).toEqual(new Set([-1]));
  release();
  await expect
    .poll(async () => {
      await sound.clear();
      await page.keyboard.press("f");
      return (await sound.played()).filter((v) => v >= 0).length;
    })
    .toBe(2);
});

test("two sounds are compared with one key while typing", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const sound = await watchTakes(page);
  await page.goto("/sound-lab");
  await expect(page.locator(".board canvas")).toBeVisible();
  await page.getByRole("button", { name: "Compare two sounds" }).click();
  const box = page.getByRole("region", { name: "Compare two sounds" }),
    cards = box.locator(".pair button[aria-pressed]"),
    active = box.locator(".pair button[aria-pressed='true'] b"),
    chosen = page.getByLabel(/^Switches ·/);
  await expect(cards.locator("b")).toHaveText([
    "Epomaker SK71",
    "Kailh Box Jade",
  ]);
  const from = async (name: Switch) => {
    const r = recordings[name]!;
    await expect(active).toHaveText(name);
    await expect(chosen).toHaveValue(name);
    await sound.clear();
    await page.keyboard.press("a");
    const [press] = await sound.played();
    expect(
      r.key.some((t) => t[0] === press),
      name,
    ).toBe(true);
  };
  await from("Epomaker SK71");
  // The arrow plays the other keyboard at once and is not typed itself.
  await sound.clear();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await sound.played()).length).toBe(2);
  await from("Kailh Box Jade");
  await page.keyboard.press("ArrowLeft");
  await from("Epomaker SK71");
  await box.getByRole("button", { name: "Switch sound" }).click();
  await from("Kailh Box Jade");
  // The list replaces the highlighted sound and keeps the other one.
  await chosen.selectOption("Cherry MX Red");
  await expect(cards.locator("b")).toHaveText([
    "Epomaker SK71",
    "Cherry MX Red",
  ]);
  // Choosing the other one goes over to it.
  await chosen.selectOption("Epomaker SK71");
  await expect(cards.locator("b")).toHaveText([
    "Epomaker SK71",
    "Cherry MX Red",
  ]);
  await expect(active).toHaveText("Epomaker SK71");
  await chosen.blur();
  // A sample plays on through the change.
  await page.getByLabel("Sample style").selectOption("Slow");
  await page.getByText("Play sample").click();
  await page.keyboard.press("ArrowRight");
  await expect(active).toHaveText("Cherry MX Red");
  await expect(page.getByText("Stop sample")).toBeVisible();
  await page.getByText("Stop sample").click();
  await box.getByLabel("Stop comparing").click();
  await expect(box).toHaveCount(0);
  await expect(chosen).toHaveValue("Cherry MX Red");
  expect(errors).toEqual([]);
});

test("a build open in the Gallery plays its own switch", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const sound = await watchTakes(page);
  // The visitor's own keyboard: another switch and no number pad.
  const own = { ...initial, size: "60%", switch: "Cherry MX Black" };
  await page.addInitScript((c) => {
    if (!localStorage.getItem("clack-v1"))
      localStorage.setItem(
        "clack-v1",
        JSON.stringify({ c, volume: 0.65, muted: false }),
      );
  }, own);
  await page.goto("/gallery");
  await expect(page.locator(".card").first()).toBeVisible();
  // The list has no keyboard to type on, so it stays silent.
  await page.keyboard.press("a");
  await page.waitForTimeout(300);
  expect(await sound.played()).toEqual([]);
  const files: string[] = [];
  page.on("requestfinished", (r) => files.push(new URL(r.url()).pathname));
  const dialog = page.locator("dialog");
  for (const [title, type] of [
    ["Machine Shop", "Cherry MX Blue"],
    ["Bookkeeper", "Varmilo Miya"],
  ] as const) {
    const r = recordings[type]!;
    await page.getByRole("button", { name: "Open " + title }).click();
    await expect(dialog.locator("canvas")).toBeVisible();
    await expect(dialog).toContainText(type);
    await expect.poll(() => files).toContain(r.file);
    await expect
      .poll(async () => {
        await sound.clear();
        await page.keyboard.press("a");
        return sound.played();
      })
      .toHaveLength(2);
    // Space is typed as well: it neither closes the build nor scrolls.
    for (const [key, group] of [
      ["a", r.key],
      ["Numpad5", r.key],
      ["Space", r.space ?? r.key],
    ] as const) {
      await sound.clear();
      await page.keyboard.press(key);
      const [press] = await sound.played();
      expect(
        group.some((t) => t[0] === press),
        title + " " + key,
      ).toBe(true);
    }
    // A click in the middle of the U key plays the same sound. A slow machine
    // draws the board seconds after the dialog opens; until then there is no
    // key to hit.
    await expect
      .poll(async () => {
        await sound.clear();
        const box = (await dialog.locator("canvas").boundingBox())!;
        await page.mouse.click(
          box.x + box.width * 0.375,
          box.y + box.height * 0.52,
        );
        return sound.played();
      })
      .toHaveLength(2);
    const [press] = await sound.played();
    expect(
      [r.key, r.space ?? [], r.big ?? [], r.enter ?? []]
        .flat()
        .some((t) => t[0] === press),
      title,
    ).toBe(true);
    await page.getByLabel("Close").click();
    await expect(dialog).toHaveCount(0);
  }
  // Looking around changes nothing in the visitor's own design.
  await page.getByRole("link", { name: "Sound Lab" }).click();
  await expect(page.getByLabel(/^Switches ·/)).toHaveValue("Cherry MX Black");
  expect(errors).toEqual([]);
});
