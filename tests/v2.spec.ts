import { test, expect } from "@playwright/test";

test("the pinned assembly stays above Switches in both scroll directions", async ({
  page,
}) => {
  for (const [width, height] of [
    [1420, 860],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.locator(".pin canvas")).toBeVisible();
    for (const offset of [110, 0, -160, 110, 480]) {
      const result = await page.evaluate((n) => {
        const section = document.querySelector(".soundStory")!;
        scrollTo({
          top: section.getBoundingClientRect().top + scrollY - n,
          behavior: "instant",
        });
        return {
          bottom: document.querySelector(".pin")!.getBoundingClientRect()
            .bottom,
          top: section.getBoundingClientRect().top,
        };
      }, offset);
      expect(result.bottom).toBeLessThanOrEqual(result.top + 1);
    }
  }
});
test("ASMR playback, immersive controls and settings", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/asmr");
  await expect(page.locator(".listenBoard canvas")).toBeVisible();
  await page.evaluate(() => {
    document.body.dataset.hits = "0";
    window.addEventListener(
      "clack",
      () =>
        (document.body.dataset.hits = String(
          Number(document.body.dataset.hits) + 1,
        )),
    );
  });
  await page.getByLabel("Camera").selectOption("Static");
  await page.getByLabel("Pattern").selectOption("Spacebar ASMR");
  await expect(page.getByLabel("Rain volume")).toBeVisible();
  await page.getByLabel("Ambience").selectOption("Ocean Waves");
  const levels = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("clack-session")!));
  const before = await levels();
  await page.getByLabel("Ocean volume").fill("0.75");
  await expect
    .poll(levels)
    .toEqual({ ...before, ambient: "Ocean Waves", ambientLevel: 0.75 });
  // The typing can be made louder than recorded, right from the main bar.
  await page.getByLabel("Typing volume").fill("1.6");
  await expect.poll(async () => (await levels()).keyboard).toBe(1.6);
  await page.getByLabel("Sleep timer").selectOption("5");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect
    .poll(() => page.locator("body").getAttribute("data-hits").then(Number))
    .toBeGreaterThan(3);
  await page.getByLabel("Camera").selectOption("Top Down");
  await page.getByLabel("Lighting").selectOption("Midnight");
  await page.getByLabel("Mixer").click();
  await expect(page.getByLabel("Spacebar Volume")).toBeVisible();
  await page.getByLabel("Immersive mode").click();
  await expect(page.locator(".miniBar")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Pause" }).click();
  await page.reload();
  await expect(page.getByLabel("Pattern")).toHaveValue("Spacebar ASMR");
  await expect(page.getByLabel("Lighting")).toHaveValue("Midnight");
  await expect(page.getByLabel("Typing volume")).toHaveValue("1.6");
  expect(errors).toEqual([]);
});
test("Studio renders glass, hardware, engraving and optimized image uploads", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 700));
  });
  await page.goto("/studio");
  await expect(page.locator(".board canvas")).toBeVisible();
  for (const name of ["Crystal Ice", "Tokyo Midnight", "Carbon Gold"]) {
    await page.getByLabel("Preset").selectOption(name);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: "test-results/" + name + ".png" });
    if (name === "Carbon Gold") {
      const state = () =>
        page.evaluate(() => JSON.parse(localStorage.getItem("clack-v1")!));
      const volume = (await state()).volume;
      await page.mouse.move(881, 336);
      await page.mouse.wheel(0, 80);
      await expect
        .poll(async () => (await state()).volume)
        .toBeLessThan(volume);
      await page.mouse.click(881, 336);
      await expect.poll(async () => (await state()).muted).toBe(true);
    }
    await expect(page.locator(".board canvas")).toBeVisible();
  }
  await page.getByRole("button", { name: /Keycaps/ }).click();
  await page.getByText("Engraving", { exact: true }).click();
  await page.getByLabel("Language").selectOption("EN / RU");
  await page.getByText("Key artwork").click();
  await page.getByLabel("Escape image").setInputFiles("docs/mobile.png");
  await expect(page.getByText("Remove image")).toBeVisible();
  await page.getByRole("button", { name: /Details/ }).click();
  await page.getByLabel("Display mode").selectOption("Pixel Cat");
  await page.getByLabel("Knob finish").selectOption("Orange");
  await page.reload();
  await page.getByRole("button", { name: /Details/ }).click();
  await expect(page.getByLabel("Knob finish")).toHaveValue("Orange");
  await expect(page.getByLabel("Display mode")).toHaveValue("Pixel Cat");
  expect(errors).toEqual([]);
});
test("case, plate and build quality change the board and survive a reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 700));
  });
  await page.goto("/studio");
  const canvas = page.locator(".board canvas");
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(1200);
  const image = async () => (await canvas.screenshot()).toString("base64");
  let last = await image();
  const pressed = (name: RegExp | string) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  for (const name of [
    /^Polycarbonate Frosted/,
    /^Acrylic/,
    /^Wood/,
    "Basic",
    "Custom",
  ]) {
    await pressed(name).click();
    await expect(pressed(name)).toHaveAttribute("aria-pressed", "true");
    await expect.poll(image).not.toBe(last);
    await page.waitForTimeout(500);
    last = await image();
  }
  await expect(page.getByText(/wide polished chamfers/)).toBeVisible();
  await expect(page.getByText(/This is a simulation/)).toBeVisible();
  await pressed(/^Brass/).click();
  await page.getByRole("button", { name: "Exploded view" }).click();
  await page.waitForTimeout(800);
  await page.reload();
  for (const name of [/^Wood/, "Custom", /^Brass/])
    await expect(pressed(name)).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("the typing test forgives Caps Lock, the layout and a missed letter", async ({
  page,
}) => {
  const en = "qwertyuiop[]asdfghjkl;'zxcvbnm,.",
    ru = "йцукенгшщзхъфывапролджэячсмитьбю";
  const swap = (s: string, from: string, to: string) =>
    [...s].map((c) => to[from.indexOf(c)] ?? c).join("");
  const right = page.locator(".words .correct"),
    wrong = page.locator(".words .wrong");
  const start = async (lang: string) => {
    await page.goto("/typing-test");
    if (lang === "RU") await page.getByRole("button", { name: "RU" }).click();
    await expect(page.locator(".words")).toContainText(
      lang === "RU" ? /[а-я]/ : /[a-z]/,
    );
    await page.getByLabel("Type the words").focus();
    return (await page.locator(".words").textContent())!.slice(0, 40).trim();
  };
  const type = async (s: string) => {
    for (const ch of s) await page.keyboard.insertText(ch);
  };
  for (const [lang, change] of [
    ["EN", (s: string) => s.toUpperCase()],
    ["EN", (s: string) => swap(s, en, ru)],
    ["RU", (s: string) => swap(s, ru, en)],
  ] as const) {
    const text = await start(lang);
    await type(change(text));
    await expect(right).toHaveCount(text.length);
    await expect(wrong).toHaveCount(0);
  }
  // Leaving the last letter out of the first word spoils only that letter.
  const text = await start("EN"),
    end = text.indexOf(" ");
  await type(text.slice(0, end - 1) + text.slice(end));
  await expect(wrong).toHaveCount(1);
  await expect(right).toHaveCount(text.length - 1);
  // A letter too many waits for Space and moves nothing.
  const again = await start("EN"),
    stop = again.indexOf(" ");
  await type(again.slice(0, stop) + "x");
  await expect(page.locator(".typeBox")).toHaveClass(/extra/);
  await type(again.slice(stop));
  await expect(page.locator(".typeBox")).not.toHaveClass(/extra/);
  await expect(right).toHaveCount(again.length);
  await expect(wrong).toHaveCount(0);
});

