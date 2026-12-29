import { test, expect, type Page } from "@playwright/test";
import { offered, recordings } from "../lib/recordings";
import { initial } from "../lib/board";
import { randomUUID } from "node:crypto";
test("private build ownership, publication, copy, likes and results", async ({
  request,
  playwright,
  baseURL,
}) => {
  const peer = await playwright.request.newContext({ baseURL });
  const data = {
    name: "Test owner",
    email: randomUUID() + "@example.org",
    password: randomUUID(),
  };
  expect((await request.post("/api/register", { data })).ok()).toBeTruthy();
  expect(
    (
      await peer.post("/api/register", {
        data: { ...data, email: randomUUID() + "@example.org" },
      })
    ).ok(),
  ).toBeTruthy();
  const saved = await request.post("/api/builds", {
    data: { name: "Test", configuration: initial },
  });
  expect(saved.status()).toBe(200);
  const b = await saved.json(),
    path = "/api/builds/" + b.id;
  expect((await peer.get(path)).status()).toBe(404);
  expect(
    (await peer.patch(path, { data: { name: "Not mine" } })).status(),
  ).toBe(404);
  expect((await peer.delete(path, { data: {} })).status()).toBe(404);
  expect((await peer.post(path + "/copy", { data: {} })).status()).toBe(404);
  expect(
    (
      await request.patch(path, { data: { isPublic: true, name: "Published" } })
    ).ok(),
  ).toBeTruthy();
  const clone = await (await peer.post(path + "/copy", { data: {} })).json();
  expect(clone.id).not.toEqual(b.id);
  expect(clone.configuration).toEqual(initial);
  expect(
    (await (await peer.post(path + "/like", { data: { liked: true } })).json())
      .likes,
  ).toBe(1);
  expect((await peer.patch(path, { data: { name: "No" } })).status()).toBe(404);
  expect((await request.delete(path, { data: {} })).ok()).toBeTruthy();
  expect((await peer.get("/api/builds/" + clone.id)).ok()).toBeTruthy();
  const score = {
    wpm: 45,
    rawWpm: 46,
    accuracy: 97.8,
    mode: "15s · EN",
    duration: 15,
  };
  expect(
    (
      await request.post("/api/results", {
        data: { ...score, text: "ignored" },
      })
    ).status(),
  ).toBe(400);
  expect(
    (await request.post("/api/results", { data: score })).ok(),
  ).toBeTruthy();
  expect(await (await peer.get("/api/results")).json()).toEqual([]);
  await request.post("/api/logout", { data: {} });
  expect((await request.get("/api/results")).status()).toBe(401);
  expect((await request.post("/api/login", { data })).ok()).toBeTruthy();
  expect(await (await request.get("/api/results")).json()).toMatchObject([
    score,
  ]);
  await peer.dispose();
});
test("configurator, audio, typing and gallery", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      // Longer than a second means a recording, not the synthesized noise.
      if (this.buffer!.duration > 0.5) document.body.dataset.audio = "yes";
      return start.apply(this, args);
    };
  });
  await page.goto("/");
  const board = page.locator(".board canvas").first();
  await expect(board).toBeVisible();
  await page.waitForTimeout(1900);
  const image = async () => (await board.screenshot()).toString("base64");
  const before = await image();
  await page.mouse.move(950, 490);
  await page.mouse.down();
  await page.mouse.move(1050, 535, { steps: 8 });
  await page.mouse.up();
  await expect.poll(image).not.toBe(before);
  await page.locator(".dock").getByTitle("Matcha").click();
  await page.getByText("Start building").click();
  await page.getByText("Graphite", { exact: true }).click();
  await page.getByRole("button", { name: /Keycaps/ }).click();
  await page.getByLabel("Main keys").fill("#aaddff");
  await expect(board).toBeVisible();
  await page.waitForTimeout(1300);
  await board.click();
  await expect(page.locator(".colorField").first()).not.toHaveText(/Main keys/);
  await page.getByRole("button", { name: /Switches/ }).click();
  await page.getByRole("button", { name: /Topre Purple Hybrid/ }).click();
  await expect(page.locator("body")).toHaveAttribute("data-audio", "yes");
  await page.getByText("Exploded view").click();
  await expect(page.getByText("Acoustic foam")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "test-results/assembly.png" });
  await page.getByText("Assemble").click();
  const download = page.waitForEvent("download");
  await page.getByTitle("Export PNG").click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/png/);
  const stream = await file.createReadStream();
  let bytes = 0;
  for await (const block of stream) bytes += block.length;
  // An empty solid background compresses to a few kilobytes.
  expect(bytes).toBeGreaterThan(50000);
  await page.keyboard.press("Control+s");
  await page.getByLabel("Build name").fill("Skyline");
  await page
    .locator("dialog button[type=submit], dialog button.orange")
    .click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.reload();
  await expect(page.getByText("Graphite")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByText("Skyline")).toBeVisible();
  await page.getByRole("link", { name: "Typing Test" }).click();
  await page.getByText("15s", { exact: true }).click();
  const input = page.getByLabel("Type the words");
  await input.click();
  await page.keyboard.type("xxx");
  await page.keyboard.press("Backspace");
  await expect(input).toHaveValue("xx");
  await expect(page.getByText("Error heatmap")).toBeVisible({ timeout: 23000 });
  await expect(page.getByText("Personal best")).toBeVisible();
  await page.getByRole("link", { name: "Gallery" }).click();
  await page.getByPlaceholder("Search builds").fill("Matcha");
  await page.getByLabel("Open Matcha", { exact: true }).click();
  await expect(page.locator("dialog canvas")).toBeVisible();
  await page.getByText("Customize this build").click();
  await expect(page.getByLabel("Preset")).toHaveValue("Matcha");
  expect(errors).toEqual([]);
});
test("mobile navigation, save and fallback", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const fn = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string) {
        return type === "webgl2" ? null : fn.call(this, type);
      },
    });
  });
  await page.goto("/studio");
  await expect(page.locator(".fallback")).toBeVisible();
  await page.getByText("Save", { exact: true }).click();
  await page.getByText("Save build", { exact: true }).last().click();
  await expect(page.getByRole("status")).toBeVisible();
  for (const url of [
    "/",
    "/studio",
    "/typing-test",
    "/profile",
    "/gallery",
    "/sound-lab",
  ]) {
    await page.goto(url);
    await page.waitForTimeout(350);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      url,
    ).toBe(390);
  }
});
test("published profile, ownership and a Russian word test", async ({
  page,
}) => {
  const title = "Ink " + randomUUID().slice(0, 8);
  await page.goto("/profile");
  await page.getByText("Create account").click();
  await page.getByLabel("Name", { exact: true }).fill("Studio Tester");
  await page.getByLabel("Email").fill(randomUUID() + "@example.org");
  await page.getByLabel("Password").fill(randomUUID());
  await page.getByText("Register", { exact: true }).click();
  await expect(page.getByText("Sign out")).toBeVisible();
  await page.getByText("Open Studio").click();
  await page.getByLabel("Preset").selectOption("Midnight Blue");
  await page.getByText("Save", { exact: true }).click();
  await page.getByLabel("Build name").fill(title);
  await page.getByLabel("Publish to Gallery").check();
  await page.locator("dialog button.orange").click();
  await expect(page.getByRole("status")).toContainText("Saved");
  await page.getByRole("link", { name: "Gallery" }).click();
  await page.getByLabel("Like " + title).click();
  await expect(page.getByLabel("Like " + title)).toHaveText("1");
  await page.getByRole("link", { name: "Typing Test" }).click();
  await page.getByText("50 words", { exact: true }).click();
  await expect(page.locator(".words .word")).toHaveCount(50);
  await page.getByText("25 words", { exact: true }).click();
  await page.getByText("RU", { exact: true }).click();
  const words = page.locator(".words .word");
  await expect(words).toHaveCount(25);
  await expect(words.first()).toContainText(/[а-я]/);
  const original = (await words.allTextContents()).join("").trimEnd();
  const input = page.getByLabel("Type the words");
  await input.fill(original[0]);
  await page.waitForTimeout(2100);
  await input.fill(original);
  await expect(page.getByText("Error heatmap")).toBeVisible();
  await expect(page.locator(".stats")).toContainText("100%");
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.locator(".history")).toContainText("25 words · RU");
  await page.getByTitle("Rename").click();
  await page.locator("dialog input").fill("Ink edition");
  await page.locator("dialog .orange").click();
  await expect(page.getByText("Ink edition")).toBeVisible();
  await page.getByTitle("Duplicate").click();
  await expect(page.locator(".saved")).toHaveCount(2);
  await page.getByTitle("Unpublish").click();
  await expect(page.getByTitle("Publish", { exact: true })).toHaveCount(2);
  await page.getByTitle("Delete").first().click();
  await page.locator("dialog .orange").click();
  await expect(page.locator(".saved")).toHaveCount(1);
  await page.getByText("Sign out").click();
  await expect(page.getByText("Create account")).toBeVisible();
});
test("audio output, simultaneous keypresses and muted playback", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const method = AnalyserNode.prototype.getByteTimeDomainData;
    AnalyserNode.prototype.getByteTimeDomainData = function (samples) {
      method.call(this, samples);
      if (samples.some((sample) => Math.abs(sample - 128) > 1))
        document.body.dataset.wave = "yes";
    };
  });
  await page.goto("/sound-lab");
  const keyboard = page.locator(".board canvas");
  await expect(keyboard).toBeVisible();
  await page.getByRole("button", { name: /Gateron Yellow/ }).click();
  await expect(page.locator("body")).toHaveAttribute("data-wave", "yes");
  await page.waitForTimeout(1600);
  const snap = async () => (await keyboard.screenshot()).toString("base64");
  const start = await snap();
  await page.keyboard.down("a");
  await page.keyboard.down("d");
  await page.waitForTimeout(400);
  expect((await snap()) !== start).toBeTruthy();
  await page.keyboard.up("d");
  await page.keyboard.up("a");
  await page.waitForTimeout(500);
  await page.getByLabel("Mute sound").click();
  await page.evaluate(() => delete document.body.dataset.wave);
  await page.keyboard.press("k");
  await page.waitForTimeout(300);
  await expect(page.locator("body")).not.toHaveAttribute("data-wave", "yes");
});

