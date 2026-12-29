import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { boardFor, Config, metalColors } from "./board";
import { scope } from "./audio";
import { currentWpm, useStore } from "./store";

// The panel is drawn at this many pixels per key.
const dots = 212;
export function hardware(
  base: T.Group,
  { knob, lcd }: ReturnType<typeof boardFor>,
) {
  const gear = new T.Group();
  const alloy = new T.MeshStandardMaterial({
    metalness: 0.84,
    roughness: 0.24,
  });
  const black = new T.MeshStandardMaterial({
    color: 0x151619,
    metalness: 0.45,
    roughness: 0.33,
  });
  const lamp = new T.MeshBasicMaterial();
  const panel = document.createElement("canvas");
  const W = (panel.width = Math.round((lcd?.w ?? 1) * dots)),
    H = (panel.height = Math.round((lcd?.h ?? 1) * dots)),
    cx = W / 2,
    cy = H / 2,
    tall = H > W;
  const ctx = panel.getContext("2d")!;
  const map = new T.CanvasTexture(panel);
  map.colorSpace = T.SRGBColorSpace;
  const glass = new T.MeshPhysicalMaterial({
    color: 0x08090c,
    roughness: 0.16,
    clearcoat: 1,
    emissiveMap: map,
    emissive: 0xffffff,
  });
  if (lcd) {
    // Raised almost to the keycaps, so the row in front does not hide it.
    const bezel = new T.Mesh(
      new RoundedBoxGeometry(lcd.w - 0.07, 0.56, lcd.h - 0.07, 3, 0.09),
      black,
    );
    bezel.position.set(lcd.x, 0.52, lcd.z);
    base.add(bezel);
    const display = new T.Mesh(
      new T.PlaneGeometry(lcd.w - 0.17, lcd.h - 0.17),
      glass,
    );
    display.position.set(lcd.x, 0.805, lcd.z);
    display.rotation.x = -Math.PI / 2;
    base.add(display);
  }
  if (knob) {
    gear.position.set(knob.x + 0.03, 0.25, knob.z - 0.03);
    gear.scale.set(0.64, 0.98, 0.64);
    base.add(gear);
    const outline = [
      [0, 0],
      [0.81, 0],
      [0.83, 0.04],
      [0.83, 0.09],
      [0.77, 0.13],
      [0.77, 0.55],
      [0.73, 0.61],
      [0.61, 0.61],
      [0.58, 0.6],
      [0, 0.6],
    ];
    const body = new T.Mesh(
      new T.LatheGeometry(
        outline.map(([r, y]) => new T.Vector2(r, y)),
        80,
      ),
      alloy,
    );
    gear.add(body);
    const ribs = new T.InstancedMesh(
      new T.BoxGeometry(0.021, 0.397, 0.027),
      alloy,
      96,
    );
    const m = new T.Matrix4();
    for (let i = 0; i < 96; i++) {
      const a = (i * Math.PI) / 48;
      ribs.setMatrixAt(
        i,
        m
          .makeRotationY(a)
          .setPosition(0.774 * Math.sin(a), 0.342, 0.774 * Math.cos(a)),
      );
    }
    gear.add(ribs);
    const marker = new T.Mesh(
      new RoundedBoxGeometry(0.066, 0.024, 0.26, 2, 0.012),
      lamp,
    );
    marker.position.set(0, 0.613, -0.485);
    gear.add(marker);
  }
  const freq = new Uint8Array(512);
  let prev = -2,
    until = 0,
    last = -1,
    phase = 0;
  function configure(c: Config) {
    alloy.color.set(metalColors[c.metal]);
    alloy.roughness = c.metal === "Brushed Aluminum" ? 0.54 : 0.24;
    glass.emissiveIntensity = c.luminance;
    lamp.color.set(useStore.getState().muted ? "#ff3626" : c.displayColor);
    last = -1;
  }
  function update(c: Config) {
    const { volume, muted } = useStore.getState(),
      v = muted ? -1 : volume;
    const now = performance.now() / 1000;
    if (prev !== v) {
      if (prev !== -2) until = now + 1.6;
      prev = v;
      gear.rotation.y = (0.5 - Math.max(0, v)) * 4.7;
      lamp.color.set(muted ? "#ff3626" : c.displayColor);
      last = -1;
    }
    if (!lcd || now - last < 0.048) return;
    const speed = currentWpm();
    phase += Math.min(0.12, now - last) * (1.5 + speed * 0.19);
    last = now;
    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = ctx.strokeStyle = c.displayColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Positions are measured from the middle of the panel.
    function text(value: string, size = 60, y = 4) {
      ctx.font = "bold " + size + "px monospace";
      ctx.fillText(value, cx, cy + y, W - 24);
    }
    // Words run along the longer side of the panel.
    function words(value: string, size: number) {
      ctx.save();
      ctx.translate(cx, cy);
      if (tall) ctx.rotate(-Math.PI / 2);
      ctx.font = "bold " + size + "px monospace";
      ctx.fillText(value, 0, 4, Math.max(W, H) - 24);
      ctx.restore();
    }
    const date = new Date();
    if (now < until) {
      text(muted ? "MUTED" : Math.round(100 * volume) + "%", 64, -22);
      ctx.fillRect(24, cy + 43, (W - 48) * Math.max(0, v), 10);
    } else
      switch (c.face) {
        case "Digital Clock": {
          const parts = date.toLocaleTimeString("en-GB").split(":");
          if (W > H) text(parts.join(":"), 84);
          else if (tall) parts.forEach((p, i) => text(p, 104, (i - 1) * 116));
          else text(parts.slice(0, 2).join(":"), 66);
          break;
        }
        case "Analog Clock": {
          ctx.save();
          ctx.translate(cx, cy);
          for (let i = 0; i < 12; i++) {
            ctx.fillRect(-3, -96, 6, 11);
            ctx.rotate(Math.PI / 6);
          }
          for (const [f, l, w] of [
            [date.getHours() / 12 + date.getMinutes() / 720, 51, 10],
            [date.getMinutes() / 60, 76, 6],
            [date.getSeconds() / 60, 84, 3],
          ]) {
            ctx.save();
            ctx.rotate(f * Math.PI * 2);
            ctx.fillRect(-w / 2, -l, w, l + 10);
            ctx.restore();
          }
          ctx.restore();
          break;
        }
        case "Current WPM":
          text(String(speed), 92, -22);
          text("WPM", 30, 54);
          break;
        case "Audio Visualizer": {
          const meter = scope();
          freq.fill(0);
          meter?.getByteFrequencyData(freq);
          const bars = Math.floor((W - 16) / 10);
          for (let i = 0; i < bars; i++) {
            const band = (i * 32) / bars,
              h = 4 + freq[Math.floor(band * band * 0.42)] * 0.0033 * H;
            ctx.fillRect(9 + 10 * i, H - 18 - h, 7, h);
          }
          break;
        }
        case "Pixel Cat": {
          const frame = Math.floor(phase) % 2,
            blink = now % 4.2 < 0.18;
          const rows = [
            "##       ##",
            "#.#     #.#",
            "#..#####..#",
            "#.........#",
            "#.##...##.#",
            "#.........#",
            "#....#....#",
            "##.......##",
            "  #######  ",
          ];
          const left = cx - 64 + Math.round(Math.sin(now * 1.45) * 12),
            up = cy - 104;
          rows.forEach((row, j) =>
            [...row].forEach((p, i) => {
              if (p === "#" && !(blink && j === 4))
                ctx.fillRect(
                  left + i * 12,
                  up + 22 + j * 12 - frame * 4,
                  12,
                  12,
                );
            }),
          );
          for (let i = 0; i < 2; i++) {
            const y = up + 139 + (i === frame ? 0 : 17);
            ctx.fillRect(left + 12 + i * 72, y, 36, 18);
          }
          ctx.fillRect(cx - 84, up + 181, 168, 5);
          break;
        }
        case "Pixel Animation": {
          const columns = Math.floor((W - 16) / 14),
            lines = Math.floor((H - 16) / 14);
          for (let i = 0; i < columns; i++)
            for (let j = 0; j < lines; j++)
              if (
                Math.sin(
                  Math.hypot(i - columns / 2, j - lines / 2) * 1.1 - now * 3,
                ) > 0.15
              )
                ctx.fillRect(
                  cx + (i - columns / 2) * 14,
                  cy + (j - lines / 2) * 14,
                  11,
                  11,
                );
          break;
        }
        case "Custom Text":
          words(c.displayText, 72);
          break;
        default:
          words("CLACK", 96);
      }
    map.needsUpdate = true;
  }
  return {
    gear,
    configure,
    update,
    dispose: () => {
      map.dispose();
      glass.dispose();
      alloy.dispose();
      black.dispose();
      lamp.dispose();
    },
  };
}
