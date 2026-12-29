import { test, expect, APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { configSchema, initial, type Config } from "../lib/board";
import { recordings } from "../lib/recordings";
import { designPath } from "../lib/link";
import { dailyLimit, pageSize } from "../lib/gallery";
import { official } from "../lib/official";
// Matches ADMIN_EMAILS in playwright.config.ts.
const admin = "moderator@example.org";
async function register(request: APIRequestContext, name: string) {
  const data = {
    name,
    email: randomUUID() + "@example.org",
    password: randomUUID(),
  };
  const r = await request.post("/api/register", { data });
  expect(r.ok()).toBeTruthy();
  return data;
}
const listed = async (request: APIRequestContext, q: string) =>
  (await (await request.get("/api/gallery?q=" + q)).json()).items.map(
    (b: { id: string }) => b.id,
  );
test("gallery pages, filters and rejects unknown queries", async ({
  request,
}) => {
  const seen = new Set<string>();
  let next: number | null = 0,
    pages = 0;
  while (next !== null) {
    const page: { items: { id: string }[]; next: number | null } = await (
      await request.get("/api/gallery?skip=" + next)
    ).json();
    expect(page.items.length).toBeLessThanOrEqual(pageSize);
    for (const b of page.items) {
      expect(seen.has(b.id)).toBe(false);
      seen.add(b.id);
    }
    next = page.next;
    pages++;
  }
  expect(pages).toBeGreaterThan(1);
  for (const i of official.keys())
    expect(seen.has("official-" + (i + 1))).toBe(true);
  // Every design by CLACK plays a real recording.
  for (const skip of [0, pageSize, pageSize * 2]) {
    const own: { items: { name: string; configuration: Config }[] } = await (
      await request.get("/api/gallery?author=clack&skip=" + skip)
    ).json();
    expect(own.items.length).toBeGreaterThan(0);
    for (const b of own.items)
      expect(recordings[b.configuration.switch], b.name).toBeDefined();
  }
  const filtered = await (
    await request.get("/api/gallery?switch=Cherry+MX+Red&q=tide")
  ).json();
  expect(filtered.items.map((b: { name: string }) => b.name)).toEqual([
    "Tide Pool",
  ]);
  expect(filtered.items[0].user).toEqual({ name: "CLACK", official: true });
  for (const bad of ["skip=-1", "sort=Random", "switch=None"])
    expect((await request.get("/api/gallery?" + bad)).status()).toBe(400);
  for (const view of ["reported", "hidden"])
    expect((await request.get("/api/gallery?view=" + view)).status()).toBe(403);
});
test("publishing limit and protected names", async ({ request }) => {
  await register(request, "Limit tester");
  expect(
    (
      await request.patch("/api/me", { data: { name: "CLACK Official" } })
    ).status(),
  ).toBe(400);
  for (const [email, status] of [
    [admin, 409],
    ["Reserved@example.org", 403],
  ] as const)
    expect(
      (
        await request.post("/api/register", {
          data: { name: "Fake", email, password: randomUUID() },
        })
      ).status(),
    ).toBe(status);
  const publish = () =>
    request.post("/api/builds", {
      data: { name: "Limit", configuration: initial, isPublic: true },
    });
  const first = await (await publish()).json();
  for (let i = 1; i < dailyLimit; i++)
    expect((await publish()).ok()).toBe(true);
  expect((await publish()).status()).toBe(429);
  // Private saving still works, and so does showing an earlier build again.
  expect(
    (
      await request.post("/api/builds", {
        data: { name: "Private", configuration: initial },
      })
    ).ok(),
  ).toBe(true);
  for (const isPublic of [false, true])
    expect(
      (
        await request.patch("/api/builds/" + first.id, { data: { isPublic } })
      ).ok(),
    ).toBe(true);
  const mine = await (await request.get("/api/builds")).json();
  expect(mine.total).toBe(dailyLimit + 1);
});
test("reports reach the moderator, who can hide and restore a build", async ({
  request,
  playwright,
  baseURL,
}) => {
  const context = () => playwright.request.newContext({ baseURL });
  const [reader, moderator] = [await context(), await context()];
  const title = "Report-" + randomUUID().slice(0, 8);
  await register(request, "Author");
  await register(reader, "Reader");
  expect(
    (
      await moderator.post("/api/login", {
        data: { email: admin, password: "moderator-test-only" },
      })
    ).ok(),
  ).toBeTruthy();
  const b = await (
    await request.post("/api/builds", {
      data: { name: title, configuration: initial, isPublic: true },
    })
  ).json();
  const path = "/api/builds/" + b.id;
  expect((await reader.get("/api/gallery?view=reported")).status()).toBe(403);
  expect(
    (
      await reader.post(path + "/report", { data: { reason: "Nope" } })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post(path + "/report", { data: { reason: "Spam" } })
    ).status(),
  ).toBe(404);
  for (let i = 0; i < 2; i++)
    expect(
      (await reader.post(path + "/report", { data: { reason: "Spam" } })).ok(),
    ).toBeTruthy();
  const reported = await (
    await moderator.get("/api/gallery?view=reported&q=" + title)
  ).json();
  expect(reported.items[0].reports).toEqual(["Spam"]);
  expect(
    (await (await reader.get("/api/gallery?q=" + title)).json()).items[0]
      .reports,
  ).toEqual([]);
  for (const person of [reader, request])
    expect(
      (
        await person.post(path + "/review", { data: { hidden: true } })
      ).status(),
    ).toBe(403);
  expect(
    (await moderator.post(path + "/review", { data: { hidden: true } })).ok(),
  ).toBeTruthy();
  expect(await listed(reader, title)).toEqual([]);
  expect((await reader.get(path)).status()).toBe(404);
  expect((await reader.post(path + "/copy", { data: {} })).status()).toBe(404);
  // The author keeps the build, and publishing again does not undo the review.
  expect((await (await request.get(path)).json()).hidden).toBe(true);
  for (const isPublic of [false, true])
    await request.patch(path, { data: { isPublic } });
  expect(await listed(reader, title)).toEqual([]);
  await moderator.post(path + "/review", { data: { hidden: false } });
  expect(await listed(reader, title)).toEqual([b.id]);
  await reader.dispose();
  await moderator.dispose();
});
test("a guest design is published from Studio with a preview", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const title = "Crate " + randomUUID().slice(0, 8);
  await page.goto("/studio");
  await page.getByLabel("Preset").selectOption("Tangerine");
  await page.getByText("Save", { exact: true }).click();
  await page.getByLabel("Build name").fill("Before signing in");
  await page.locator("dialog button.orange").click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByLabel("Name", { exact: true }).fill("Mira");
  await page.getByLabel("Email").fill(randomUUID() + "@example.org");
  await page.getByLabel("Password").fill(randomUUID());
  await page.getByText("Register", { exact: true }).click();
  await page.getByLabel("Build name").fill(title);
  await page.getByLabel("Author name").fill("Mira K");
  const card = page.locator("dialog .card");
  await expect(card.locator(".preview")).toBeVisible();
  await expect(card).toContainText(title);
  await expect(card).toContainText("Mira K");
  await page.locator("dialog button.orange").click();
  await page.getByText("Open in Gallery").click();
  await expect(page.locator("dialog canvas")).toBeVisible();
  await page.getByLabel("Close").click();
  await expect(page.locator(".card")).toHaveCount(pageSize);
  await expect(page.locator(".card").first()).toContainText(title);
  await page.getByText("Load more").click();
  await expect
    .poll(() => page.locator(".card").count())
    .toBeGreaterThan(pageSize);
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByText("Add to your account").click();
  await expect(page.locator(".saved")).toHaveCount(2);
  await expect(page.getByText("only in this browser")).toHaveCount(0);
  await page.getByTitle("Unpublish").click();
  await expect(page.getByTitle("Unpublish")).toHaveCount(0);
  await page.getByRole("link", { name: "Gallery" }).click();
  await page.getByPlaceholder("Search builds").fill(title);
  await expect(page.getByText("No builds match these filters.")).toBeVisible();
  expect(errors).toEqual([]);
});
test("links show the keyboard to messengers and open the design", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const picture = async (html: string) => {
    const url = new URL(
      html
        .match(/property="og:image" content="([^"]+)"/)![1]
        .replaceAll("&amp;", "&"),
    );
    const r = await request.get(url.pathname + url.search);
    expect(r.headers()["content-type"]).toBe("image/png");
    return r.body();
  };
  const html = async (path: string) => (await request.get(path)).text();
  const usual = await picture(await html("/"));
  const { config, name } = official[0];
  const c = configSchema.parse(config);
  const path = designPath(c, name);
  const shared = await html(path);
  expect(shared).toContain(`<title>${name} | CLACK</title>`);
  expect((await picture(shared)).equals(usual)).toBe(false);
  // Broken links fall back to the usual picture instead of an error.
  expect((await picture(await html("/studio?d=%25%25"))).equals(usual)).toBe(
    true,
  );
  await register(request, "Link author");
  const title = "Link-" + randomUUID().slice(0, 8);
  const b = await (
    await request.post("/api/builds", {
      data: { name: title, configuration: c, isPublic: false },
    })
  ).json();
  expect(await html("/gallery?build=" + b.id)).not.toContain(title);
  expect(
    (await (await request.get("/og?build=" + b.id)).body()).equals(usual),
  ).toBe(true);
  expect(
    (
      await request.patch("/api/builds/" + b.id, { data: { isPublic: true } })
    ).ok(),
  ).toBeTruthy();
  const published = await html("/gallery?build=" + b.id);
  expect(published).toContain(`<title>${title} | CLACK</title>`);
  expect((await picture(published)).equals(usual)).toBe(false);
  const size = page.locator(".sizePicker button[aria-pressed='true']");
  await page.goto(path);
  await expect(size).toHaveText(c.size);
  await expect(page).toHaveURL(/\/studio$/);
  // The first kind of link kept the design after the # sign.
  const old = Buffer.from(
    JSON.stringify({ ...initial, size: "100%" }),
  ).toString("base64");
  await page.goto("/");
  await page.goto("/studio#design=" + old);
  await expect(size).toHaveText("100%");
});

