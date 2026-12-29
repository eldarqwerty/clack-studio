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