test("rotating a settled board reuses GPU buffers and rendering stops at rest", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const counts = { draws: 0, updates: 0 };
    Object.assign(window, { renderCounts: counts });
    const proto = WebGL2RenderingContext.prototype;
    for (const [key, metric] of [
      ["drawElementsInstanced", "draws"],
      ["bufferSubData", "updates"],
    ] as const) {
      Reflect.set(
        proto,
        key,
        new Proxy(proto[key], {
          apply(original, ctx, args) {
            if (ctx.canvas.isConnected) counts[metric]++;
            return Reflect.apply(original, ctx, args);
          },
        }),
      );
    }
  });
  await page.goto("/studio");
  const canvas = page.locator(".board canvas");
  await expect(canvas).toBeVisible();
  const counts = () =>
    page.evaluate(
      () =>
        (
          window as Window & {
            renderCounts?: { draws: number; updates: number };
          }
        ).renderCounts!,
    );
  await expect.poll(async () => (await counts()).draws).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  const before = await counts();
  await canvas.hover({ position: { x: 30, y: 110 } });
  await page.mouse.down();
  await page.mouse.move(260, 300, { steps: 10 });
  await page.mouse.up();
  await expect
    .poll(async () => (await counts()).draws)
    .toBeGreaterThan(before.draws);
  expect((await counts()).updates).toBe(before.updates);
  await page.keyboard.press("a");
  await expect
    .poll(async () => (await counts()).updates)
    .toBeGreaterThan(before.updates);
  await expect
    .poll(async () => {
      const start = await counts();
      await page.waitForTimeout(300);
      return (await counts()).draws === start.draws;
    })
    .toBe(true);
});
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

