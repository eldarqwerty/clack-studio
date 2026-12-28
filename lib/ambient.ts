import { audioBus } from "./audio";
export const ambiences = [
  "None",
  "Rainy Window",
  "Night Room",
  "Cozy Cafe",
  "Fireplace",
  "Thunderstorm",
  "Brown Noise",
  "Forest",
  "Ocean Waves",
] as const;
export type Ambient = (typeof ambiences)[number];
// Short names for the volume control next to the ambience selector.
export const ambientNames: Record<Ambient, string> = {
  None: "Ambient",
  "Rainy Window": "Rain",
  "Night Room": "Night",
  "Cozy Cafe": "Cafe",
  Fireplace: "Fire",
  Thunderstorm: "Storm",
  "Brown Noise": "Noise",
  Forest: "Forest",
  "Ocean Waves": "Ocean",
};
// Generate the sound bed and the occasional transients independently.
// Periodic filters keep moving across noise buffer boundaries.
export function atmosphere(kind: Ambient, amount: number) {
  if (kind === "None") return;
  const bus = audioBus();
  if (!bus) return;
  const { a, out } = bus,
    master = a.createGain(),
    nodes: AudioScheduledSourceNode[] = [];
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(amount, a.currentTime + 0.5);
  master.connect(out);
  const rand = Math.random;
  const buf = a.createBuffer(2, a.sampleRate * 6, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let j = 0; j < d.length; j++) d[j] = 2 * rand() - 1;
  }
  function noise(hz: number, amp: number, q: number, mod = 0, brown = false) {
    const source = a.createBufferSource(),
      filter = a.createBiquadFilter(),
      gain = a.createGain();
    source.buffer = buf;
    source.loop = true;
    filter.type = brown ? "lowpass" : "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = q;
    gain.gain.value = amp;
    source.connect(filter).connect(gain).connect(master);
    source.start(0, rand() * 5);
    nodes.push(source);
    if (mod) {
      for (const r of [1, 1.57]) {
        const lfo = a.createOscillator(),
          depth = a.createGain();
        lfo.frequency.value = mod * r;
        depth.gain.value = amp * 0.41;
        lfo.connect(depth).connect(gain.gain);
        lfo.start();
        nodes.push(lfo);
      }
    }
  }
  function puff(
    hz: number,
    amp: number,
    len: number,
    q: number,
    pitch?: number,
  ) {
    const t = a.currentTime,
      v = a.createGain(),
      pan = a.createStereoPanner(),
      filter = a.createBiquadFilter();
    const s = pitch ? a.createOscillator() : a.createBufferSource();
    if (s instanceof OscillatorNode) {
      s.frequency.value = hz;
      s.frequency.exponentialRampToValueAtTime(pitch!, t + len);
    } else {
      s.buffer = buf;
      s.loop = true;
    }
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = q;
    pan.pan.value = rand() * 1.7 - 0.85;
    v.gain.value = 0.00001;
    v.gain.exponentialRampToValueAtTime(amp, t + Math.min(0.14, len * 0.13));
    v.gain.exponentialRampToValueAtTime(0.00001, t + len);
    s.connect(filter).connect(v).connect(pan).connect(master);
    if (s instanceof OscillatorNode) s.start();
    else s.start(t, rand() * 3);
    s.stop(t + len);
    nodes.push(s);
    s.onended = () => {
      const i = nodes.indexOf(s);
      if (i >= 0) nodes.splice(i, 1);
      s.disconnect();
      filter.disconnect();
      v.disconnect();
      pan.disconnect();
    };
  }
  const storm = kind === "Thunderstorm",
    rain = storm || kind === "Rainy Window";
  if (rain) {
    noise(1100, 0.21, 0.6, 0.12);
    noise(4700, 0.061, 0.45, 0.23);
    noise(240, 0.24, 0.8);
  }
  if (kind === "Night Room") {
    noise(180, 0.18, 0.55, 0.13);
    noise(880, 0.042, 0.9, 0.2);
  }
  if (kind === "Cozy Cafe") {
    noise(380, 0.28, 0.85, 0.53);
    noise(900, 0.12, 2, 0.41);
    noise(2300, 0.046, 0.6, 0.16);
  }
  if (kind === "Fireplace") {
    noise(210, 0.52, 0.55, 0.55);
    noise(1300, 0.1, 0.6, 0.8);
  }
  if (kind === "Forest") {
    noise(720, 0.12, 0.7, 0.2);
    noise(260, 0.26, 0.5, 0.12);
    noise(3200, 0.035, 1, 0.31);
  }
  if (kind === "Ocean Waves") {
    noise(520, 0.36, 0.33, 0.106);
    noise(1700, 0.16, 0.6, 0.103);
    noise(117, 0.64, 0.5, 0.1);
  }
  if (kind === "Brown Noise") {
    const b = a.createBuffer(2, a.sampleRate * 10, a.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      let y = 0;
      for (let i = 0; i < d.length; i++) {
        y = 0.997 * y + 0.006 * (2 * rand() - 1);
        d[i] = y;
      }
      const wrap = d[d.length - 1] - d[0];
      for (let i = 0; i < 3000; i++) d[i] += wrap * (1 - i / 3000);
    }
    const n = a.createBufferSource();
    n.buffer = b;
    n.loop = true;
    n.connect(master);
    n.start();
    nodes.push(n);
  }
  let timer = 0,
    thunder = a.currentTime + 4;
  function events() {
    let delay = 1;
    if (rain) {
      puff(800 + rand() * 2700, 0.05 + rand() * 0.18, 0.06 + rand() * 0.24, 4);
      delay = 0.02 + rand() * 0.09;
      if (storm && a.currentTime > thunder) {
        puff(79, 2.6, 5.7, 0.7);
        puff(136, 1.3, 3, 0.9);
        thunder += 9 + rand() * 16;
      }
    } else if (kind === "Fireplace") {
      puff(
        650 + rand() * 4000,
        0.09 + rand() * 0.34,
        0.018 + rand() * 0.115,
        0.7,
      );
      delay = 0.03 + rand() ** 3 * 0.65;
    } else if (kind === "Cozy Cafe") {
      puff(290 + rand() * 430, 0.26, 0.85, 4);
      delay = 0.22 + rand() * 0.42;
      if (rand() < 0.125) puff(2550, 0.013, 0.34, 2, 2240);
    } else if (kind === "Forest") {
      const hz = 2380 + rand() * 800;
      puff(hz, 0.017, 0.23, 1, hz * (rand() < 0.5 ? 0.68 : 1.4));
      delay = rand() < 0.48 ? 0.21 : 1 + rand() * 6;
    } else if (kind === "Night Room") {
      puff(4250, 0.004, 0.16, 4, 4160);
      delay = rand() < 0.62 ? 0.19 : 2 + rand() * 3;
    } else return;
    timer = window.setTimeout(events, 1000 * delay);
  }
  events();
  return {
    volume(n: number) {
      master.gain.setTargetAtTime(n, a.currentTime, 0.04);
    },
    stop() {
      clearTimeout(timer);
      master.gain.setTargetAtTime(0, a.currentTime, 0.015);
      for (const n of nodes) n.stop(a.currentTime + 0.09);
      window.setTimeout(() => master.disconnect(), 115);
    },
  };
}
