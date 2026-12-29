import type { Switch } from "./board";
// Start and length of the press, then of the release, in 48 kHz frames, and the
// gain in dB if the file is not leveled. A take without a release is one
// complete keystroke.
export type Take = number[];
type Group = "key" | "big" | "space";
// How the recordings sound, or how the switch works when it is tactile or
// clicky. The lists follow this order.
export const categories = [
  "Creamy",
  "Thocky",
  "Clacky",
  "Tactile",
  "Clicky",
  "Muted",
] as const;
// Speed of a regular press that stands in for a larger key. Slower is lower.
export const speeds = { key: 1, big: 0.93, space: 0.86 };
type Recording = {
  file: string;
  category: (typeof categories)[number];
  sound: string;
  author: string;
  source: string;
  license: readonly [string, string];
  note?: string;
  key: Take[];
  // Without these, regular presses are played lower.
  big?: Take[];
  space?: Take[];
  // Only for recordings that have their own Enter. Otherwise it is a big key.
  enter?: Take[];
};
const by4 = [
  "CC BY 4.0",
  "https://creativecommons.org/licenses/by/4.0/",
] as const;
const by3 = [
  "CC BY 3.0",
  "https://creativecommons.org/licenses/by/3.0/",
] as const;
const cc0 = [
  "CC0",
  "https://creativecommons.org/publicdomain/zero/1.0/",
] as const;
// Sources and licenses are listed in public/sounds/CREDITS.md.
export const recordings: Partial<Record<Switch, Recording>> = {
  "Epomaker SK71": {
    file: "/sounds/epomaker-sk71.wav",
    category: "Creamy",
    sound: "Soft and rounded",
    author: "s.witch.keebs",
    source: "https://freesound.org/people/s.witch.keebs/sounds/553973/",
    license: by3,
    note: "A modified Epomaker SK71: lubed and filmed switches, neoprene and foam inside. The author does not name the switches. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 3264, 3360, 3456, 3.7],
      [6912, 3600, 10608, 3264, 5.8],
      [13968, 3696, 17760, 3744, 4.4],
      [21600, 3648, 25344, 3744, 7],
      [29184, 3504, 32784, 3744, 6.4],
    ],
  },
  "Topre Purple Hybrid": {
    file: "/sounds/topre-purple-hybrid.wav",
    category: "Thocky",
    sound: "Deep and soft",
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
    category: "Tactile",
    sound: "Bright and snappy",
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
    category: "Clacky",
    sound: "Open, with some ring",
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
    category: "Creamy",
    sound: "Smooth and even",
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
    category: "Thocky",
    sound: "Deep and full",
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
  "Gateron Red": {
    file: "/sounds/gmmk-gateron-red.wav",
    category: "Clacky",
    sound: "Light and dry",
    author: "IRF1010N",
    source: "https://freesound.org/people/IRF1010N/sounds/583085/",
    license: cc0,
    note: "Recorded on a GMMK TKL. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 5088, 5184, 4464, 9.9],
      [9744, 5136, 14976, 4512, 9.3],
      [19584, 4608, 24288, 4464, 9.7],
      [28848, 6576, 35520, 4512, 7.8],
      [40128, 4752, 44976, 4464, 9.2],
    ],
  },
  "Cherry MX Black": {
    file: "/sounds/cherrymx-black-abs.wav",
    category: "Clacky",
    sound: "Sharp and dry",
    author: "Hai Nguyen, Mechvibes",
    source: "https://mechvibes.com",
    license: by4,
    note: "With ABS keycaps. Space and Enter are the real keys. Other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 4784, 4880, 5470, -0.3],
      [10446, 5065, 15607, 5490, -1.7],
      [21193, 5090, 26379, 5664, -1.5],
      [32139, 4660, 36895, 5493, 0],
      [42484, 4594, 47174, 5565, -1.5],
    ],
    space: [[52835, 4867, 57798, 10927, -1.5]],
    enter: [[68821, 5937, 74854, 8991, -1.4]],
  },
  "Cherry MX Red": {
    file: "/sounds/cherrymx-red-abs.wav",
    category: "Clacky",
    sound: "Solid and clear",
    author: "Hai Nguyen, Mechvibes",
    source: "https://mechvibes.com",
    license: by4,
    note: "With ABS keycaps. Space and Enter are the real keys. Other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 5697, 5793, 4984, 1.5],
      [10873, 6528, 17497, 4989, 3.5],
      [22582, 7044, 29722, 4800, 3.9],
      [34618, 5924, 40638, 4752, 1.3],
      [45486, 6762, 52344, 5040, 1.6],
    ],
    space: [[57480, 6248, 63824, 8296, 0.1]],
    enter: [[72216, 5554, 77866, 5940, -1.8]],
  },
  "Gateron Brown": {
    file: "/sounds/gateron-brown.wav",
    category: "Tactile",
    sound: "Low and soft",
    author: "Romaner66",
    source: "https://freesound.org/people/Romaner66/sounds/676578/",
    license: by4,
    note: "Recorded on a NuPhy Air 75. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 5568, 5664, 7104, -2.5],
      [12864, 4464, 17424, 5520, -5.3],
      [23040, 4272, 27408, 4992, -4.4],
      [32496, 4608, 37200, 4176, -5.7],
      [41472, 4944, 46512, 4736, -6.6],
    ],
  },
  "WS Brown": {
    file: "/sounds/ws-brown.wav",
    category: "Tactile",
    sound: "Crisp and short",
    author: "Reina0613",
    source: "https://freesound.org/people/Reina0613/sounds/709460/",
    license: cc0,
    note: "Hand-lubed switches in an ikki68 Aurora. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 5808, 5904, 6576, 25.7],
      [12576, 5808, 18480, 6624, 26.6],
      [25200, 5808, 31104, 6624, 29.1],
      [37824, 5808, 43728, 6624, 24.7],
      [50448, 5808, 56352, 6576, 27.2],
    ],
  },
  "Varmilo Miya": {
    file: "/sounds/miya-brown.wav",
    category: "Tactile",
    sound: "Warm and full",
    author: "eclectic-kitty",
    source: "https://freesound.org/people/eclectic-kitty/sounds/757638/",
    license: cc0,
    note: "A whole Ducky x Varmilo Miya. The author says only that its switches are brown. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 3552, 3648, 4512, 8.9],
      [8256, 3888, 12240, 4416, 11.4],
      [16752, 4752, 21600, 4560, 13.9],
      [26256, 3600, 29952, 4464, 12.8],
      [34512, 4128, 38736, 4464, 7.3],
    ],
  },
  "Cherry MX Blue": {
    file: "/sounds/cherrymx-blue-pbt.wav",
    category: "Clicky",
    sound: "Bright double click",
    author: "Hai Nguyen, Mechvibes",
    source: "https://mechvibes.com",
    license: by4,
    note: "With PBT keycaps. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 5557, 5653, 5734, -3.5],
      [11483, 5369, 16948, 5324, -3.4],
      [22368, 4921, 27385, 5820, -3.1],
      [33301, 5490, 38887, 6691, -2.2],
      [45674, 4945, 50715, 5970, -2.8],
    ],
  },
  "Kailh Box Jade": {
    file: "/sounds/kailh-box-jade.wav",
    category: "Clicky",
    sound: "Sharp, quick click",
    author: "el_boss",
    source: "https://freesound.org/people/el_boss/sounds/643558/",
    license: cc0,
    note: "Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 6240, 6336, 6576, 3.3],
      [13008, 6240, 19344, 6576, 3.6],
      [26016, 6240, 32352, 6576, 3.7],
      [39024, 6240, 45360, 6624, 4.6],
      [52080, 5312, 57488, 3408, 5.3],
    ],
  },
  "Custom Keyboard": {
    file: "/sounds/custom-at2035.wav",
    category: "Muted",
    sound: "Short and dry",
    author: "tofu_delivery",
    source: "https://freesound.org/people/tofu_delivery/sounds/588650/",
    license: cc0,
    note: "The author names neither the keyboard nor its switches. Space, Enter and other large keys are regular presses, processed to sound slightly lower.",
    key: [
      [0, 3456, 3552, 3744, 6.6],
      [7392, 3984, 11472, 4080, 6.1],
      [15648, 4320, 20064, 4224, 6.6],
      [24384, 3216, 27696, 3408, 6.7],
      [31200, 2880, 34176, 3552, 9.1],
    ],
  },
};
// Only recorded switches are offered. A build that already uses a synthesized
// one keeps it, so it stays in the list while that build is open.
export function offered(current: Switch): Switch[] {
  const recorded = grouped.flatMap(([, list]) => list);
  return recordings[current] ? recorded : [current, ...recorded];
}
export const grouped = categories.map(
  (category) =>
    [
      category,
      (Object.keys(recordings) as Switch[]).filter(
        (type) => recordings[type]!.category === category,
      ),
    ] as const,
);
const rate = 48000;
const loads = new Map<Switch, Promise<boolean>>();
const buffers = new Map<Switch, AudioBuffer>();
const started = new Map<Switch, number>();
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
  started.set(type, performance.now());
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
    } finally {
      started.delete(type);
    }
  })();
  loads.set(type, load);
  return load;
}
// True while a recording is on its way, but not for so long that the keyboard
// would seem broken on a slow connection.
export function arriving(type: Switch) {
  return performance.now() - (started.get(type) ?? -Infinity) < 2500;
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
  const size = groupFor(code),
    group = /Enter/.test(code) && recording.enter ? "enter" : size,
    own = recording[group],
    takes = own ?? recording.key,
    id = type + (own ? group : "key");
  let i = held.get(code);
  if (!release || i === undefined || i >= takes.length) {
    i = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && i === last.get(id)) i = (i + 1) % takes.length;
    last.set(id, i);
  }
  if (release) held.delete(code);
  else held.set(code, i);
  const [press, pressLength, lift, liftLength, db = 0] = takes[i];
  if (release && liftLength === undefined) return null;
  return {
    buffer,
    offset: (release ? lift : press) / rate,
    duration: (release ? liftLength : pressLength) / rate,
    speed: own ? 1 : speeds[size],
    gain: 10 ** (db / 20),
  };
}
