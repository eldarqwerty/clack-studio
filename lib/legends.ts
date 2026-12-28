import * as T from "three";
import { Art, Config, Key } from "./board";
import { physical } from "./typing";
const letters = Object.fromEntries(
  [..."йцукенгшщзхъфывапролджэячсмитьбю"].map((ch) => [
    physical(ch),
    ch.toUpperCase(),
  ]),
);
letters.Backquote = "Ё";
export function engravingFor(k: Key, c: Config) {
  if (!c.labels || c.language === "Blank") return "";
  if (k.code === "Space") return c.spaceText;
  const rus = letters[k.code];
  return !rus || c.language === "English"
    ? k.label
    : c.language === "Russian"
      ? rus
      : k.label.split(" ").at(-1) + " " + rus;
}
// The Win key prints four squares instead of its text label.
export const hasIcon = (k: Key) => k.label === "Win";
export function winSquares(x: number, y: number, size: number) {
  const side = size * 0.45,
    step = size - side;
  return [0, 1, 2, 3].map((i) => ({
    x: x + (i % 2) * step,
    y: y + Math.floor(i / 2) * step,
    side,
  }));
}
// The longest layout has 104 keys, so the last row of the 11 by 11 atlas is
// free. The spacebar uses it to print at the same sharpness as other keys.
export const spaceTiles = 6;
function font(f: Config["font"], size: number) {
  const [weight, family] = {
    Classic: ["600", "Arial"],
    Minimal: ["300", "sans-serif"],
    Bold: ["900", "Arial Black, Arial"],
    Rounded: ["700", "Arial Rounded MT Bold, Trebuchet MS, sans-serif"],
    Monospace: ["500", "'IBM Plex Mono', monospace"],
    Retro: ["bold", "Georgia,serif"],
    Futuristic: ["italic 800", "Verdana,sans-serif"],
  }[f];
  return weight + " " + size + "px " + family;
}
export function printing(
  keys: Key[],
  atlas: T.CanvasTexture,
  logo: T.CanvasTexture,
  wake: () => void,
) {
  const original = document.createElement("canvas");
  original.width = 1024;
  original.height = 128;
  original.getContext("2d")!.drawImage(logo.image, 0, 0);
  let id = 0,
    sig = "",
    previous: Config["art"] | undefined;
  function redraw(c: Config) {
    const key = [
      c.language,
      c.labels,
      c.mark,
      c.font,
      c.fontSize,
      c.position,
      c.spaceFont,
      c.spaceText,
    ].join("|");
    if (key === sig && previous === c.art) return;
    sig = key;
    previous = c.art;
    const job = ++id;
    const ctx = atlas.image.getContext("2d")!,
      size = atlas.image.width / 11;
    ctx.clearRect(0, 0, atlas.image.width, atlas.image.height);
    function draw(
      dest: T.CanvasTexture,
      art: Art,
      x: number,
      y: number,
      w: number,
      h: number,
      aspect: number,
    ) {
      const img = new Image();
      img.onload = () => {
        if (id !== job) return;
        const g = dest.image.getContext("2d")!;
        const ratio = img.width / img.height / aspect;
        const a = w * Math.min(1, ratio) * art.scale,
          b = h * Math.min(1, 1 / ratio) * art.scale;
        g.save();
        g.beginPath();
        g.rect(x + 3, y + 3, w - 6, h - 6);
        g.clip();
        g.drawImage(
          img,
          x + (w - a + art.x * w) / 2,
          y + (h - b + art.y * h) / 2,
          a,
          b,
        );
        g.restore();
        dest.needsUpdate = true;
        wake();
      };
      img.src = art.src;
    }
    const front = logo.image.getContext("2d")!;
    front.clearRect(0, 0, 1024, 128);
    if (c.art.Case) draw(logo, c.art.Case, 0, 0, 1024, 128, 8);
    else front.drawImage(original, 0, 0);
    logo.needsUpdate = true;
    keys.forEach((k, i) => {
      const space = k.code === "Space",
        x = space ? 0 : (i % 11) * size,
        y = space ? 10 * size : Math.floor(i / 11) * size,
        wide = space ? spaceTiles * size : size,
        aspect = (k.w - 0.27) / 0.73 / k.h;
      if (c.art[k.code]) {
        draw(atlas, c.art[k.code], x, y, wide, size, aspect);
        return;
      }
      const label = engravingFor(k, c);
      if (!label) return;
      const double = !space && label.includes(" ") && label !== "Caps Lock";
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.rect(4, 4, wide - 8, size - 8);
      ctx.clip();
      const w = 256 * aspect * k.h,
        h = 256 * k.h;
      ctx.scale(wide / w, size / h);
      ctx.fillStyle = "#fff";
      ctx.textBaseline = "middle";
      const pos = space
        ? 1
        : ["Top left", "Center", "Bottom right"].indexOf(c.position);
      ctx.textAlign = (["left", "center", "right"] as const)[pos];
      const left = [27, w / 2, w - 27][pos];
      ctx.font = font(
        space ? c.spaceFont : c.font,
        (space ? 56 : double ? 65 : label.length === 1 ? 90 : 57) * c.fontSize,
      );
      if (hasIcon(k)) {
        const icon = 58 * c.fontSize;
        for (const s of winSquares(
          left - (icon * pos) / 2,
          [83, h / 2, h - 83][pos] - icon / 2,
          icon,
        ))
          ctx.fillRect(s.x, s.y, s.side, s.side);
      } else if (double) {
        const [a, b] = label.split(" ");
        ctx.fillText(a, left, h * 0.3, w - 54);
        ctx.fillText(b, left, h * 0.7, w - 54);
      } else ctx.fillText(label, left, [83, h / 2, h - 83][pos], w - 54);
      ctx.restore();
    });
    atlas.needsUpdate = true;
  }
  return {
    redraw,
    dispose() {
      id++;
    },
  };
}
