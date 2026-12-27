import { Build, Score, Config, configSchema } from "./board";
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
export async function removeBuild(b: Build) {
  if (b.id.startsWith("local-"))
    writeList(
      "builds",
      localList<Build>("builds").filter((t) => t.id !== b.id),
    );
  else await api("builds/" + b.id, "DELETE");
  if (useStore.getState().id === b.id) useStore.setState({ id: "" });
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
export function share(c: Config) {
  return (
    location.origin +
    "/studio#design=" +
    btoa(
      String.fromCharCode(
        ...new TextEncoder().encode(JSON.stringify({ ...c, art: {} })),
      ),
    )
  );
}
export function readShare() {
  if (!location.hash.startsWith("#design=")) return;
  try {
    const c = configSchema.parse(
      JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(atob(location.hash.slice(8)), (ch) =>
            ch.charCodeAt(0),
          ),
        ),
      ),
    );
    useStore.getState().load(c, "Shared Model 01");
  } catch {
    useStore.getState().toast("Invalid design link");
  }
  history.replaceState(null, "", location.pathname);
}
