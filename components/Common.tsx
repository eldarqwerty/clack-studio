"use client";
import { useRef, useEffect, type MouseEvent } from "react";
import { useStore } from "@/lib/store";
import { specs, switches, Switch, Config, presets } from "@/lib/board";
import { audioBus, strike } from "@/lib/audio";
import { prepare, recordings } from "@/lib/recordings";
import { Play, Volume2, VolumeX } from "lucide-react";
export function Palette({ c }: { c: Config }) {
  return (
    <span className="palette">
      {[c.main, c.mods, c.accent].map((color, i) => (
        <i key={i} style={{ background: color }} />
      ))}
    </span>
  );
}
export function Schemes({ all = false }: { all?: boolean }) {
  const { c, change } = useStore();
  const match = presets.find(
    (p) =>
      p.config.main === c.main &&
      p.config.mods === c.mods &&
      p.config.accent === c.accent,
  );
  return (
    <div className={"schemes " + (all ? "all" : "")}>
      <div className="flex items-center gap-3 flex-wrap">
        {(all ? presets : [0, 1, 3, 6, 5].map((i) => presets[i])).map((p) => (
          <button
            title={p.name}
            aria-label={p.name}
            aria-pressed={match === p}
            key={p.name}
            onClick={() => {
              const {
                shell,
                main,
                mods,
                space,
                esc,
                enter,
                accent,
                legend,
                logo,
              } = p.config;
              change({
                shell,
                main,
                mods,
                space,
                esc,
                enter,
                accent,
                legend,
                logo,
                paint: {},
              });
            }}
          >
            <Palette c={p.config} />
          </button>
        ))}
      </div>
      <span>{match?.name || "Custom"}</span>
    </div>
  );
}
export function Volume() {
  const { sound, volume, muted } = useStore();
  return (
    <div className="flex gap-3 items-center">
      <button
        aria-label="Toggle mute"
        onClick={() => sound(volume || 0.65, !muted)}
      >
        {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
      </button>
      <input
        type="range"
        aria-label="Volume"
        min="0"
        max="1"
        step=".01"
        value={muted ? 0 : volume}
        onChange={(e) => sound(+e.target.value)}
      />
      <small>{muted ? 0 : Math.round(volume * 100)}%</small>
    </div>
  );
}
// After a mouse click, Space and Enter should play the board, not press the
// button again. Keyboard activation (detail 0) keeps its focus.
export function releaseFocus(e: MouseEvent<HTMLButtonElement>) {
  if (e.detail) e.currentTarget.blur();
}
export function audition(type: Switch) {
  const { muted, volume, change, c } = useStore.getState();
  if (type !== c.switch) change({ switch: type });
  if (muted || volume === 0) {
    useStore.getState().toast("Unmute to listen");
    return;
  }
  // Unlock audio inside the click, then wait for the recording if there is one.
  audioBus();
  const play = (release: boolean) => {
    const s = useStore.getState();
    if (!s.muted && s.c.switch === type)
      strike(type, "KeyA", release, s.volume, s.c.tone, s.c);
  };
  const run = () => {
    play(false);
    setTimeout(() => play(true), 118);
  };
  if (recordings[type]) void prepare(type).then(run);
  else run();
}
export function SoundNote() {
  const type = useStore((s) => s.c.switch);
  const recording = recordings[type];
  return (
    <p className="simNote">
      {recording ? (
        <>
          Real recording. Recorded by{" "}
          <a href={recording.source}>{recording.author}</a>,{" "}
          <a href={recording.license[1]}>{recording.license[0]}</a>, edited.{" "}
          {recording.note}
        </>
      ) : (
        "Synthesized preview inspired by the real switch."
      )}
    </p>
  );
}
export function MaterialNote() {
  return (
    <p className="simNote">
      Case and plate change the tone slightly. This is a simulation, not a
      recording of these materials.
    </p>
  );
}
export function Switches({ compact = false }: { compact?: boolean }) {
  const selected = useStore((s) => s.c.switch);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = list.current;
    if (!el || !el.closest(".instrument")) return;
    const active = el.querySelector<HTMLElement>('button[aria-pressed="true"]');
    if (!active) return;
    const delta =
      active.getBoundingClientRect().top - el.getBoundingClientRect().top;
    if (delta < 0 || delta + active.offsetHeight > el.clientHeight)
      el.scrollTop += delta - (el.clientHeight - active.offsetHeight) / 2;
  }, [selected]);
  return (
    <div ref={list} className={"switches " + (compact ? "compact" : "")}>
      {(compact
        ? [
            ...switches.slice(9),
            switches[3],
            switches[4],
            ...switches.slice(5, 9),
            ...switches.slice(0, 3),
          ]
        : [switches[3], switches[5], switches[2]]
      ).map((type) => {
        const [color, force, sound, travel] = specs[type];
        return (
          <button
            key={type}
            aria-pressed={type === selected}
            onClick={(e) => {
              releaseFocus(e);
              audition(type);
            }}
          >
            <span className="part" style={{ color }}>
              <i />
              <i />
              <i />
              <i />
              <b />
            </span>
            <span className="switchLabel">
              <b>{type}</b>
              <span>{sound}</span>
              <small>
                {force}
                {travel && " · "}
                <span className="mr-2 whitespace-nowrap">{travel}</span>
                {recordings[type] && <em>Recorded</em>}
              </small>
            </span>
            <span className="play">
              <Play size={15} fill="currentColor" />
            </span>
          </button>
        );
      })}
    </div>
  );
}
export const layers = [
  "Keycaps",
  "Switches",
  "Mounting plate",
  "PCB",
  "Acoustic foam",
  "Bottom case",
];
export function Layers() {
  return (
    <div className="layers">
      {layers.map((n, i) => (
        <span key={n}>
          <small>0{i + 1}</small> {n}
        </span>
      ))}
    </div>
  );
}
