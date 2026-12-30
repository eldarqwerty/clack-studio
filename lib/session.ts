import { z } from "zod";
import { ambiences } from "./ambient";
export const patterns = [
  "Natural Typing",
  "Fast Typing",
  "Slow Relaxing",
  "Gaming",
  "Programming",
  "Spacebar ASMR",
] as const;
export const cameras = [
  "Slow Orbit",
  "Macro Keycaps",
  "Side View",
  "Top Down",
  "Cinematic Auto",
  "Static",
] as const;
export const scenes = {
  "Warm Sunset": ["#593126", "#221f22", "#ffd4a0", "#ff883f"],
  Midnight: ["#243552", "#0c1019", "#adcaff", "#6574ff"],
  "Cozy Lamp": ["#45342a", "#171513", "#ffdeb4", "#efb575"],
  "Studio White": ["#f7f6f1", "#dbdad6", "#ffffff", "#eceaff"],
  "Neon Night": ["#203a42", "#0a1018", "#a9faff", "#ff406a"],
} as const;
const gain = z.number().min(0).max(1);
export const settings = z.object({
  pattern: z.enum(patterns),
  wpm: z.number().min(30).max(180),
  ambient: z.enum(ambiences),
  camera: z.enum(cameras),
  scene: z.enum(Object.keys(scenes) as (keyof typeof scenes)[]),
  // Above 1 the typing is louder than recorded. The limiter keeps it clean.
  keyboard: z.number().min(0).max(2),
  space: gain,
  ambientLevel: gain,
  timer: z.union([
    z.literal(0),
    z.literal(5),
    z.literal(15),
    z.literal(30),
    z.literal(60),
  ]),
});
export type Session = z.infer<typeof settings>;
export const defaultSession: Session = {
  pattern: "Natural Typing",
  wpm: 72,
  ambient: "Rainy Window",
  camera: "Slow Orbit",
  scene: "Warm Sunset",
  keyboard: 0.83,
  space: 0.88,
  ambientLevel: 0.4,
  timer: 0,
};
export const tempos = [72, 140, 40, 124, 84, 48];
const prose =
  "soft clouds drift over water let the light fall through my window we slow down with every breath ";
const code = "function play() {\n  const wave = time + 2;\n  return wave;\n}\n";
export function step(pattern: Session["pattern"], i: number, wpm: number) {
  const text =
    pattern === "Gaming"
      ? "wwawd wsdw daaw d "
      : pattern === "Programming"
        ? code
        : pattern === "Spacebar ASMR"
          ? " "
          : prose;
  const ch = text[i % text.length];
  const keys: Record<string, string> = {
    " ": "Space",
    "\n": "Enter",
    "(": "Digit9",
    ")": "Digit0",
    "{": "BracketLeft",
    "}": "BracketRight",
    "+": "Equal",
    "=": "Equal",
    "2": "Digit2",
    ";": "Semicolon",
  };
  const jitter =
    pattern === "Fast Typing"
      ? 0.23
      : pattern === "Slow Relaxing"
        ? 0.37
        : 0.32;
  const gap =
    pattern === "Spacebar ASMR"
      ? 1
      : ch === " "
        ? 1.6
        : ch === "\n"
          ? 2.5
          : 0.88;
  return {
    code: keys[ch] || "Key" + ch.toUpperCase(),
    ms: (12000 / wpm) * gap * (1 + (Math.random() - 0.5) * jitter),
  };
}
