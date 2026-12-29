import { z } from "zod";
export const groups = [
  "main",
  "mods",
  "accent",
  "space",
  "enter",
  "esc",
] as const;
export type Group = (typeof groups)[number];
export type Key = {
  code: string;
  label: string;
  w: number;
  h: number;
  row: number;
  x: number;
  z: number;
  group: Group;
};
type Entry = [string, string, number?, Group?];
const letters = (str: string): Entry[] => [...str].map((c) => ["Key" + c, c]);
const rows: Entry[][] = [
  [
    ["Escape", "Esc", 1, "esc"],
    ...[..."1234567890"].map((c, i): Entry => [
      "Digit" + c,
      "!@#$%^&*()"[i] + " " + c,
    ]),
    ["Minus", "_ -"],
    ["Equal", "+ ="],
    ["Backspace", "Backspace", 2],
  ],
  [
    ["Tab", "Tab", 1.5],
    ...letters("QWERTYUIOP"),
    ["BracketLeft", "{ ["],
    ["BracketRight", "} ]"],
    ["Backslash", "| \\", 1.5, "main"],
  ],
  [
    ["CapsLock", "Caps Lock", 1.75],
    ...letters("ASDFGHJKL"),
    ["Semicolon", ": ;"],
    ["Quote", "\" '"],
    ["Enter", "Enter", 2.25, "enter"],
  ],
  [
    ["ShiftLeft", "Shift", 2.25],
    ...letters("ZXCVBNM"),
    ["Comma", "< ,"],
    ["Period", "> ."],
    ["Slash", "? /"],
    ["ShiftRight", "Shift", 2.75],
  ],
  [
    ["ControlLeft", "Ctrl", 1.25],
    ["MetaLeft", "Win", 1.25],
    ["AltLeft", "Alt", 1.25],
    ["Space", "", 6.25, "space"],
    ["AltRight", "Alt", 1.25],
    ["MetaRight", "Win", 1.25],
    ["Fn", "Fn", 1.25, "accent"],
    ["ControlRight", "Ctrl", 1.25],
  ],
];
export const sizes = ["60%", "65%", "75%", "80%", "100%"] as const;
export type Size = (typeof sizes)[number];
export const layoutNames = {
  "60%": "Compact",
  "65%": "Compact + arrows",
  "75%": "Function row + arrows",
  "80%": "Tenkeyless",
  "100%": "Full size + numpad",
};
type Gear = { knob?: boolean; lcd?: boolean };
type Slot = { x: number; z: number; w: number; h: number };
// The knob and the display take places inside the usual case, as on real
// keyboards. A few navigation keys make room for them on small layouts.
function layout(size: Size, { knob = false, lcd = false }: Gear = {}) {
  const compact = size === "65%" || size === "75%";
  const tkl = size === "80%" || size === "100%";
  const fn = tkl || size === "75%";
  const width = size === "100%" ? 23 : tkl ? 18.5 : compact ? 16.25 : 15;
  const top = fn ? (tkl ? 1.5 : 1.25) : 0;
  const depth = top + 5;
  const keys: Key[] = [];
  const slot = (x: number, z: number, w = 1, h = 1): Slot => ({
    x: x + (w - width) / 2,
    z: z + (h - depth) / 2,
    w,
    h,
  });
  function put(x: number, z: number, entry: Entry, h = 1) {
    const [code, label, w = 1, group = w > 1 ? "mods" : "main"] = entry;
    keys.push({
      code,
      label,
      w,
      h,
      group,
      row: Math.round(z - top) + (fn ? 1 : 0),
      x: x + (w - width) / 2,
      z: z + (h - depth) / 2,
    });
  }
  rows.forEach((original, row) => {
    const items = original.slice();
    if (fn && !row) items[0] = ["Backquote", "~ `"];
    if (tkl && row === 4) items[6] = ["ContextMenu", "Menu", 1.25, "accent"];
    if (compact && row === 3)
      items[items.length - 1] = ["ShiftRight", "Shift", 1.75];
    if (compact && row === 4)
      items.splice(
        4,
        4,
        ["AltRight", "Alt", 1, "mods"],
        ["Fn", "Fn", 1, "accent"],
        ["ControlRight", "Ctrl", 1, "mods"],
      );
    // The smallest layout has no spare column, so wide keys get shorter.
    if (size === "60%" && knob && !row)
      items[items.length - 1] = ["Backspace", "Bksp", 1, "mods"];
    if (size === "60%" && lcd && row === 3)
      items[items.length - 1] = ["ShiftRight", "Shift", 1.75];
    let pos = 0;
    for (const item of items) {
      put(pos, top + row, item);
      pos += item[2] ?? 1;
    }
  });
  const mod = (code: string, label = code): Entry => [code, label, 1, "mods"];
  if (fn) {
    put(0, 0, ["Escape", "Esc", 1, "esc"]);
    for (let i = 0; i < 12; i++) {
      const cluster = Math.floor(i / 4);
      put((tkl ? 2 : 1.5) + i + cluster * (tkl ? 0.5 : 0.375), 0, [
        "F" + (i + 1),
        "F" + (i + 1),
        1,
        cluster % 2 ? "mods" : "main",
      ]);
    }
    if (compact) put(knob ? 14.25 : 15.25, 0, ["Delete", "Del", 1, "accent"]);
  }
  if (compact || tkl) {
    const left = tkl ? 15.5 : 13.25;
    put(left + 1, top + 3, ["ArrowUp", "↑", 1, "accent"]);
    ["Left", "Down", "Right"].forEach((dir, i) =>
      put(left + i, top + 4, ["Arrow" + dir, ["←", "↓", "→"][i], 1, "accent"]),
    );
  }
  if (compact) {
    const first = knob && !fn ? 1 : 0;
    [
      mod(fn ? "Home" : "Delete", fn ? "Home" : "Del"),
      mod("PageUp", "PgUp"),
      mod("PageDown", "PgDn"),
      mod("End"),
    ]
      .slice(0, (lcd ? 2 : 4) - first)
      .forEach((k, i) => put(15.25, top + first + i, k));
  }
  if (tkl) {
    [mod("PrintScreen", "PrtSc"), mod("ScrollLock", "ScrLk"), mod("Pause")]
      .slice(0, knob && size === "80%" ? 2 : 3)
      .forEach((k, i) => put(15.5 + i, 0, k));
    [
      mod("Insert", "Ins"),
      mod("Home"),
      mod("PageUp", "PgUp"),
      mod("Delete", "Del"),
      mod("End"),
      mod("PageDown", "PgDn"),
    ].forEach((k, i) => put(15.5 + (i % 3), top + Math.floor(i / 3), k));
  }
  if (size === "100%") {
    [
      mod("NumLock", "Num"),
      mod("NumpadDivide", "/"),
      mod("NumpadMultiply", "*"),
      mod("NumpadSubtract", "−"),
    ].forEach((k, i) => put(19 + i, top, k));
    [..."789456123"].forEach((n, i) =>
      put(19 + (i % 3), top + 1 + Math.floor(i / 3), ["Numpad" + n, n]),
    );
    put(22, top + 1, mod("NumpadAdd", "+"), 2);
    put(22, top + 3, ["NumpadEnter", "Ent", 1, "enter"], 2);
    put(19, top + 4, ["Numpad0", "0", 2, "main"]);
    put(21, top + 4, ["NumpadDecimal", "."]);
  }
  const display = {
    "60%": slot(14, 3),
    "65%": slot(15.25, 2, 1, 2),
    "75%": slot(15.25, top + 2, 1, 2),
    "80%": slot(15.5, top + 2, 3),
    "100%": slot(19, 0, knob ? 3 : 4),
  }[size];
  return {
    width,
    depth,
    keys,
    codes: new Set(keys.map((k) => k.code)),
    knob: knob ? slot(width - 1, 0) : undefined,
    lcd: lcd ? display : undefined,
  };
}
const layouts = new Map<string, ReturnType<typeof layout>>();
export function boardFor(size: Size = "60%", { knob, lcd }: Gear = {}) {
  const id = size + !!knob + !!lcd,
    found = layouts.get(id) ?? layout(size, { knob, lcd });
  layouts.set(id, found);
  return found;
}
export const codes = new Set(
  sizes.flatMap((size) => boardFor(size).keys.map((k) => k.code)),
);
export const switches = [
  "Linear",
  "Tactile",
  "Clicky",
  "Creamy Yellow",
  "Creamy Blue",
  "Oil King",
  "Milky Yellow",
  "Silent Red",
  "North Pole",
  "Topre Purple Hybrid",
  "EG Oreo",
  "Keychron K10 Linear",
  "Gateron Yellow (modded)",
  "Rainy 75",
  "Epomaker SK71",
  "Gateron Red",
  "Cherry MX Black",
  "Cherry MX Red",
  "Gateron Brown",
  "WS Brown",
  "Varmilo Miya",
  "Cherry MX Blue",
  "Kailh Box Jade",
  "Custom Keyboard",
] as const;
export type Switch = (typeof switches)[number];
export const tones = [
  "Stock",
  "Creamy",
  "Thocky",
  "Clacky",
  "Marbly",
  "Muted",
] as const;
export type Tone = (typeof tones)[number];
// Color, force or mechanism, model and travel. A value is empty when it is
// already in the category or the author of the recording did not state it.
export const specs: Record<Switch, [string, string, string, string]> = {
  Linear: ["#e34129", "45 gf", "Deep & smooth", "4.0 mm"],
  Tactile: ["#a16645", "55 gf", "Warm & rounded", "4.0 mm"],
  Clicky: ["#3686d1", "60 gf", "Bright & crisp", "3.8 mm"],
  "Creamy Yellow": ["#f5c03d", "50 gf", "Akko V3 Pro · linear", "3.3 mm"],
  "Creamy Blue": ["#7db0cd", "45 gf", "Akko V3 Pro · tactile", "3.3 mm"],
  "Oil King": ["#403e47", "55 gf", "Gateron · linear", "4.0 mm"],
  "Milky Yellow": ["#ede198", "50 gf", "Gateron KS-3 Pro · linear", "4.0 mm"],
  "Silent Red": ["#e2777b", "45 cN", "Cherry MX2A · linear", "3.7 mm"],
  "North Pole": ["#c2dbd5", "50 gf", "Gateron Yellow · linear", "3.8 mm"],
  "Topre Purple Hybrid": ["#8d78b5", "Rubber dome", "PBT keycaps", "4.0 mm"],
  "EG Oreo": ["#d8d6d2", "45 gf", "Everglide", "4.0 mm"],
  "Keychron K10 Linear": ["#b8452f", "Linear", "Whole keyboard", ""],
  "Gateron Yellow (modded)": ["#e3b21f", "Lubed", "Technics keyboard", ""],
  "Rainy 75": ["#8aa0b4", "", "Whole keyboard", ""],
  "Epomaker SK71": ["#d8b9a4", "", "Modded keyboard", ""],
  "Gateron Red": ["#cf3a30", "Linear", "GMMK TKL", ""],
  "Cherry MX Black": ["#38383b", "Linear", "ABS keycaps", ""],
  "Cherry MX Red": ["#c22f2b", "Linear", "ABS keycaps", ""],
  "Gateron Brown": ["#7d5338", "", "NuPhy Air 75", ""],
  "WS Brown": ["#8f6242", "", "ikki68 Aurora", ""],
  "Varmilo Miya": ["#9a7156", "Brown switches", "Whole keyboard", ""],
  "Cherry MX Blue": ["#2f79bd", "", "PBT keycaps", ""],
  "Kailh Box Jade": ["#54a893", "", "Whole keyboard", ""],
  "Custom Keyboard": ["#9b9b97", "", "Whole keyboard", ""],
};
export const finishes = [
  "Matte Plastic",
  "Anodized Aluminum",
  "Brushed Metal",
  "Polycarbonate",
  "Acrylic",
  "Wood",
] as const;
export type Finish = (typeof finishes)[number];
// Saved builds keep the stored names. Matte Plastic has always been ABS.
export const finishInfo: Record<Finish, [string, string]> = {
  "Matte Plastic": ["ABS plastic", "Matte, warm and light"],
  Polycarbonate: ["Polycarbonate", "Frosted, spreads the key light"],
  "Anodized Aluminum": ["Anodized aluminum", "Cool metal with a satin coat"],
  "Brushed Metal": ["Brushed metal", "Fine lines along the case"],
  Acrylic: ["Acrylic", "Clear, shows the parts inside"],
  Wood: ["Wood", "Natural grain, case color works as a stain"],
};
export const plates = [
  "Aluminum",
  "Brass",
  "FR4",
  "Polycarbonate",
  "POM",
] as const;
export type Plate = (typeof plates)[number];
// Swatch color and a short description.
export const plateInfo: Record<Plate, [string, string]> = {
  Aluminum: ["#aaa9a1", "Balanced and even"],
  Brass: ["#d3a03f", "Heavy, a little brighter"],
  FR4: ["#33453a", "Fiberglass, slightly softer"],
  Polycarbonate: ["#dfe8ea", "Flexible and deeper"],
  POM: ["#f3f1e9", "Smooth plastic, the softest"],
};
export const qualities = ["Basic", "Premium", "Custom"] as const;
export type Quality = (typeof qualities)[number];
export const qualityInfo: Record<Quality, string> = {
  Basic: "Coarse texture, thin edges and a visible gap between the halves.",
  Premium: "Even satin surface, rounded edges and a tight joint.",
  Custom:
    "Fine surface, wide polished chamfers and a brass inlay in the joint.",
};
export const lights = [
  "Off",
  "Static",
  "Breathing",
  "Wave",
  "Reactive",
  "Rainbow",
] as const;
export const cases = {
  Chalk: "#e4e1d8",
  Graphite: "#39393b",
  Silver: "#afafaf",
  Midnight: "#172437",
  Sage: "#93a48c",
  Tangerine: "#ff5517",
};
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
export const capMaterials = [
  "ABS Plastic",
  "Textured PBT",
  "Transparent Acrylic",
  "Frosted Glass",
  "Crystal Clear",
  "Metallic",
] as const;
export const profiles = ["Cherry", "OEM", "SA", "XDA", "DSA"] as const;
export const typefaces = [
  "Classic",
  "Minimal",
  "Bold",
  "Rounded",
  "Monospace",
  "Retro",
  "Futuristic",
] as const;
export const engraving = ["English", "Russian", "EN / RU", "Blank"] as const;
export const faces = [
  "Digital Clock",
  "Analog Clock",
  "Current WPM",
  "Audio Visualizer",
  "Pixel Cat",
  "Pixel Animation",
  "Custom Text",
  "CLACK Logo",
] as const;
export const metals = [
  "Silver",
  "Black",
  "Gold",
  "Orange",
  "Brushed Aluminum",
] as const;
export const metalColors: Record<(typeof metals)[number], string> = {
  Silver: "#dadfe3",
  Black: "#343438",
  Gold: "#ffc25a",
  Orange: "#ff611a",
  "Brushed Aluminum": "#a4a5a4",
};
const artwork = z.object({
  src: z
    .string()
    .max(115000)
    .regex(/^data:image\/(?:webp|png|jpeg);base64,[a-zA-Z0-9+/]+=*$/),
  x: z.number().min(-1).max(1),
  y: z.number().min(-1).max(1),
  scale: z.number().min(0.15).max(3),
});
export type Art = z.infer<typeof artwork>;
export const configSchema = z
  .object({
    cap: z.enum(capMaterials).default("ABS Plastic"),
    profile: z.enum(profiles).default("Cherry"),
    font: z.enum(typefaces).default("Classic"),
    language: z.enum(engraving).default("English"),
    fontSize: z.number().min(0.55).max(1.5).default(1),
    position: z
      .enum(["Top left", "Center", "Bottom right"])
      .default("Top left"),
    inks: z
      .record(
        z.string().refine((k) => codes.has(k)),
        hex,
      )
      .default({}),
    spaceText: z.string().max(30).default("CLACK"),
    spaceFont: z.enum(typefaces).default("Bold"),
    spaceInk: hex.optional(),
    art: z
      .record(
        z.string().refine((k) => codes.has(k) || k === "Case"),
        artwork,
      )
      .refine(
        (a) =>
          Object.values(a).reduce((n, v) => n + v.src.length, 0) <= 1000000,
      )
      .default({}),
    lcd: z.boolean().default(false),
    face: z.enum(faces).default("Pixel Cat"),
    displayColor: hex.default("#ff752e"),
    luminance: z.number().min(0.05).max(1).default(0.95),
    displayText: z.string().max(20).default("CLACK"),
    knob: z.boolean().default(false),
    metal: z.enum(metals).default("Silver"),
    shell: hex,
    main: hex,
    mods: hex,
    accent: hex,
    space: hex,
    enter: hex,
    esc: hex,
    legend: hex,
    logo: hex,
    bg: hex,
    finish: z.enum(finishes),
    // Builds saved before these options existed open with the defaults.
    plate: z.enum(plates).default("Aluminum"),
    quality: z.enum(qualities).default("Premium"),
    switch: z.enum(switches),
    size: z.enum(sizes).default("60%"),
    tone: z.enum(tones).default("Stock"),
    light: z.enum(lights),
    led: hex,
    brightness: z.number().min(0).max(1),
    speed: z.number().min(0.1).max(3),
    labels: z.boolean(),
    mark: z.boolean(),
    paint: z.record(
      z.string().refine((k) => codes.has(k)),
      hex,
    ),
  })
  .strict();