test("the theme switch is only in the header and is remembered", async ({
  page,
}) => {
  const root = page.locator("html"),
    button = page.locator("header").getByRole("button", { name: "Dark mode" });
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/profile");
    await expect(page.getByRole("button", { name: "Dark mode" })).toHaveCount(
      1,
    );
    await button.click();
    await expect(root).toHaveAttribute("data-theme", "dark");
    await page.goto("/");
    await expect(root).toHaveAttribute("data-theme", "dark");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button.locator("svg:visible")).toHaveCount(1);
    await button.click();
    await expect(root).toHaveAttribute("data-theme", "light");
    // Studio has the widest header, with Save next to the icons.
    await page.goto("/studio");
    for (const item of await page.locator("header > div > :visible").all()) {
      const box = (await item.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
  }
});

test("a phone that allows sound only after a touch plays the keys", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 412, height: 839 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const starts: string[] = [];
    Object.assign(window, { starts });
    let touched = false;
    for (const type of ["touchend", "click"])
      addEventListener(
        type,
        () => {
          touched = true;
          setTimeout(() => (touched = false));
        },
        true,
      );
    const Native = AudioContext;
    window.AudioContext = class extends Native {
      constructor(options?: AudioContextOptions) {
        super(options);
        void this.suspend();
      }
      resume() {
        return touched ? super.resume() : new Promise<void>(() => {});
      }
    };
    for (const node of [AudioBufferSourceNode, OscillatorNode]) {
      const start = node.prototype.start;
      node.prototype.start = function (...args: number[]) {
        starts.push(this.context.state);
        return start.apply(this, args as [number?]);
      };
    }
  });
  const states = () =>
    page.evaluate(() => (window as unknown as { starts: string[] }).starts);
  await page.goto("/studio");
  const canvas = page.locator(".stage canvas").first();
  await expect(canvas).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(1500);
  const box = (await canvas.boundingBox())!;
  await expect(async () => {
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(300);
    expect((await states()).length).toBeGreaterThan(0);
  }).toPass({ timeout: 15000 });
  await page.goto("/typing-test");
  await page.locator(".typeBox").tap();
  await page.keyboard.type("the sound of small things", { delay: 90 });
  await expect.poll(async () => (await states()).length).toBeGreaterThan(20);
  // Nothing is queued while the sound is still locked.
  expect((await states()).every((s) => s === "running")).toBe(true);
  await context.close();
});

