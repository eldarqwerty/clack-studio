import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Config } from "./board";
import { scope } from "./audio";
import { currentWpm, useStore } from "./store";

export function hardware(base: T.Group, initial: Config, x: number, z: number) {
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
  panel.width = 320;
  panel.height = 208;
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
  if (initial.lcd) {
    const bezel = new T.Mesh(
      new RoundedBoxGeometry(2.17, 0.2, 1.5, 3, 0.095),
      black,
    );
    bezel.position.set(x, 0.355, z);
    base.add(bezel);
    const display = new T.Mesh(new T.PlaneGeometry(1.96, 1.275), glass);
    display.position.set(x, 0.46, z);
    display.rotation.x = -Math.PI / 2;
    base.add(display);
  }
  if (initial.knob) {
    gear.position.set(x, 0.28, z + (initial.lcd ? 1.95 : 0));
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
    alloy.color.set(
      {
        Silver: "#dadfe3",
        Black: "#343438",
        Gold: "#ffc25a",
        Orange: "#ff611a",
        "Brushed Aluminum": "#a4a5a4",
      }[c.metal],
    );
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
    if (!c.lcd || now - last < 0.048) return;
    const speed = currentWpm();
    phase += Math.min(0.12, now - last) * (1.5 + speed * 0.19);
    last = now;
    ctx.fillStyle = "#07090c";
    ctx.fillRect(0, 0, 320, 208);
    ctx.fillStyle = ctx.strokeStyle = c.displayColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    function text(value: string, size = 60, y = 108) {
      ctx.font = "bold " + size + "px monospace";
      ctx.fillText(value, 160, y, 292);
    }
    const date = new Date();
    if (now < until) {
      text(muted ? "MUTED" : Math.round(100 * volume) + "%", 64, 82);
      ctx.fillRect(30, 147, 260 * Math.max(0, v), 10);
    } else
      switch (c.face) {
        case "Digital Clock":
          text(date.toLocaleTimeString("en-GB"), 58);
          break;
        case "Analog Clock": {
          ctx.save();
          ctx.translate(160, 104);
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
          text(String(speed), 92, 82);
          text("WPM", 30, 158);
          break;
        case "Audio Visualizer": {
          const meter = scope();
          freq.fill(0);
          meter?.getByteFrequencyData(freq);
          for (let i = 0; i < 32; i++) {
            const h = 4 + freq[Math.floor(i * i * 0.42)] * 0.68;
            ctx.fillRect(3 + 10 * i, 190 - h, 7, h);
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
          const left = 96 + Math.round(Math.sin(now * 1.45) * 12);
          rows.forEach((row, j) =>
            [...row].forEach((p, i) => {
              if (p === "#" && !(blink && j === 4))
                ctx.fillRect(left + i * 12, 22 + j * 12 - frame * 4, 12, 12);
            }),
          );
          for (let i = 0; i < 2; i++) {
            const y = 139 + (i === frame ? 0 : 17);
            ctx.fillRect(left + 12 + i * 72, y, 36, 18);
          }
          ctx.fillRect(43, 181, 234, 5);
          break;
        }
        case "Pixel Animation":
          for (let i = 0; i < 22; i++)
            for (let j = 0; j < 13; j++)
              if (Math.sin(Math.hypot(i - 11, j - 6) * 1.1 - now * 3) > 0.15)
                ctx.fillRect(8 + i * 14, 12 + j * 14, 11, 11);
          break;
        case "Custom Text":
          text(c.displayText);
          break;
        default:
          text("CLACK", 84);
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
