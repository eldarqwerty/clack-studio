"use client";
import { cloud } from "@/lib/cloud";
import { useEffect, useState, useRef } from "react";
import { motion } from "motion/react";
import {
  Undo2,
  Redo2,
  Shuffle,
  RotateCcw,
  Copy,
  Share2,
  Camera,
  Download,
  Maximize,
  Minimize,
  Layers3,
  Plus,
  Minus,
  Paintbrush,
  EyeOff,
  Eye,
  Check,
  ChevronDown,
  Rotate3D,
  Globe,
} from "lucide-react";
import Advanced from "@/components/Advanced";
import Board, { View } from "@/components/Board";
import { LayoutPicker, TonePicker } from "@/components/Controls";
import {
  Layers,
  MaterialNote,
  SoundNote,
  Switches,
  Volume,
} from "@/components/Common";
import { Modal } from "@/components/Modal";
import { PublishDialog } from "@/components/Publish";
import {
  cases,
  color,
  Config,
  finishes,
  finishInfo,
  plates,
  plateInfo,
  qualities,
  qualityInfo,
  groups,
  initial,
  Key,
  lights,
  presets,
} from "@/lib/board";
import { editable, useStore } from "@/lib/store";
import { saveBuild, share, readShare } from "@/lib/library";

const caseOrder = [
  "Matte Plastic",
  "Polycarbonate",
  "Anodized Aluminum",
  "Brushed Metal",
  "Acrylic",
  "Wood",
] as const;
const tabs = ["Case", "Keycaps", "Switches", "Lighting", "Details"];
const names = ["Main keys", "Modifiers", "Accents", "Space", "Enter", "Escape"];
function Color({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="colorField">
      {label}
      <span>
        <small>{value.toUpperCase()}</small>
        <input
          aria-label={label}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
    </label>
  );
}
function Range({
  label,
  value,
  max = 1,
  min = 0,
  onChange,
}: {
  label: string;
  value: number;
  max?: number;
  min?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="range">
      {label}
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step=".01"
        value={value}
        onChange={(e) => onChange(+e.target.value)}
      />
      <small>{Math.round(value * 100)}%</small>
    </label>
  );
}
export default function Studio() {
  const { c, change, undo, past, future, name, id, live, toast, user, ready } =
    useStore();
  const [tab, setTab] = useState(0),
    [selected, select] = useState<Key>(),
    [brush, brushMode] = useState(false),
    [paint, setPaint] = useState("#ff501a");
  useEffect(() => {
    select(undefined);
  }, [c.size]);
  const [exp, split] = useState(0),
    [view, camera] = useState<{ name: View }>({ name: "Studio" }),
    [full, fullscreen] = useState(false);
  const [photo, shoot] = useState(false),
    [hidden, hide] = useState(false),
    [lux, setLux] = useState(1);
  const [angle, angleName] = useState<View>("Studio");
  useEffect(() => {
    if (!view.name.startsWith("Zoom")) angleName(view.name);
  }, [view]);
  const [modal, show] = useState(""),
    [busy, setBusy] = useState(false);
  const capture = useRef<(() => HTMLCanvasElement) | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const preset = presets.find((p) =>
    (Object.keys(c) as (keyof Config)[]).every((k) =>
      k === "size" || k === "tone" || k === "switch"
        ? true
        : k === "paint" || k === "art" || k === "inks"
          ? Object.keys(c[k]).length === 0
          : c[k] === p.config[k],
    ),
  );
  useEffect(() => {
    if (ready) readShare();
  }, [ready]);
  useEffect(() => {
    const save = () => show("Save build");
    const keys = (e: KeyboardEvent) => {
      if (modal || editable(e.target)) return;
      if (e.key === "Escape") {
        if (hidden) hide(false);
        else if (photo) {
          shoot(false);
          setLux(1);
        } else if (full) fullscreen(false);
        else {
          brushMode(false);
          select(undefined);
          split(0);
        }
      }
      if (!e.metaKey && !e.ctrlKey) return;
      if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo(e.shiftKey);
      }
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", keys);
    window.addEventListener("save-build", save);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("save-build", save);
    };
  }, [undo, hidden, photo, full, modal]);
  function pick(k: Key) {
    if (tab !== 1 || photo || full) return;
    if (brush) {
      const now = useStore.getState().c;
      change({ paint: { ...now.paint, [k.code]: paint } });
    } else select(k);
  }
  function random() {
    const options = presets.filter((p) => p.config.main !== c.main);
    const d = options[Math.floor(Math.random() * options.length)].config;
    change({
      spaceInk: undefined,
      ...d,
      switch: c.switch,
      size: c.size,
      tone: c.tone,
    });
  }
  function reset() {
    change({ ...initial, spaceInk: undefined });
    select(undefined);
    brushMode(false);
    split(0);
    camera({ name: "Studio" });
    setLux(1);
  }
  async function exportPng() {
    const canvas = capture.current?.();
    const out = document.createElement("canvas"),
      ctx = out.getContext("2d")!;
    out.width = canvas?.width || 1800;
    out.height = canvas?.height || 950;
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, out.width, out.height);
    if (canvas) ctx.drawImage(canvas, 0, 0);
    else {
      const svg = stage.current?.querySelector(".preview");
      if (!svg) {
        toast("Preview is still loading");
        return;
      }
      const img = new Image();
      img.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await img.decode();
      ctx.drawImage(img, 100, 160, 1600, 600);
    }
    const a = document.createElement("a");
    a.href = out.toDataURL();
    a.download = "CLACK.png";
    a.click();
  }
  const colorControl = (label: string, k: keyof Config) => (
    <Color
      label={label}
      value={String(c[k])}
      onChange={(v) => change({ [k]: v })}
    />
  );
  const tools = [
    ["Undo", Undo2, () => undo(), !past.length],
    ["Redo", Redo2, () => undo(true), !future.length],
    ["Randomize", Shuffle, random],
    ["Reset", RotateCcw, reset],
    ["Duplicate", Copy, () => show("Duplicate build")],
    ["Share", Share2, () => show("Share design")],
    [
      "Photo mode",
      Camera,
      () => {
        shoot(!photo);
        setLux(1);
      },
    ],
    ["Export PNG", Download, exportPng],
    ["Fullscreen", full ? Minimize : Maximize, () => fullscreen(!full)],
  ] as const;
  return (
    <main
      className={
        "studio " +
        (full || photo ? "expanded " : "") +
        (hidden ? "hiddenUi" : "")
      }
    >
      <div className="stage" ref={stage} style={{ background: c.bg }}>
        <Board
          capture={capture}
          c={c}
          view={view}
          explosion={exp}
          onPick={pick}
          brush={brush && tab === 1 && !photo && !full}
          selected={
            !full && !photo && tab === 1 && !brush ? selected?.code : undefined
          }
          lux={lux}
        />
        {hidden ? (
          <button
            className="icon reveal"
            aria-label="Show interface"
            onClick={() => hide(false)}
          >
            <Eye />
          </button>
        ) : (
          <>
            <div className="toolrow">
              <div className="tag">
                <i />
                {photo ? "PHOTO MODE" : "MODEL 01 / " + c.size}
              </div>
              <div className="toolbar">
                {tools.map(([title, Icon, fn, disabled]) => (
                  <button
                    title={title}
                    aria-label={title}
                    disabled={!!disabled}
                    className="icon"
                    key={title}
                    onClick={fn}
                  >
                    <Icon />
                  </button>
                ))}
              </div>
            </div>
            {photo && (
              <div className="photo">
                {colorControl("Background", "bg")}
                <Range
                  label="Studio light"
                  min={0.15}
                  max={2}
                  value={lux}
                  onChange={setLux}
                />
                <button
                  className="btn small outline"
                  onClick={() => hide(true)}
                >
                  <EyeOff size={16} />
                  Hide UI
                </button>
                <button
                  className="btn small black"
                  onClick={() => {
                    shoot(false);
                    setLux(1);
                  }}
                >
                  Done
                </button>
              </div>
            )}
            {exp > 0 && (
              <div className="splitInfo">
                <Layers />
                <Range label="Split" value={exp} onChange={split} />
              </div>
            )}
            <div className="cameras">
              <div className="toolbar">
                {(
                  [
                    ["Zoom out", Minus],
                    ["Zoom in", Plus],
                    ["Studio", RotateCcw],
                  ] as const
                ).map(([title, Icon]) => (
                  <button
                    key={title}
                    title={title}
                    aria-label={title}
                    className="icon"
                    onClick={() => camera({ name: title })}
                  >
                    <Icon />
                  </button>
                ))}
                <label>
                  <Rotate3D size={17} />
                  <select
                    aria-label="Camera angle"
                    value={angle}
                    onChange={(e) => camera({ name: e.target.value as View })}
                  >
                    {["Studio", "Top", "Side", "Isometric"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <ChevronDown size={15} />
                </label>
              </div>
              <button
                className={"btn small " + (exp ? "orange" : "black")}
                onClick={() => {
                  if (!exp) camera({ name: "Studio" });
                  split(exp ? 0 : 1);
                }}
              >
                <Layers3 size={17} />
                {exp ? "Assemble" : "Exploded view"}
              </button>
            </div>
          </>
        )}
      </div>
      {!photo && !full && (
        <aside>
          <div className="studioHead">
            <h3>
              Studio<span>.</span>
            </h3>
            <select
              aria-label="Preset"
              className="field"
              value={preset?.name || ""}
              onChange={(e) => {
                const i = presets.findIndex((p) => p.name === e.target.value);
                const d = presets[i].config;
                change({
                  spaceInk: undefined,
                  ...d,
                  ...(i >= 10
                    ? {}
                    : { size: c.size, tone: c.tone, switch: c.switch }),
                });
                select(undefined);
              }}
            >
              <option disabled value="">
                Custom
              </option>
              {presets.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </select>
          </div>
          <LayoutPicker />
          <div className="tabs">
            {tabs.map((t, i) => (
              <button
                key={t}
                aria-pressed={tab === i}
                onClick={() => {
                  setTab(i);
                  brushMode(false);
                  select(undefined);
                }}
              >
                <small>0{i + 1}</small>
                {t}
              </button>
            ))}
          </div>
          <motion.div
            className="settings"
            key={tab}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {tab === 0 && (
              <>
                <h4>Case material</h4>
                <div className="choices">
                  {caseOrder.map((f) => (
                    <button
                      key={f}
                      aria-pressed={f === c.finish}
                      onClick={() => change({ finish: f })}
                    >
                      <i className={"finish f" + finishes.indexOf(f)} />
                      <span>
                        {finishInfo[f][0]}
                        <small>{finishInfo[f][1]}</small>
                      </span>
                      {c.finish === f && <Check size={16} />}
                    </button>
                  ))}
                </div>
                <h4 id="quality">Build quality</h4>
                <div
                  className="segments"
                  role="group"
                  aria-labelledby="quality"
                >
                  {qualities.map((q) => (
                    <button
                      key={q}
                      aria-pressed={q === c.quality}
                      onClick={() => {
                        if (q !== c.quality) change({ quality: q });
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                <p>{qualityInfo[c.quality]}</p>
                <h4>Case color</h4>
                <div className="swatches">
                  {Object.entries(cases).map(([name, hex]) => (
                    <button
                      key={name}
                      onClick={() => change({ shell: hex })}
                      aria-pressed={hex === c.shell}
                    >
                      <i style={{ background: hex }} />
                      {name}
                    </button>
                  ))}
                </div>
                {colorControl("Custom color", "shell")}
                <h4>Plate</h4>
                <div className="choices">
                  {plates.map((p) => (
                    <button
                      key={p}
                      aria-pressed={p === c.plate}
                      onClick={() => change({ plate: p })}
                    >
                      <i
                        className="finish"
                        style={{ background: plateInfo[p][0] }}
                      />
                      <span>
                        {p}
                        <small>{plateInfo[p][1]}</small>
                      </span>
                      {c.plate === p && <Check size={16} />}
                    </button>
                  ))}
                </div>
                <p>
                  The plate sits under the keycaps. Take the keyboard apart to
                  see it.
                </p>
                <MaterialNote />
              </>
            )}
            {tab === 1 && (
              <>
                <Advanced selected={selected?.code} />
                <div className="flex justify-between items-center">
                  <h4>Key colors</h4>
                  <button
                    className={"btn small " + (brush ? "orange" : "outline")}
                    onClick={() => {
                      brushMode(!brush);
                      select(undefined);
                    }}
                  >
                    <Paintbrush size={15} />
                    Brush
                  </button>
                </div>
                {brush ? (
                  <Color
                    label="Paint keys by dragging"
                    value={paint}
                    onChange={setPaint}
                  />
                ) : selected ? (
                  <Color
                    label={selected.code}
                    value={color(c, selected)}
                    onChange={(v) =>
                      change({ paint: { ...c.paint, [selected.code]: v } })
                    }
                  />
                ) : (
                  <p>Click any key to customize it individually.</p>
                )}
                {!!Object.keys(c.paint).length && (
                  <button
                    className="textLink"
                    onClick={() => change({ paint: {} })}
                  >
                    Clear individual colors
                  </button>
                )}
                {groups.map((g, i) => (
                  <Color
                    key={g}
                    label={names[i]}
                    value={c[g]}
                    onChange={(v) => change({ [g]: v })}
                  />
                ))}
                {colorControl("Legends", "legend")}
              </>
            )}
            {tab === 2 && (
              <>
                <TonePicker />
                <Volume />
                <h4>Mechanical switches</h4>
                <Switches compact />
                <SoundNote />
                <MaterialNote />
              </>
            )}
            {tab === 3 && (
              <>
                <h4>Light effect</h4>
                <div className="options">
                  {lights.map((l) => (
                    <button
                      key={l}
                      aria-pressed={l === c.light}
                      onClick={() => change({ light: l })}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                {colorControl("LED color", "led")}
                <Range
                  label="Brightness"
                  value={c.brightness}
                  onChange={(brightness) => change({ brightness })}
                />
                <Range
                  label="Speed"
                  value={c.speed}
                  min={0.1}
                  max={3}
                  onChange={(speed) => change({ speed })}
                />
              </>
            )}
            {tab === 4 && (
              <>
                <Advanced details />
                <h4>Branding</h4>
                {colorControl("Logo", "logo")}
                {(["mark", "labels"] as const).map((k) => (
                  <label className="colorField" key={k}>
                    {k === "mark" ? "Model markings" : "Key legends"}
                    <input
                      type="checkbox"
                      checked={c[k]}
                      onChange={(e) => change({ [k]: e.target.checked })}
                    />
                  </label>
                ))}
                <h4>Scene</h4>
                {colorControl("Background", "bg")}
                <h4>Sound</h4>
                <Volume />
              </>
            )}
          </motion.div>
          {cloud && (
            <div className="publishBar">
              <button className="btn orange" onClick={() => show("Publish")}>
                <Globe size={18} />
                {user && live ? "Update in Gallery" : "Publish"}
              </button>
            </div>
          )}
        </aside>
      )}
      {modal === "Publish" && (
        <PublishDialog
          name={name}
          c={c}
          id={id}
          live={live}
          close={() => show("")}
          done={(b) => {
            useStore.setState({ name: b.name, id: b.id, live: true });
          }}
        />
      )}
      {modal && modal !== "Publish" && (
        <Modal title={modal} close={() => show("")}>
          {modal === "Share design" ? (
            <>
              <p>
                Anyone with this link can open their own copy.{" "}
                {Object.keys(c.art).length > 0 &&
                  "Uploaded images are excluded. Save the build to keep them."}
              </p>
              <input
                className="field"
                readOnly
                value={share(c)}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="btn black"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(share(c));
                    toast("Link copied");
                    show("");
                  } catch {
                    toast("Select and copy the link manually");
                  }
                }}
              >
                Copy link
              </button>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                setBusy(true);
                try {
                  const b = await saveBuild(
                    String(form.get("name")).trim(),
                    c,
                    modal.startsWith("Dup") ? "" : id,
                    form.has("publish") ? true : undefined,
                  );
                  useStore.setState({
                    name: b.name,
                    id: b.id,
                    live: b.isPublic,
                  });
                  show("");
                  toast(user ? "Saved to profile" : "Saved on this device");
                } catch (err) {
                  toast((err as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label>
                Build name
                <input
                  className="field"
                  name="name"
                  required
                  pattern=".*\S.*"
                  maxLength={48}
                  defaultValue={
                    modal.startsWith("Dup") ? name.slice(0, 42) + " copy" : name
                  }
                />
              </label>
              {user && live && !modal.startsWith("Dup") ? (
                <p>
                  This build is published. Saving updates it in the Gallery.
                </p>
              ) : user ? (
                <label>
                  <input type="checkbox" name="publish" /> Publish to Gallery
                </label>
              ) : (
                <p>
                  Saved in this browser.
                  {cloud
                    ? " Sign in to publish."
                    : " Use Share to send a copy."}
                </p>
              )}
              <button className="btn orange" disabled={busy}>
                Save build
              </button>
            </form>
          )}
        </Modal>
      )}
    </main>
  );
}