test("only recorded switches are offered and older builds keep theirs", async ({
  page,
}) => {
  const recorded = offered("Rainy 75");
  expect(recorded.length).toBe(15);
  const list = page.getByLabel(/^Switches ·/),
    names = () => list.locator("option").allTextContents();
  await page.goto("/sound-lab");
  await expect(list).toHaveValue("Epomaker SK71");
  expect(await names()).toEqual(recorded);
  // An untouched keyboard saved before the change gets the new first switch.
  const open = async (c: object) => {
    await page.evaluate(
      (c) =>
        localStorage.setItem(
          "clack-v1",
          JSON.stringify({ c, volume: 0.65, muted: false }),
        ),
      c,
    );
    await page.reload();
  };
  await open({ ...initial, switch: "Creamy Yellow" });
  await expect(list).toHaveValue("Epomaker SK71");
  await open({ ...initial, shell: "#123456", switch: "Oil King" });
  await expect(list).toHaveValue("Oil King");
  expect(await names()).toEqual(["Oil King", ...recorded]);
  await expect(page.locator(".simNote")).toContainText("Synthesized");
  // A keyboard that already uses the previous first switch keeps it.
  await open({ ...initial, switch: "Keychron K10 Linear" });
  await expect(list).toHaveValue("Keychron K10 Linear");
  await open({ ...initial, shell: "#123456", switch: "Oil King" });
  await list.selectOption("Rainy 75");
  expect(await names()).toEqual(recorded);
});

test("a phone on its side shows the board beside the text and settings", async ({
  page,
}) => {
  const box = async (selector: string) =>
    (await page.locator(selector).first().boundingBox())!;
  for (const [width, height] of [
    [667, 375],
    [750, 340],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator(".heroBoard canvas")).toBeVisible();
    await page.waitForTimeout(700);
    const hero = await box(".heroBoard");
    // The whole opening screen fits, with nothing important under the board.
    expect(hero.y + hero.height).toBeLessThanOrEqual(height + 1);
    for (const part of ["h1", ".calls p", ".dock .schemes > div"]) {
      const b = await box(part);
      expect(b.y).toBeGreaterThanOrEqual(56);
      expect(b.y + b.height).toBeLessThanOrEqual(height + 1);
    }
    const calls = await box(".calls"),
      dock = await box(".dock .schemes > div");
    expect(calls.y + calls.height).toBeLessThanOrEqual(dock.y + 1);
    await page.goto("/studio");
    await expect(page.locator(".stage canvas")).toBeVisible();
    const stage = await box(".stage"),
      panel = await box("aside");
    expect(stage.x + stage.width).toBeLessThanOrEqual(panel.x + 1);
    expect(stage.height).toBeGreaterThan(height - 60);
    expect((await box(".settings")).height).toBeGreaterThan(80);
  }
});