test("the ASMR close-up never cuts the board off at the sides", async ({
  page,
}) => {
  // The camera swings for 50 seconds. A faster page clock shows it all sooner.
  await page.addInitScript(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() * 6;
  });
  await page.goto("/asmr");
  await expect(page.locator(".listenBoard canvas")).toBeVisible();
  await page.getByLabel("Camera").selectOption("Macro Keycaps");
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>(
        ".listenBoard canvas",
      )!,
      small = document.createElement("canvas"),
      pen = small.getContext("2d", { willReadFrequently: true })!;
    small.width = 300;
    small.height = 100;
    // The columns that the solid board, not its soft shadow, reaches.
    let left = 300,
      right = 0;
    for (const end = Date.now() + 9000; Date.now() < end;) {
      pen.clearRect(0, 0, 300, 100);
      pen.drawImage(canvas, 0, 0, 300, 100);
      const { data } = pen.getImageData(0, 0, 300, 100);
      for (let i = 3; i < data.length; i += 4)
        if (data[i] > 235) {
          const x = ((i - 3) / 4) % 300;
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      await new Promise((done) => setTimeout(done, 120));
    }
    return { left, right };
  });
  expect(seen.left).toBeGreaterThan(0);
  expect(seen.right).toBeLessThan(299);
  expect(seen.right - seen.left).toBeGreaterThan(150);
});
