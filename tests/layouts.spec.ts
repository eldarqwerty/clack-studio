import { test, expect } from "@playwright/test";
test("keyboard sizes, switch audition and local persistence", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/studio");
  const board = page.locator(".board").first();
  await expect(board).toHaveAttribute("data-size", "75%");
  await expect(board.locator("canvas")).toBeVisible();
  await page.waitForTimeout(1400);
  await page.screenshot({ path: "test-results/default.png" });
  for (const [size, count] of [
    ["60%", "61"],
    ["65%", "68"],
    ["80%", "87"],
    ["100%", "104"],
  ]) {
    await page.getByRole("button", { name: size, exact: true }).click();
    await expect(board).toHaveAttribute("data-keys", count);
    await page.waitForTimeout(1050);
    await expect(board.locator("canvas")).toBeVisible();
  }
  await page.screenshot({ path: "test-results/full.png" });
  await page.getByRole("button", { name: /Switches/ }).click();
  await page.getByRole("button", { name: "Creamy", exact: true }).click();
  await page.getByRole("button", { name: /Creamy Blue/ }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByLabel("Build name").fill("Pudding 104");
  await page.getByRole("button", { name: "Save build", exact: true }).click();
  await page.reload();
  await expect(board).toHaveAttribute("data-keys", "104");
  await page.getByRole("link", { name: "Sound Lab" }).click();
  await expect(
    page.getByRole("button", { name: "Creamy", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: /Creamy Blue/ }),
  ).toHaveAttribute("aria-pressed", "true");
  // Observe the short-lived playing state even if a software frame takes
  // longer than the sample itself. The live control must be visible.
  const sample = page.getByRole("button", { name: /Play sample/ });
  await sample.evaluate((button) => {
    const observer = new MutationObserver(() => {
      if (
        button.textContent?.includes("Stop sample") &&
        button.getClientRects().length
      ) {
        button.dataset.sawPlayback = "yes";
        observer.disconnect();
      }
    });
    observer.observe(button, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await sample.click();
  await expect(page.locator(".sampleBar button")).toHaveAttribute(
    "data-saw-playback",
    "yes",
  );
  await expect(page.getByRole("button", { name: /Play sample/ })).toBeVisible();
  await page.getByLabel("Sample style").selectOption("Fast");
  await page.getByLabel(/Switches · 14/).selectOption("Milky Yellow");
  await page.getByRole("button", { name: /Play sample/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/lab.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/studio");
  await page.getByRole("button", { name: "75%", exact: true }).click();
  await page.waitForTimeout(1250);
  await page.screenshot({ path: "test-results/phone.png" });
  expect(errors).toEqual([]);
});