test("a slow device still plays the first press", async ({ page }) => {
  await page.addInitScript(() => {
    const Native = AudioContext;
    window.AudioContext = class extends Native {
      allowed = false;
      get state() {
        return this.allowed ? super.state : "suspended";
      }
      async resume() {
        await new Promise((done) => setTimeout(done, 1000));
        this.allowed = true;
        await super.resume();
      }
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer!.duration > 0.5 && this.context.state === "running")
        document.body.dataset.audio = "yes";
      return start.apply(this, args);
    };
  });
  const loaded = page.waitForResponse("**/sounds/*.wav");
  await page.goto("/sound-lab");
  await (await loaded).finished();
  await expect(page.locator(".board canvas")).toBeVisible();
  await page.waitForTimeout(1500);
  await page.keyboard.press("a");
  await expect(page.locator("body")).toHaveAttribute("data-audio", "yes", {
    timeout: 10000,
  });
});

test("the waveform shows a recording that loads slowly", async ({ page }) => {
  await page.addInitScript(() => {
    const method = AnalyserNode.prototype.getByteTimeDomainData;
    AnalyserNode.prototype.getByteTimeDomainData = function (samples) {
      method.call(this, samples);
      if (samples.some((sample) => Math.abs(sample - 128) > 1))
        document.body.dataset.wave = "yes";
    };
  });
  await page.route("**/rainy-75.wav", async (route) => {
    await new Promise((done) => setTimeout(done, 3500));
    await route.continue();
  });
  await page.goto("/sound-lab");
  await expect(page.locator(".board canvas")).toBeVisible();
  await page.getByRole("button", { name: /Rainy 75/ }).click();
  await expect(page.locator("body")).toHaveAttribute("data-wave", "yes", {
    timeout: 12000,
  });
});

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

test("all fifteen recordings play real pairs in fast typing", async ({
  page,
}) => {
  test.setTimeout(240000);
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
  for (const name of offered("Rainy 75")) {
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
    for (const [key, group] of [
      ["Space", r.space ?? r.key],
      ["Enter", r.enter ?? r.big ?? r.key],
      ["ShiftLeft", r.big ?? r.key],
    ] as const) {
      await sound.clear();
      await page.keyboard.down(key);
      for (let i = 0; i < 3; i++) await page.keyboard.down(key);
      const [press, ...more] = await sound.played();
      expect(more, name + key).toEqual([]);
      const take = group.find((t) => t[0] === press)!;
      expect(take, name + key).toBeDefined();
      await page.keyboard.up(key);
      expect(await sound.played(), name + key).toEqual(
        take.length === 2 ? [press] : [press, take[2]],
      );
    }
  }
  // No sound was stopped early, and every file was fetched once at most.
  expect(await sound.cut()).toEqual([]);
  expect(files.length).toBe(15);
  expect(new Set(files).size).toBe(15);
  expect(errors).toEqual([]);
});

test("a key waits for its recording instead of a synthesized stand-in", async ({
  page,
}) => {
  const sound = await watchTakes(page);
  let release = () => {};
  const hold = new Promise<void>((done) => (release = done));
  await page.route("**/rainy-75.wav", async (route) => {
    await hold;
    await route.continue();
  });
  await page.goto("/sound-lab");
  await expect(page.locator(".board canvas")).toBeVisible();
  await page.getByLabel(/^Switches ·/).selectOption("Rainy 75");
  await page.locator("h2").first().click();
  await page.keyboard.press("a");
  await page.keyboard.press("s");
  expect(await sound.played()).toEqual([]);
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

test("the knob and display fit the case and the knob sets the volume", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/studio");
  const board = page.locator(".stage .board"),
    canvas = board.locator("canvas");
  await expect(canvas).toBeVisible();
  await expect(board).toHaveAttribute("data-keys", "82");
  await page.getByRole("button", { name: "Details", exact: true }).click();
  await page.getByLabel("Rotary knob").check();
  await expect(board).toHaveAttribute("data-keys", "82");
  await page.getByLabel("LCD display").check();
  await expect(board).toHaveAttribute("data-keys", "80");
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(1500);
  const volume = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem("clack-v1") || "{}").volume,
    );
  const before = await volume(),
    box = (await canvas.boundingBox())!;
  // Search the upper right corner of the case for the knob.
  search: for (let y = 0.15; y < 0.45; y += 0.025)
    for (let x = 0.7; x < 0.98; x += 0.02) {
      await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
      await page.mouse.wheel(0, 100);
      if ((await volume()) !== before) break search;
    }
  expect(await volume()).toBeLessThan(before);
  await page.reload();
  await expect(board).toHaveAttribute("data-keys", "80");
  expect(errors).toEqual([]);
});
