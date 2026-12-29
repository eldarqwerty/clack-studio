import { Build, Score, Config, configSchema } from "./board";
import { Page } from "./gallery";
import { designPath, readName, unpack } from "./link";
import { api, useStore } from "./store";
export function localList<T>(key: string): T[] {
  try {
    const items = JSON.parse(localStorage.getItem("clack-" + key) || "[]");
    if (key === "builds")
      for (const item of items)
        item.configuration = configSchema.parse(item.configuration);
    return items;
  } catch {
    return [];
  }
}
export function writeList<T>(key: string, items: T[]) {
  localStorage.setItem("clack-" + key, JSON.stringify(items));
}
export async function saveBuild(
  name: string,
  configuration: Config,
  id = "",
  isPublic?: boolean,
): Promise<Build> {
  const { user } = useStore.getState();
  const data = { name, configuration, isPublic };
  if (user)
    return api<Build>(
      "builds" + (id && !id.startsWith("local-") ? "/" + id : ""),
      id && !id.startsWith("local-") ? "PATCH" : "POST",
      data,
    );
  const item = {
    ...data,
    id: id.startsWith("local-") ? id : "local-" + crypto.randomUUID(),
    user: { name: "Guest", official: false },
    likes: 0,
    liked: false,
    isPublic: false,
  };
  writeList("builds", [
    item,
    ...localList<Build>("builds").filter((b) => b.id !== item.id),
  ]);
  return item;
}
export async function listBuilds(atLeast = 1) {
  if (!useStore.getState().user) {
    const items = localList<Build>("builds");
    return { items, total: items.length, published: 0 };
  }
  const items: Build[] = [];
  let next: number | null = 0,
    total = 0,
    published = 0;
  while (next !== null && items.length < atLeast) {
    const page: Page & { total: number; published: number } = await api(
      "builds?skip=" + next,
    );
    items.push(...page.items);
    next = page.next;
    total = page.total;
    published = page.published;
  }
  return { items, total, published };
}
// Copies the builds made before signing in to the account. Each one leaves the
// browser only after the server has accepted it.
export async function adoptBuilds() {
  for (const b of localList<Build>("builds").reverse()) {
    await saveBuild(b.name, b.configuration);
    writeList(
      "builds",
      localList<Build>("builds").filter((item) => item.id !== b.id),
    );
  }
}
export async function removeBuild(b: Build) {
  if (b.id.startsWith("local-"))
    writeList(
      "builds",
      localList<Build>("builds").filter((t) => t.id !== b.id),
    );
  else await api("builds/" + b.id, "DELETE");
  if (useStore.getState().id === b.id)
    useStore.setState({ id: "", live: false });
}
export function scores() {
  return useStore.getState().user
    ? api<Score[]>("results")
    : Promise.resolve(localList<Score>("results"));
}
export function record(score: Omit<Score, "createdAt">) {
  if (useStore.getState().user) return api("results", "POST", score);
  writeList("results", [
    { ...score, createdAt: new Date().toISOString() },
    ...localList<Score>("results"),
  ]);
}
export const share = (c: Config, name: string) =>
  location.origin + designPath(c, name);
export function readShare() {
  const query = new URLSearchParams(location.search),
    // Links made before the design moved into the query keep working.
    old = location.hash.startsWith("#design=");
  if (!old && !query.has("d")) return;
  try {
    const c = old
      ? configSchema.parse(
          JSON.parse(
            new TextDecoder().decode(
              Uint8Array.from(atob(location.hash.slice(8)), (ch) =>
                ch.charCodeAt(0),
              ),
            ),
          ),
        )
      : unpack(query.get("d")!);
    useStore
      .getState()
      .load(c, (!old && readName(query.get("n"))) || "Shared Model 01");
  } catch {
    useStore.getState().toast("Invalid design link");
  }
  history.replaceState(null, "", location.pathname);
}
export async function copyLink(link: string) {
  const { toast } = useStore.getState();
  try {
    await navigator.clipboard.writeText(link);
    toast("Link copied");
  } catch {
    toast("Unable to copy the link");
  }
}
