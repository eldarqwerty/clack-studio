"use client";
import { cloud } from "./cloud";
import { create } from "zustand";
import { Config, initial, User, configSchema, boardFor } from "./board";
import { strike, level } from "./audio";
import { prepare } from "./recordings";
type State = {
  c: Config;
  // Someone's build open in the Gallery. Until it closes, the keys play it and
  // not the visitor's own design.
  shown: Config | null;
  past: Config[];
  future: Config[];
  id: string;
  name: string;
  // Whether the open build is currently in the Gallery.
  live: boolean;
  user: User | null;
  ready: boolean;
  volume: number;
  muted: boolean;
  notice: string;
  change: (d: Partial<Config>, merge?: boolean) => void;
  load: (config: Config, name?: string, id?: string, live?: boolean) => void;
  undo: (reverse?: boolean) => void;
  sound: (v: number, m?: boolean) => void;
  toast: (s: string) => void;
};
let timer: ReturnType<typeof setTimeout>;
export const useStore = create<State>((set, get) => ({
  c: initial,
  shown: null,
  past: [],
  future: [],
  name: "My Model 01",
  id: "",
  live: false,
  user: null,
  ready: false,
  volume: 0.65,
  muted: false,
  notice: "",
  change: (d, merge) =>
    set((s) => ({
      c: { ...s.c, ...d },
      past: merge ? s.past : [...s.past.slice(-69), s.c],
      future: [],
    })),
  load: (c, name = "My Model 01", id = "", live = false) =>
    set({ c: configSchema.parse(c), id, name, live, past: [], future: [] }),
  undo: (reverse = false) => {
    const { past, future, c } = get();
    if (reverse && future.length)
      set({ c: future[0], past: [...past, c], future: future.slice(1) });
    else if (!reverse && past.length)
      set({ c: past.at(-1), past: past.slice(0, -1), future: [c, ...future] });
  },
  sound: (volume, muted = false) => {
    level(muted ? 0 : volume);
    set({ volume, muted });
    window.dispatchEvent(new Event("clack-volume"));
  },
  toast: (notice) => {
    clearTimeout(timer);
    set({ notice });
    timer = setTimeout(() => set({ notice: "" }), 2900);
  },
}));
const playing = () => {
  const { shown, c } = useStore.getState();
  return shown ?? c;
};
export const pressed = new Set<string>();
const pressTime = new Map<string, number>();
const held = new Set<string>();
export function clearKeys() {
  pressTime.clear();
  held.clear();
  pressed.clear();
  window.dispatchEvent(new Event("clack"));
}
const taps: number[] = [];
export function currentWpm() {
  const t = performance.now();
  while (taps.length && t - taps[0] > 6000) taps.shift();
  return taps.length * 2;
}
export function keyDown(code: string) {
  const design = playing();
  if (!boardFor(design.size, design).codes.has(code) || held.has(code)) return;
  currentWpm();
  taps.push(performance.now());
  held.add(code);
  pressed.add(code);
  pressTime.set(code, performance.now());
  const { muted, volume } = useStore.getState(),
    c = playing();
  if (!muted) strike(c.switch, code, false, volume, c.tone, c);
  window.dispatchEvent(new Event("clack"));
}
export function keyUp(code: string) {
  if (!held.delete(code)) return;
  const started = pressTime.get(code) ?? 0;
  const lift = () => {
    if (pressTime.get(code) === started && !held.has(code)) {
      pressed.delete(code);
      pressTime.delete(code);
      window.dispatchEvent(new Event("clack"));
    }
  };
  const delay = 92 - performance.now() + started;
  if (delay > 0) setTimeout(lift, delay);
  else lift();
  const { muted, volume } = useStore.getState(),
    c = playing();
  if (!muted) strike(c.switch, code, true, volume, c.tone, c);
  window.dispatchEvent(new Event("clack"));
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await r.json();
  // The session has ended: show the signed-out state instead of failing again.
  if (r.status === 401 && useStore.getState().user)
    useStore.setState({ user: null, live: false });
  if (!r.ok) throw Error(data.error || "Please try again");
  return data;
}
export function hydrate() {
  try {
    const raw = JSON.parse(localStorage.getItem("clack-v1") || "{}");
    const cfg = configSchema.safeParse(raw.c);
    // The first keyboard used to have a synthesized switch. Nobody chose it,
    // so an untouched copy starts with the new one.
    const untouched =
      cfg.success &&
      !raw.id &&
      JSON.stringify(cfg.data) ===
        JSON.stringify({ ...initial, switch: "Creamy Yellow" });
    if (cfg.success)
      useStore.setState({
        c: untouched ? initial : cfg.data,
        name: raw.name,
        id: raw.id,
        live: raw.live === true,
        volume: raw.volume,
        muted: raw.muted,
      });
  } catch {}
  useStore.setState({ ready: true });
  let voice: Config["switch"] | undefined;
  function load(type: Config["switch"]) {
    if (type === voice) return;
    voice = type;
    void prepare(type, true).then((ok) => {
      if (!ok && playing().switch === type)
        useStore
          .getState()
          .toast("Recording unavailable. Playing a synthesized version.");
    });
  }
  load(playing().switch);
  if (cloud)
    void api<{ user: User | null }>("me")
      .then(({ user }) => useStore.setState({ user }))
      .catch(() => {});
  return useStore.subscribe(({ c, id, name, live, volume, muted }) => {
    load(playing().switch);
    try {
      localStorage.setItem(
        "clack-v1",
        JSON.stringify({ c, id, name, live, volume, muted }),
      );
    } catch {}
  });
}
export function editable(t: EventTarget | null) {
  return (
    t instanceof HTMLElement &&
    !!t.closest(
      "input:not([data-typing]),textarea,select,[contenteditable=true],[role=dialog]",
    )
  );
}
