import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Take } from "../lib/recordings";
// Packs the separate recordings listed in manifest.json into one file per
// keyboard, the format the site plays. Run: npx tsx scripts/sounds.ts
const root = "public/sounds";
const rate = 48000;
// Median loudness of one key press with its release in the older recordings.
const target = -35.4;
// Speed of the copies made from regular presses. Slower is lower in pitch.
const speeds = { big: 0.93, space: 0.86 };
type Entry = { file: string; type: string; take: number | null };
type Hit = { press: Float64Array; release?: Float64Array };
const manifest: { sets: { id: string; files: Entry[] }[] } = JSON.parse(
  readFileSync(join(root, "manifest.json"), "utf8"),
);
export const sets = manifest.sets.map((s) => s.id);
function read(file: string) {
  const wav = readFileSync(join(root, file));
  if (
    wav.toString("latin1", 36, 40) !== "data" ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt32LE(24) !== rate ||
    wav.readUInt16LE(34) !== 16
  )
    throw new Error(file + " is not a plain 48 kHz mono 16-bit WAV");
  return Float64Array.from(
    { length: wav.readUInt32LE(40) / 2 },
    (_, i) => wav.readInt16LE(44 + i * 2) / 32768,
  );
}
// Energy with the BS.1770 weighting, which follows how loud a hit seems.
function energy(parts: Float64Array[]) {
  let sum = 0;
  for (const part of parts) {
    let x = [...part, ...new Array<number>(2400).fill(0)];
    for (const [b0, b1, b2, a1, a2] of [
      [
        1.53512485958697, -2.69169618940638, 1.19839281085285,
        -1.69065929318241, 0.73248077421585,
      ],
      [1, -2, 1, -1.99004745483398, 0.99007225036621],
    ]) {
      let x1 = 0,
        x2 = 0,
        y1 = 0,
        y2 = 0;
      x = x.map((v) => {
        const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        [x2, x1, y2, y1] = [x1, v, y1, y];
        return y;
      });
    }
    sum += x.reduce((n, v) => n + v * v, 0) / rate;
  }
  return 10 * Math.log10(sum);
}
const parts = (h: Hit) => (h.release ? [h.press, h.release] : [h.press]);
const louder = (x: Float64Array, db: number) =>
  x.map((v) => v * 10 ** (db / 20));
function slow(x: Float64Array, speed: number) {
  return Float64Array.from({ length: Math.floor(x.length / speed) }, (_, i) => {
    const at = i * speed,
      first = Math.floor(at) - 15;
    let sum = 0;
    for (let j = first; j < first + 32; j++) {
      const d = at - j,
        w = Math.abs(d) < 16 ? Math.cos((Math.PI * d) / 32) ** 2 : 0;
      sum += (x[j] ?? 0) * w * (d ? Math.sin(Math.PI * d) / (Math.PI * d) : 1);
    }
    return sum;
  });
}
function lower(hit: Hit, speed: number): Hit {
  const press = slow(hit.press, speed),
    release = slow(hit.release!, speed),
    db = energy(parts(hit)) - energy([press, release]);
  return { press: louder(press, db), release: louder(release, db) };
}
export function pack(id: string) {
  const files = manifest.sets.find((s) => s.id === id)!.files;
  const find = (type: string, take: number | null = null) =>
    files.find((f) => f.type === type && f.take === take);
  const pairs: Hit[] = files
    .filter((f) => f.type === "press")
    .map((f) => ({
      press: read(f.file),
      release: read(find("release", f.take)!.file),
    }));
  const levels = pairs.map((h) => energy(parts(h))).sort((a, b) => a - b),
    gain = target - levels[Math.floor(levels.length / 2)];
  const groups: Record<string, Hit[]> = {
    key: pairs,
    big: pairs.map((h) => lower(h, speeds.big)),
    space: pairs.map((h) => lower(h, speeds.space)),
  };
  // A complete keystroke already contains its release.
  for (const type of ["space", "enter"]) {
    const whole = find(type);
    if (whole) groups[type] = [{ press: read(whole.file) }];
  }
  const samples: number[] = [];
  const add = (x: Float64Array) => {
    if (samples.length) samples.push(...new Array<number>(96).fill(0));
    const start = samples.length;
    for (const v of louder(x, gain)) {
      const n = Math.round(v * 32768);
      if (Math.abs(n) > 32000) throw new Error(id + " is too loud");
      samples.push(n);
    }
    return [start, x.length] as const;
  };
  const takes = Object.fromEntries(
    Object.entries(groups).map(([group, hits]) => [
      group,
      hits.map((h): Take => {
        const press = add(h.press);
        return h.release ? [...press, ...add(h.release)] : [...press];
      }),
    ]),
  );
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => wav.writeInt16LE(v, 44 + i * 2));
  return { wav, takes, gain };
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  for (const id of sets) {
    const { wav, takes, gain } = pack(id);
    writeFileSync(join(root, id + ".wav"), wav);
    // Copy these numbers to lib/recordings.ts when they change.
    console.log(id, gain.toFixed(2) + " dB", JSON.stringify(takes));
  }