test("an author page lists only the published builds of one person", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const name = "Ada " + randomUUID().slice(0, 8);
  await register(request, name);
  const add = async (title: string, isPublic: boolean) =>
    (
      await request.post("/api/builds", {
        data: { name: title, configuration: initial, isPublic },
      })
    ).json();
  const secret = await add("Secret board", false);
  const path = "/author/" + secret.author;
  // Nothing is published yet, so the page does not exist.
  expect((await request.get(path)).status()).toBe(404);
  expect((await request.get("/author/nobody")).status()).toBe(404);
  await add("First board", true);
  await add("Second board", true);
  const html = await (await request.get(path)).text();
  expect(html).toContain(`<title>${name} | CLACK</title>`);
  expect(html).toContain("2 keyboards by " + name);
  expect(html).not.toContain("Secret board");
  const og = "/og?author=" + secret.author;
  const picture = await request.get(og);
  expect(picture.headers()["content-type"]).toBe("image/png");
  expect(
    (await picture.body()).equals(await (await request.get("/og")).body()),
  ).toBe(false);
  const mine = await (await request.get("/api/builds")).json();
  expect([mine.total, mine.published]).toEqual([3, 2]);
  await page.goto("/gallery");
  await page.getByPlaceholder("Search builds").fill(name);
  await expect(page.locator(".card")).toHaveCount(2);
  await page.getByRole("link", { name }).first().click();
  await expect(page).toHaveURL(new RegExp(path + "$"));
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.locator(".card h4")).toHaveText([
    "Second board",
    "First board",
  ]);
  await expect(page.getByText("2 builds in the Gallery")).toBeVisible();
  // The official designs have a page too, longer than one screenful.
  await page.goto("/gallery");
  // The old synthesized sounds are no longer among the filters.
  await expect(
    page.getByLabel("Filter switches").locator("option"),
  ).toHaveCount(1 + Object.keys(recordings).length);
  await page.getByPlaceholder("Search builds").fill("Tide Pool");
  await expect(page.locator(".card")).toHaveCount(1);
  await page.getByRole("link", { name: "CLACK Official" }).click();
  await expect(page.locator(".card")).toHaveCount(pageSize);
  await expect(page.getByPlaceholder("Search builds")).toBeVisible();
  expect(errors).toEqual([]);
});
test("a changed password signs out the other devices", async ({
  page,
  request,
}) => {
  const { email, password } = await register(request, "Careful");
  const next = randomUUID();
  const change = (current: string, password: string) =>
    request.post("/api/me/password", { data: { current, password } });
  const me = async (from: APIRequestContext) =>
    (await (await from.get("/api/me")).json()).user;
  expect((await change("wrong password", next)).status()).toBe(403);
  expect((await change(password, "short")).status()).toBe(400);
  expect((await change(password, password)).status()).toBe(400);
  expect(
    (await page.request.post("/api/me/password", { data: {} })).status(),
  ).toBe(401);
  const signIn = async (password: string) => {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.locator("form button.orange").click();
  };
  await page.goto("/profile");
  await signIn(password);
  await page.getByRole("button", { name: "Change password" }).click();
  const dialog = page.locator("dialog");
  await dialog.getByLabel("Current password").fill("wrong password");
  await dialog.getByLabel("New password").fill(next);
  await dialog.locator("button.orange").click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "The current password is incorrect",
  );
  expect(await me(request)).not.toBeNull();
  await dialog.getByLabel("Current password").fill(password);
  await dialog.locator("button.orange").click();
  await expect(page.getByRole("status")).toHaveText("Password changed");
  await expect(dialog).toHaveCount(0);
  // This browser stays signed in, the other one does not.
  await page.reload();
  await expect(page.getByText("Sign out")).toBeVisible();
  expect(await me(request)).toBeNull();
  await page.getByText("Sign out").click();
  await signIn(password);
  await expect(page.getByText("Incorrect email or password")).toBeVisible();
  await signIn(next);
  await expect(page.getByText("Sign out")).toBeVisible();
});
