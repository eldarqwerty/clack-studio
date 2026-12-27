"use client";
import {
  Art,
  Config,
  capMaterials,
  profiles,
  typefaces,
  metals,
  engraving,
  faces,
  configSchema,
} from "@/lib/board";
import { useStore } from "@/lib/store";

async function compress(file: File) {
  if (
    !["image/jpeg", "image/webp", "image/png"].includes(file.type) ||
    file.size > 12000000
  )
    throw Error("Choose a PNG, JPEG or WebP under 12 MB");
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    for (const max of [384, 288, 192, 128]) {
      const ratio = Math.min(1, max / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
      const src = canvas.toDataURL("image/webp", 0.86);
      if (src.length <= 115000) return src;
    }
    throw Error("Image is too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}
function ImageControl({ code }: { code: string }) {
  const art = useStore((s) => s.c.art[code]);
  function update(a?: Art) {
    const { change, c, toast } = useStore.getState();
    const next = { ...c.art };
    if (a) next[code] = a;
    else delete next[code];
    if (!configSchema.safeParse({ ...c, art: next }).success)
      return toast("Image storage full. Remove an image first.");
    change({ art: next, ...(code === "Case" && a ? { mark: true } : {}) });
  }
  return (
    <div className="artControl">
      <label>
        {code === "Case" ? "Front logo" : code + " image"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file)
              try {
                update({ src: await compress(file), x: 0, y: 0, scale: 1 });
              } catch (error) {
                useStore.getState().toast((error as Error).message);
              }
          }}
        />
      </label>
      {art && (
        <>
          {(["scale", "x", "y"] as const).map((k) => (
            <label key={k}>
              {k === "scale" ? "Scale" : k.toUpperCase()}
              <input
                type="range"
                min={k === "scale" ? 0.15 : -1}
                max={k === "scale" ? 3 : 1}
                step=".01"
                value={art[k]}
                onChange={(e) => update({ ...art, [k]: +e.target.value })}
              />
            </label>
          ))}
          <button className="btn small outline" onClick={() => update()}>
            Remove image
          </button>
        </>
      )}
    </div>
  );
}
export default function Advanced({
  details,
  selected,
}: {
  details?: boolean;
  selected?: string;
}) {
  const { c, change } = useStore();
  function pick(label: string, key: keyof Config, items: readonly string[]) {
    return (
      <label>
        {label}
        <select
          className="field"
          value={String(c[key])}
          onChange={(e) =>
            change({
              [key]: e.target.value,
              ...(key === "language" ? { labels: true } : {}),
            })
          }
        >
          {items.map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
      </label>
    );
  }
  function input(
    label: string,
    key: keyof Config,
    type: string,
    extra: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) {
    return (
      <label>
        {label}
        <input
          className={type === "text" ? "field" : ""}
          type={type}
          value={String(c[key] ?? c.logo)}
          onChange={(e) =>
            change({
              [key]: type === "range" ? +e.target.value : e.target.value,
            })
          }
          {...extra}
        />
      </label>
    );
  }
  function toggle(label: string, k: "lcd" | "knob") {
    return (
      <label>
        {label}
        <input
          type="checkbox"
          checked={c[k]}
          onChange={(e) => change({ [k]: e.target.checked })}
        />
      </label>
    );
  }
  if (details)
    return (
      <div className="advanced">
        <details open>
          <summary>Hardware</summary>
          {toggle("LCD display", "lcd")}
          {c.lcd && (
            <>
              {pick("Display mode", "face", faces)}
              {c.face === "Custom Text" &&
                input("Display text", "displayText", "text", { maxLength: 20 })}
              {input("Display color", "displayColor", "color")}
              {input("LCD brightness", "luminance", "range", {
                min: 0.05,
                max: 1,
                step: 0.01,
              })}
            </>
          )}
          {toggle("Rotary knob", "knob")}
          {c.knob && (
            <>
              {pick("Knob finish", "metal", metals)}
              <p>Drag or scroll on the knob to adjust volume. Tap to mute.</p>
            </>
          )}
        </details>
        <details>
          <summary>Case artwork</summary>
          <ImageControl code="Case" />
        </details>
      </div>
    );
  return (
    <div className="advanced">
      <details open>
        <summary>Material & profile</summary>
        {pick("Material", "cap", capMaterials)}
        {pick("Profile", "profile", profiles)}
      </details>
      <details>
        <summary>Engraving</summary>
        {pick("Language", "language", engraving)}
        {pick("Font", "font", typefaces)}
        {input("Type size", "fontSize", "range", {
          min: 0.55,
          max: 1.5,
          step: 0.01,
        })}
        {pick("Position", "position", ["Top left", "Center", "Bottom right"])}
        {input("Ink", "legend", "color")}
        {selected ? (
          <>
            <label>
              {selected} ink
              <input
                type="color"
                value={c.inks[selected] || c.legend}
                onChange={(e) =>
                  change({ inks: { ...c.inks, [selected]: e.target.value } })
                }
              />
            </label>
            {c.inks[selected] && (
              <button
                className="btn small outline"
                onClick={() => {
                  const inks = { ...c.inks };
                  delete inks[selected];
                  change({ inks });
                }}
              >
                Reset key ink
              </button>
            )}
          </>
        ) : (
          <p>Select a key to change its ink.</p>
        )}
      </details>
      <details>
        <summary>Spacebar</summary>
        {input("Text", "spaceText", "text", { maxLength: 30 })}
        {pick("Typeface", "spaceFont", typefaces)}
        {input("Text color", "spaceInk", "color")}
      </details>
      <details>
        <summary>Key artwork</summary>
        <ImageControl code="Escape" />
        {selected && selected !== "Escape" ? (
          <ImageControl code={selected} />
        ) : (
          <p>Select another key for custom artwork.</p>
        )}
      </details>
    </div>
  );
}
