import type { Switch } from "./board";
// Start and length of the press, then of the release, in 48 kHz frames. A take
// without a release is one complete keystroke.
export type Take = number[];
type Group = "key" | "big" | "space";
type Recording = {
  file: string;
  author: string;
  source: string;
  license: readonly [string, string];
  note?: string;
  // Only for recordings that have their own Enter. Otherwise it is a big key.
  enter?: Take[];
} & Record<Group, Take[]>;
const by4 = [
  "CC BY 4.0",
  "https://creativecommons.org/licenses/by/4.0/",
] as const;
const cc0 = [
  "CC0",
  "https://creativecommons.org/publicdomain/zero/1.0/",
] as const;
// Sources and licenses are listed in public/sounds/CREDITS.md.
export const recordings: Partial<Record<Switch, Recording>> = {
  "Topre Purple Hybrid": {
    file: "/sounds/topre-purple-hybrid.wav",
    author: "Hai Nguyen, Mechvibes",
    source: "https://mechvibes.com",
    license: by4,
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
    author: "Hai Nguyen, Mechvibes",
    source: "https://mechvibes.com",
    license: by4,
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
  "Keychron K10 Linear": {
    file: "/sounds/keychron-k10-linear.wav",
    author: "Sadiquecat",
    source: "https://freesound.org/people/Sadiquecat/sounds/789628/",
    license: cc0,
    note: "A whole Keychron K10. The author does not name its linear switches. Shift, Tab, Caps Lock and Backspace are regular presses, processed to sound slightly lower.",
    key: [
      [0, 3552, 3648, 3960],
      [7704, 3312, 11112, 4128],
      [15336, 3216, 18648, 3984],
      [22728, 3360, 26184, 4104],
      [30384, 3480, 33960, 4152],
    ],
    big: [
      [38208, 3819, 42123, 4258],
      [46477, 3561, 50134, 4438],
      [54668, 3458, 58222, 4283],
      [62601, 3612, 66309, 4412],
      [70817, 3741, 74654, 4464],
    ],
    space: [[79214, 10992]],
    enter: [[90302, 11496]],
  },
  "Gateron Yellow (modded)": {
    file: "/sounds/gateron-yellow-modified.wav",
    author: "zrrion",
    source: "https://freesound.org/people/zrrion/sounds/665075/",
    license: cc0,
    note: "Modified switches: black bottoms, MX tops, wax and Krytox 205g0, in a Technics keyboard. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 4488, 4584, 3960],
      [8640, 4344, 13080, 3768],
      [16944, 3648, 20688, 4080],
      [24864, 4056, 29016, 4008],
      [33120, 4176, 37392, 4056],
    ],
    big: [
      [41544, 4825, 46465, 4258],
      [50819, 4670, 55585, 4051],
      [59732, 3922, 63750, 4387],
      [68233, 4361, 72690, 4309],
      [77095, 4490, 81681, 4361],
    ],
    space: [
      [86138, 5218, 91452, 4604],
      [96152, 5051, 101299, 4381],
      [105776, 4241, 110113, 4744],
      [114953, 4716, 119765, 4660],
      [124521, 4855, 129472, 4716],
    ],
  },
  "Rainy 75": {
    file: "/sounds/rainy-75.wav",
    author: "Techrul",
    source: "https://freesound.org/people/Techrul/sounds/815614/",
    license: cc0,
    note: "A whole Rainy 75. The author does not name its switches. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 4584, 4680, 3672],
      [8448, 4464, 13008, 3960],
      [17064, 4488, 21648, 3960],
      [25704, 4464, 30264, 3096],
      [33456, 4608, 38160, 4104],
    ],
    big: [
      [42360, 4929, 47385, 3948],
      [51429, 4800, 56325, 4258],
      [60679, 4825, 65600, 4258],
      [69954, 4800, 74850, 3329],
      [78275, 4954, 83325, 4412],
    ],
    space: [
      [87833, 5330, 93259, 4269],
      [97624, 5190, 102910, 4604],
      [107610, 5218, 112924, 4604],
      [117624, 5190, 122910, 3600],
      [126606, 5358, 132060, 4772],
    ],
  },
};
// Only recorded switches are offered. A build that already uses a synthesized
// one keeps it, so it stays in the list while that build is open.
export function offered(current: Switch): Switch[] {
  const recorded = Object.keys(recordings) as Switch[];
  return recordings[current] ? recorded : [current, ...recorded];
}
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
// A release always comes from the same take as its press. Null means there is
// nothing to play, because the press already contained the whole keystroke.
export function takeFor(type: Switch, code: string, release: boolean) {
  const buffer = buffers.get(type),
    recording = recordings[type];
  if (!buffer || !recording) return;
  const own = /Enter/.test(code) ? recording.enter : undefined,
    group = own ? "enter" : groupFor(code),
    takes = own ?? recording[groupFor(code)],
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
  if (release && liftLength === undefined) return null;
  return {
    buffer,
    offset: (release ? lift : press) / rate,
    duration: (release ? liftLength : pressLength) / rate,
  };
}
