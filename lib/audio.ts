import type { Finish, Plate, Switch, Tone } from "./board";
import { arriving, prepare, takeFor } from "./recordings";
let ctx: AudioContext | undefined,
  out: GainNode,
  analyser: AnalyserNode,
  wave: AnalyserNode;
let board: GainNode, chassis: BiquadFilterNode[];
let noise: AudioBuffer;
export function level(n: number) {
  if (ctx) out.gain.setTargetAtTime(n, ctx.currentTime, 0.012);
}
export function scope() {
  return ctx ? analyser : undefined;
}
// A longer window than the keyboard display uses, for the Sound Lab waveform.
export function waveform() {
  return ctx ? wave : undefined;
}
// The latest key press that is waiting for its recording to arrive.
let early = 0;
// The key press that is waiting for the browser to allow sound.
let waiting: (() => void) | undefined;
let mix = { keyboard: 1, space: 1 };
export function setMix(keyboard = 1, space = 1) {
  mix = { keyboard, space };
}
export function audioBus() {
  if (!window.AudioContext) return;
  if (!ctx) {
    // iPhones mute web audio in silent mode unless the page plays media.
    const { audioSession } = navigator as Navigator & {
      audioSession?: { type: string };
    };
    if (audioSession) audioSession.type = "playback";
    // Phones need a larger buffer, or dense typing crackles.
    ctx = new AudioContext({
      latencyHint: matchMedia("(pointer:coarse)").matches
        ? "balanced"
        : "interactive",
    });
    out = ctx.createGain();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    wave = ctx.createAnalyser();
    wave.fftSize = 4096;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.07;
    // Key sounds pass through the case and plate. Ambience goes straight out.
    board = ctx.createGain();
    chassis = (
      [
        ["lowshelf", 190],
        ["peaking", 900],
        ["highshelf", 3200],
      ] as const
    ).map(([type, hz]) => {
      const f = ctx!.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      return f;
    });
    board
      .connect(chassis[0])
      .connect(chassis[1])
      .connect(chassis[2])
      .connect(out);
    out.connect(wave);
    // A bright tone on a metal case can still peak above full scale, which
    // crackles. Round those peaks off and leave everything below 0.75 alone.
    const half = ctx.createGain(),
      ceiling = ctx.createWaveShaper();
    half.gain.value = 0.5;
    ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) => {
      const x = i / 1024 - 2,
        over = Math.abs(x) - 0.75;
      return over > 0
        ? Math.sign(x) * (0.75 + 0.25 * Math.tanh(over / 0.25))
        : x;
    });
    out
      .connect(analyser)
      .connect(limiter)
      .connect(half)
      .connect(ceiling)
      .connect(ctx.destination);
    noise = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 0.12),
      ctx.sampleRate,
    );
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const a = ctx;
  unlock();
  return { a, out };
}
// Phones allow sound only from the end of a touch, and stop it after a call or
// in the background. Safari calls that state "interrupted".
export function unlock() {
  const a = ctx;
  if (!a || a.state === "running") return;
  a.resume().then(
    () => {
      if (a !== ctx) return;
      const play = waiting;
      waiting = undefined;
      play?.();
    },
    () => {},
  );
}
export function closeAudio() {
  const old = ctx;
  ctx = undefined;
  waiting = undefined;
  if (old) void old.close();
}
export function strike(
  type: Switch,
  code: string,
  release: boolean,
  volume: number,
  tone: Tone = "Stock",
  build: { finish: Finish; plate: Plate } = neutral,
) {
  if (!volume) return;
  const bus = audioBus();
  if (!bus) return;
  const { a } = bus;
  if (a.state !== "running") {
    // Sounds started now would pile up and play all at once later. Keep only
    // the latest press, and drop it if the sound takes too long to start. A
    // slow device can need more than a second.
    if (release) return;
    const pressed = performance.now();
    waiting = () => {
      if (a.state === "running" && performance.now() - pressed < 2000)
        strike(type, code, release, volume, tone, build);
    };
    return;
  }
  const trim = mix.keyboard * (code === "Space" ? mix.space : 1);
  if (!trim) return;
  out.gain.setTargetAtTime(volume, a.currentTime, 0.003);
  const [pitch, edge, attack, resonance, loudness] = profiles[tone];
  materialTone(build.finish, build.plate).forEach((db, i) => {
    chassis[i].gain.value = db;
  });
  const take = takeFor(type, code, release);
  if (take === null) return;
  if (!take && arriving(type)) {
    // The recording is better than a stand-in, so wait for it. A press that
    // would come noticeably late is dropped.
    if (release) return;
    const pressed = performance.now(),
      turn = ++early;
    void prepare(type).then(() => {
      if (turn === early && performance.now() - pressed < 300)
        strike(type, code, release, volume, tone, build);
    });
    return;
  }
  if (take) {
    const source = a.createBufferSource(),
      shelf = a.createBiquadFilter(),
      v = a.createGain();
    source.buffer = take.buffer;
    // Tones tune the recording gently. Stock plays it as recorded.
    source.playbackRate.value =
      take.speed * (1 + (pitch - 1) * 0.4) * (0.985 + Math.random() * 0.03);
    shelf.type = "highshelf";
    shelf.frequency.value = 1800;
    shelf.gain.value = 20 * Math.log10(edge * attack);
    v.gain.value = take.gain * trim * loudness * (0.94 + Math.random() * 0.12);
    source.connect(shelf).connect(v).connect(board);
    source.start(0, take.offset, take.duration);
    return;
  }
  const [body, contact, bump, click, tail, gain] = voices[type];
  const time = a.currentTime,
    big = /Space|Shift|Enter|Backspace/.test(code);
  const f =
      (code === "Space" ? 0.68 : big ? 0.84 : 1) *
      (0.96 + Math.random() * 0.09) *
      (release ? 1.4 : 1),
    power =
      trim *
      gain *
      loudness *
      (release ? 0.34 : 0.72) *
      (0.9 + Math.random() * 0.2);
  function impulse(
    hz: number,
    amp: number,
    len: number,
    delay = 0,
    tonal = false,
  ) {
    const t = time + delay,
      v = a.createGain();
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(
      Math.max(0.0001, amp * power),
      t + (tonal ? 0.0014 : 0.00065),
    );
    v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    v.connect(board);
    if (tonal) {
      const osc = a.createOscillator();
      osc.frequency.setValueAtTime(hz * f, t);
      osc.frequency.exponentialRampToValueAtTime(hz * f * 0.72, t + len);
      osc.connect(v);
      osc.start(t);
      osc.stop(t + len);
    } else {
      const src = a.createBufferSource(),
        filter = a.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.1;
      filter.frequency.value = hz * f;
      src.buffer = noise;
      src.connect(filter).connect(v);
      src.start(t, Math.random() * 0.01);
      src.stop(t + len);
    }
  }

  const delay = release ? 0 : click ? 0.012 : bump ? 0.007 : 0.003;
  const duration = tail * resonance * (release ? 0.54 : 1);
  // Stem friction and the bump occur before bottom-out. The return is lighter.
  if (!release) impulse(1180 * edge, 0.26 * attack, 0.028);
  if (click) {
    impulse(6100 * edge, click * attack, 0.016);
    impulse(3350 * edge, 0.16 * click * attack, 0.012, 0.002, true);
  }
  if (bump && !release) {
    impulse(1890 * edge, bump * attack, 0.022);
    impulse(810 * pitch, 0.16 * bump, 0.018, 0.001, true);
  }
  impulse(
    contact * edge * (release ? 1.32 : 1),
    0.9 * attack,
    0.038 * duration,
    delay,
  );
  impulse(body * pitch, 0.32, 0.073 * duration, delay, true);
  impulse(body * 2.23 * pitch, 0.14, 0.038 * duration, delay + 0.0007, true);
  impulse(153 * pitch, 0.12, 0.081 * duration, delay + 0.002, true);
  if (big) impulse(840 * edge, 0.53 * attack, 0.054 * duration, delay + 0.004);
  if (tone === "Marbly" || type === "North Pole") {
    impulse(1370 * pitch, 0.18, 0.032, delay + 0.004, true);
    impulse(2950 * edge, 0.55 * attack, 0.017, delay + 0.009);
  }
  if (tone === "Creamy" || type === "Creamy Yellow") {
    impulse(590 * pitch, 0.54, 0.058 * duration, delay + 0.003);
    impulse(415 * pitch, 0.084, 0.056 * duration, delay + 0.003, true);
  }
}
// A light simulation of how the case and plate color a key press, not a
// measurement. Gains in dB: low shelf, middle, high shelf.
const caseTone: Record<Finish, number[]> = {
  "Matte Plastic": [0, 0, 0],
  Polycarbonate: [1, 0.4, -1.8],
  "Anodized Aluminum": [-0.6, 0.6, 1.6],
  "Brushed Metal": [-0.6, 0.8, 1.9],
  Acrylic: [0.2, 1, 0.9],
  Wood: [1.7, 0, -1.4],
};
const plateTone: Record<Plate, number[]> = {
  Aluminum: [0, 0, 0],
  Brass: [-0.4, 1, 1.4],
  FR4: [0.5, 0, -0.9],
  Polycarbonate: [1.3, -0.4, -1.9],
  POM: [1.8, -0.8, -2.5],
};
const neutral = { finish: "Matte Plastic", plate: "Aluminum" } as const;
export function materialTone(finish: Finish, plate: Plate) {
  return caseTone[finish].map((db, i) => db + plateTone[plate][i]);
}
// Original Web Audio approximations. Resonance, impact, tactile, click, decay, level.
const voices: Record<Switch, number[]> = {
  Linear: [278, 1530, 0, 0, 1, 1],
  Tactile: [338, 1660, 0.99, 0, 0.9, 1],
  Clicky: [370, 2360, 0, 1.1, 0.82, 0.94],
  "Creamy Yellow": [248, 1030, 0, 0, 1.12, 0.97],
  "Creamy Blue": [290, 1310, 0.63, 0, 1.05, 1],
  "Oil King": [187, 900, 0, 0, 1.29, 1.04],
  "Milky Yellow": [310, 1160, 0, 0, 0.94, 0.93],
  "Silent Red": [214, 760, 0, 0, 0.55, 0.43],
  "North Pole": [396, 1770, 0, 0, 0.83, 0.93],
  // Stand-ins while a recording loads or when it is unavailable.
  "Topre Purple Hybrid": [205, 820, 0.3, 0, 0.9, 0.9],
  "EG Oreo": [225, 880, 0.45, 0, 0.85, 0.9],
  "Keychron K10 Linear": [262, 1420, 0, 0, 0.95, 0.95],
  "Gateron Yellow (modded)": [226, 1120, 0, 0, 0.9, 0.95],
  "Rainy 75": [196, 940, 0, 0, 1.15, 0.95],
  "Epomaker SK71": [232, 980, 0, 0, 1.05, 0.95],
  "Gateron Red": [270, 1400, 0, 0, 0.92, 0.95],
  "Cherry MX Black": [300, 1720, 0, 0, 0.86, 0.95],
  "Cherry MX Red": [285, 1560, 0, 0, 0.9, 0.95],
  "Gateron Brown": [220, 900, 0.5, 0, 0.95, 0.95],
  "WS Brown": [290, 1500, 0.7, 0, 0.85, 0.95],
  "Varmilo Miya": [250, 1240, 0.6, 0, 0.95, 0.95],
  "Cherry MX Blue": [360, 2300, 0, 1, 0.82, 0.92],
  "Kailh Box Jade": [370, 2450, 0, 1.15, 0.8, 0.92],
  "Custom Keyboard": [260, 1180, 0, 0, 0.6, 0.85],
};
// Tuning can be applied independently to every switch.
const profiles: Record<Tone, number[]> = {
  Stock: [1, 1, 1, 1, 1],
  Creamy: [0.91, 0.67, 0.69, 1.17, 0.96],
  Thocky: [0.71, 0.77, 0.86, 1.35, 1.07],
  Clacky: [1.34, 1.37, 1.25, 0.74, 0.88],
  Marbly: [1.14, 1.02, 1, 0.93, 0.94],
  Muted: [0.93, 0.58, 0.48, 0.57, 0.49],
};