export type Config = z.infer<typeof configSchema>;
const themes = [
  ["Retro Cream", "e6e2d8", "f8f5eb", "aaa9a4", "ff5216", "252521"],
  ["Carbon Black", "28292a", "383839", "222324", "ff5c23", "f6f2e7"],
  ["Arctic White", "e5e9ed", "fbfcfc", "c2cbd5", "6997c0", "263543"],
  ["Matcha", "a3ac8a", "eeeed9", "b4c197", "50674a", "263824"],
  ["Tangerine", "ff5919", "ff762f", "e34810", "f7e9cc", "251f1a"],
  ["Lavender", "b1a4d3", "f0eaf8", "c4b7e5", "705898", "312a44"],
  ["Midnight Blue", "1a2537", "2e4669", "1d2c44", "ffc453", "edece4"],
  ["Industrial Grey", "818487", "b1b4b4", "70777c", "ebd644", "181d20"],
  ["Cherry Blossom", "daa1ac", "fff1e7", "f7bac1", "b83a52", "5a2738"],
  ["Terminal Green", "202823", "27332e", "151e19", "83f795", "a4efb4"],
  ["Crystal Ice", "abcfde", "e8fbff", "96d6ff", "279bf8", "153452"],
  ["Tokyo Midnight", "171525", "302a49", "52446b", "f85e94", "ffe7de"],
  ["Cream Latte", "c5a183", "f4e3c9", "ba9070", "994d26", "442e24"],
  ["Matcha Milk", "c9ceab", "f4f3d9", "adbf87", "607744", "354128"],
  ["Sakura Glass", "f5cfdb", "ffe9f0", "edb4cb", "e74c96", "7c2141"],
  ["Retro Terminal", "14191a", "182321", "32433a", "42d28f", "91ffbb"],
  ["Carbon Gold", "242424", "383739", "232225", "cc9344", "fbe4b0"],
  ["Sunset Orange", "b5422c", "ff9460", "fb6934", "ffe29b", "491f10"],
];
// The sound of each theme, in the same order.
const sounds: Switch[] = [
  "Epomaker SK71",
  "Gateron Brown",
  "Topre Purple Hybrid",
  "Gateron Yellow (modded)",
  "Custom Keyboard",
  "Cherry MX Red",
  "Keychron K10 Linear",
  "WS Brown",
  "Cherry MX Blue",
  "Cherry MX Black",
  "Gateron Red",
  "Rainy 75",
  "Topre Purple Hybrid",
  "Gateron Yellow (modded)",
  "EG Oreo",
  "Keychron K10 Linear",
  "Varmilo Miya",
  "Kailh Box Jade",
];
const editions: Partial<Config>[] = [
  {
    cap: "Crystal Clear",
    profile: "XDA",
    size: "65%",
    lcd: true,
    face: "Digital Clock",
    displayColor: "#72ddff",
    light: "Static",
    led: "#39bbff",
  },
  {
    size: "75%",
    cap: "Textured PBT",
    lcd: true,
    knob: true,
    metal: "Black",
    displayColor: "#ff669d",
    light: "Wave",
    led: "#fd3391",
    font: "Futuristic",
  },
  {
    size: "100%",
    profile: "SA",
    knob: true,
    metal: "Gold",
    font: "Retro",
    spaceText: "ESPRESSO",
    tone: "Thocky",
  },
  {
    size: "60%",
    cap: "Textured PBT",
    profile: "DSA",
    font: "Rounded",
    position: "Center",
    tone: "Creamy",
  },
  {
    size: "80%",
    cap: "Frosted Glass",
    profile: "OEM",
    lcd: true,
    displayColor: "#ff8bc3",
    light: "Breathing",
    led: "#ff609c",
  },
  {
    size: "75%",
    font: "Monospace",
    spaceText: "READY_",
    lcd: true,
    face: "Custom Text",
    displayText: "SYSTEM OK",
    displayColor: "#5af992",
    light: "Reactive",
    led: "#60ff8c",
  },
  {
    size: "100%",
    cap: "Metallic",
    knob: true,
    metal: "Gold",
    lcd: true,
    face: "Analog Clock",
    displayColor: "#ffbd52",
  },
  {
    size: "65%",
    cap: "Transparent Acrylic",
    profile: "OEM",
    knob: true,
    metal: "Orange",
    light: "Static",
    led: "#ff6b11",
  },
];
export const presets = themes.map(
  ([name, shell, main, mods, accent, legend], i) => ({
    name,
    config: configSchema.parse({
      shell: "#" + shell,
      main: "#" + main,
      mods: "#" + mods,
      accent: "#" + accent,
      esc: "#" + accent,
      space: "#" + main,
      enter: "#" + accent,
      legend: "#" + legend,
      logo: "#" + legend,
      bg: "#eeede8",
      finish: finishes[i % 3],
      size: sizes[(i + 2) % 5],
      tone: "Stock",
      switch: sounds[i],
      light: "Off",
      led: "#ff5914",
      brightness: 0.65,
      speed: 1,
      labels: true,
      mark: true,
      paint: {},
      ...editions[i - 10],
    }),
  }),
);
export const initial: Config = {
  ...presets[0].config,
};
export function color(c: Config, k: Key) {
  return c.paint[k.code] ?? c[k.group];
}
// Flat previews show wood stained by the case color, as the 3D model does.
export function caseColor(c: Pick<Config, "finish" | "shell">) {
  if (c.finish !== "Wood") return c.shell;
  return (
    "#" +
    [0.78, 0.59, 0.43]
      .map((k, i) =>
        Math.round(parseInt(c.shell.slice(1 + i * 2, 3 + i * 2), 16) * k)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export type Build = {
  id: string;
  name: string;
  configuration: Config;
  isPublic: boolean;
  user: { name: string; official: boolean };
  likes: number;
  liked: boolean;
  hidden?: boolean;
  mine?: boolean;
  // The id of the author page.
  author?: string;
  reports?: string[];
};
export type User = {
  id: string;
  name: string;
  email: string;
  admin?: boolean;
};
export type Score = {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  duration: number;
  mode: string;
  createdAt: string;
};
