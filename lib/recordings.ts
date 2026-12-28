import type { Switch } from "./board";
// Start and length of the press, then of the release, in 48 kHz frames.
type Take = [number, number, number, number];
type Group = "key" | "big" | "space";
type Recording = { file: string } & Record<Group, Take[]>;
// Sources and licenses are listed in public/sounds/CREDITS.md.
export const recordings: Partial<Record<Switch, Recording>> = {
  "Topre Purple Hybrid": {
    file: "/sounds/topre-purple-hybrid.wav",
    ...{
      key: [
        [0, 4625, 4721, 6142],
        [10959, 4955, 16010, 6239],
        [22345, 4032, 26473, 5673],
        [32242, 4605, 36943, 5923],
        [42962, 4840, 47898, 5634],
        [53628, 4664, 58388, 5954],
        [64438, 4581, 69115, 6142],
        [75353, 3792, 79241, 5766],
        [85103, 5201, 90400, 6239],
        [96735, 3972, 100803, 5875],
      ],
      big: [
        [106774, 4326, 111196, 6145],
        [117437, 4280, 121813, 6066],
        [127975, 4327, 132398, 6072],
        [138566, 4966, 143628, 5421],
      ],
      space: [[149145, 4475, 153716, 5673]],
    },
  },
  "EG Oreo": {
    file: "/sounds/eg-oreo.wav",
    ...{
      key: [
        [0, 3036, 3132, 6063],
        [9291, 3271, 12658, 5567],
        [18321, 3097, 21514, 5639],
        [27249, 3525, 30870, 6132],
        [37098, 3229, 40423, 6209],
        [46728, 3267, 50091, 5563],
        [55750, 3556, 59402, 4799],
        [64297, 3386, 67779, 6169],
        [74044, 3286, 77426, 5868],
        [83390, 3620, 87106, 6196],
      ],
      big: [
        [93398, 3503, 96997, 6115],
        [103208, 3305, 106609, 5966],
        [112671, 3952, 116719, 6234],
        [123049, 4018, 127163, 5842],
      ],
      space: [[133101, 4239, 137436, 6171]],
    },
  },
};
const rate = 48000;
const loads = new Map<Switch, Promise<boolean>>();
const buffers = new Map<Switch, AudioBuffer>();
// Fetches one switch the first time it is selected. Resolves to false when the
// recording is unavailable, in which case the synthesized voice keeps playing.
export function prepare(type: Switch, retry = false): Promise<boolean> {
  const recording = recordings[type];
  if (!recording) return Promise.resolve(true);
  const current = loads.get(type);
  if (current)
    return retry
      ? current.then((ok) => {
          if (ok) return true;
          if (loads.get(type) === current) loads.delete(type);
          return prepare(type);
        })
      : current;
  const load = (async () => {
    try {
      const response = await fetch(recording.file);
      if (!response.ok) return false;
      const decoder = new OfflineAudioContext(1, 1, rate);
      buffers.set(
        type,
        await decoder.decodeAudioData(await response.arrayBuffer()),
      );
      return true;
    } catch {
      return false;
    }
  })();
  loads.set(type, load);
  return load;
}
export function groupFor(code: string): Group {
  if (code === "Space") return "space";
  return /Shift|Enter|Backspace|Tab|CapsLock/.test(code) ? "big" : "key";
}
const held = new Map<string, number>();
const last = new Map<string, number>();
// A release always comes from the same take as its press.
export function takeFor(type: Switch, code: string, release: boolean) {
  const buffer = buffers.get(type),
    recording = recordings[type];
  if (!buffer || !recording) return;
  const group = groupFor(code),
    takes = recording[group],
    id = type + group;
  let i = held.get(code);
  if (!release || i === undefined || i >= takes.length) {
    i = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && i === last.get(id)) i = (i + 1) % takes.length;
    last.set(id, i);
  }
  if (release) held.delete(code);
  else held.set(code, i);
  const [press, pressLength, lift, liftLength] = takes[i];
  return {
    buffer,
    offset: (release ? lift : press) / rate,
    duration: (release ? liftLength : pressLength) / rate,
  };
}
