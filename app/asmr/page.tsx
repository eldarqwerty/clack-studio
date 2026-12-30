"use client";
import { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  SlidersHorizontal,
  Maximize,
  Minimize,
  Timer,
  Expand,
  ChevronDown,
  Headphones,
  Undo2,
  Redo2,
} from "lucide-react";
import { useStore, keyDown, keyUp } from "@/lib/store";
import { audioBus, closeAudio, level, setMix } from "@/lib/audio";
import { ambiences, ambientNames, atmosphere } from "@/lib/ambient";
import {
  Session,
  cameras,
  defaultSession,
  patterns,
  scenes,
  settings,
  step,
  tempos,
} from "@/lib/session";
import Board from "@/components/Board";
function Choice({
  title,
  value,
  items,
  choose,
}: {
  title: string;
  value: string;
  items: readonly string[];
  choose: (s: string) => void;
}) {
  return (
    <label className="dial">
      <small>{title}</small>
      <select
        aria-label={title}
        value={value}
        onChange={(e) => choose(e.target.value)}
      >
        {items.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown size={14} />
    </label>
  );
}
export default function ASMR() {
  const { c, volume, muted, sound } = useStore();
  const [s, set] = useState<Session>(defaultSession),
    [ready, init] = useState(false),
    [playing, play] = useState(false);
  const [remaining, clock] = useState(0),
    [mix, mixer] = useState(false),
    [immersed, immerse] = useState(false),
    [controls, reveal] = useState(true),
    [full, screen] = useState(false);
  const past = useRef<Session[]>([]),
    future = useRef<Session[]>([]),
    current = useRef(s),
    wrap = useRef<HTMLElement>(null),
    env = useRef<ReturnType<typeof atmosphere>>(undefined),
    time = useRef(0),
    index = useRef(0);
  function change(patch: Partial<Session>) {
    past.current = [...past.current.slice(-49), s];
    future.current = [];
    set({ ...s, ...patch });
  }
  function undo(redo = false) {
    const a = redo ? future : past,
      b = redo ? past : future;
    const v = a.current.pop();
    if (v) {
      b.current.push(s);
      set(v);
    }
  }
  useEffect(() => {
    try {
      const v = settings.safeParse(
        JSON.parse(localStorage.getItem("clack-session") || "null"),
      );
      if (v.success) set(v.data);
    } catch {}
    init(true);
    return () => {
      setMix();
      closeAudio();
    };
  }, []);
  useEffect(() => {
    current.current = s;
    setMix(s.keyboard, s.space);
    env.current?.volume(s.ambientLevel);
    if (ready)
      try {
        localStorage.setItem("clack-session", JSON.stringify(s));
      } catch {}
  }, [s, ready]);
  useEffect(() => {
    level(muted ? 0 : volume);
  }, [muted, volume, playing]);
  useEffect(() => {
    if (!playing) return;
    const layer = atmosphere(s.ambient, current.current.ambientLevel);
    env.current = layer;
    return () => {
      layer?.stop();
      env.current = undefined;
    };
  }, [s.ambient, playing]);
  useEffect(() => {
    if (!playing) return;
    let timer = 0,
      pace = current.current.wpm,
      stopped = false;
    const pending = new Map<string, number>();
    function next() {
      if (stopped) return;
      const p = current.current;
      pace += (p.wpm - pace) * 0.3;
      const { code, ms } = step(p.pattern, index.current++, pace);
      if (pending.has(code)) {
        clearTimeout(pending.get(code));
        keyUp(code);
      }
      keyDown(code);
      pending.set(
        code,
        window.setTimeout(
          () => {
            keyUp(code);
            pending.delete(code);
          },
          Math.min(ms * 0.58, 48 + Math.random() * 54),
        ),
      );
      timer = window.setTimeout(next, ms);
    }
    next();
    return () => {
      stopped = true;
      clearTimeout(timer);
      for (const [key, id] of pending) {
        clearTimeout(id);
        keyUp(key);
      }
    };
  }, [playing]);
  useEffect(() => {
    time.current = s.timer * 60;
    clock(time.current);
  }, [s.timer]);
  useEffect(() => {
    if (!playing || !s.timer) return;
    if (time.current <= 0) time.current = s.timer * 60;
    const end = Date.now() + time.current * 1000;
    const id = setInterval(() => {
      time.current = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      clock(time.current);
      if (!time.current) play(false);
    }, 250);
    return () => clearInterval(id);
  }, [playing, s.timer]);
  function toggle() {
    if (!playing) {
      audioBus();
      level(muted ? 0 : volume);
    }
    play(!playing);
  }
  async function fullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    try {
      await wrap.current?.requestFullscreen();
      immerse(true);
    } catch {
      immerse(true);
    }
  }
  useEffect(() => {
    let delay = 0;
    function move() {
      reveal(true);
      clearTimeout(delay);
      if (immersed) delay = window.setTimeout(() => reveal(false), 2300);
    }
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") {
        immerse(false);
        mixer(false);
      }
    }
    function update() {
      screen(!!document.fullscreenElement);
      if (!document.fullscreenElement) immerse(false);
    }
    move();
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerdown", move);
    window.addEventListener("keydown", keys);
    document.addEventListener("fullscreenchange", update);
    return () => {
      clearTimeout(delay);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("keydown", keys);
      document.removeEventListener("fullscreenchange", update);
    };
  }, [immersed]);
  const [hot, cool] = scenes[s.scene];
  const volumes = {
    "Master Volume": muted ? 0 : volume,
    "Spacebar Volume": s.space,
  };
  const stamp = remaining
    ? String(Math.floor(remaining / 60)).padStart(2, "0") +
      ":" +
      String(remaining % 60).padStart(2, "0")
    : "Off";
  return (
    <main
      ref={wrap}
      className={
        "listen " +
        (immersed ? "cinema " : "") +
        (s.scene === "Studio White" ? "day" : "")
      }
      style={{
        background: `color-mix(in srgb, ${hot} 50%, ${cool})`,
      }}
    >
      <div className="listenBoard">
        <Board c={c} cinema={s.camera} scene={s.scene} />
      </div>
      {!immersed && (
        <>
          <div className="listenHead">
            <div>
              <h2>
                Keyboard ASMR<span>.</span>
              </h2>
            </div>
            <div className="tools2">
              <button
                className="icon"
                disabled={!past.current.length}
                title="Undo"
                onClick={() => undo()}
              >
                <Undo2 />
              </button>
              <button
                className="icon"
                disabled={!future.current.length}
                title="Redo"
                onClick={() => undo(true)}
              >
                <Redo2 />
              </button>
              <button
                className="icon"
                title="Immersive mode"
                aria-label="Immersive mode"
                onClick={() => {
                  mixer(false);
                  immerse(true);
                }}
              >
                <Expand />
              </button>
              {typeof document !== "undefined" &&
                document.fullscreenEnabled &&
                ready && (
                  <button
                    className="icon"
                    title="Fullscreen"
                    onClick={fullscreen}
                  >
                    <Maximize />
                  </button>
                )}
            </div>
          </div>
          <div className="listenFoot">
            <div className="trackInfo">
              <span>
                <Headphones size={15} /> {c.size} / {c.switch} · {c.tone}
              </span>
              <span className="playing" data-on={playing}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <i key={i} style={{ animationDelay: i * 0.116 + "s" }} />
                ))}{" "}
                {playing ? "Playing" : "Paused"}
              </span>
            </div>
            <div className="transport">
              <div className="playGroup">
                <button
                  className="roundPlay"
                  aria-label={playing ? "Pause" : "Play"}
                  onClick={toggle}
                >
                  {playing ? (
                    <Pause fill="currentColor" />
                  ) : (
                    <Play fill="currentColor" />
                  )}
                </button>
                <Choice
                  title="Pattern"
                  value={s.pattern}
                  items={patterns}
                  choose={(v) =>
                    change({
                      pattern: v as Session["pattern"],
                      wpm: tempos[patterns.indexOf(v as Session["pattern"])],
                    })
                  }
                />
              </div>
              <label className="pace">
                <small>{s.wpm} WPM</small>
                <input
                  aria-label="Speed"
                  type="range"
                  min="30"
                  max="180"
                  value={s.wpm}
                  onChange={(e) => change({ wpm: +e.target.value })}
                />
              </label>
              <label className="pace">
                <small>Typing volume</small>
                <input
                  aria-label="Typing volume"
                  type="range"
                  min="0"
                  max="2"
                  step=".01"
                  value={s.keyboard}
                  onChange={(e) => change({ keyboard: +e.target.value })}
                />
              </label>
              <Choice
                title="Ambience"
                items={ambiences}
                value={s.ambient}
                choose={(v) => change({ ambient: v as Session["ambient"] })}
              />
              <label className="pace">
                <small>{ambientNames[s.ambient]} volume</small>
                <input
                  aria-label={ambientNames[s.ambient] + " volume"}
                  type="range"
                  min="0"
                  max="1"
                  step=".01"
                  disabled={s.ambient === "None"}
                  value={s.ambientLevel}
                  onChange={(e) => change({ ambientLevel: +e.target.value })}
                />
              </label>
              <Choice
                title="Camera"
                items={cameras}
                value={s.camera}
                choose={(v) => change({ camera: v as Session["camera"] })}
              />
              <Choice
                title="Lighting"
                items={Object.keys(scenes)}
                value={s.scene}
                choose={(v) => change({ scene: v as Session["scene"] })}
              />
              <div className="asmActions">
                <label title="Sleep timer">
                  <Timer size={18} />
                  {stamp}
                  <select
                    aria-label="Sleep timer"
                    value={s.timer}
                    onChange={(e) =>
                      change({ timer: +e.target.value as Session["timer"] })
                    }
                  >
                    {[0, 5, 15, 30, 60].map((n) => (
                      <option key={n} value={n}>
                        {n ? n + " min" : "Off"}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  title="Mixer"
                  aria-label="Mixer"
                  className="icon"
                  aria-expanded={mix}
                  onClick={() => mixer(!mix)}
                >
                  <SlidersHorizontal />
                </button>
              </div>
            </div>
            {mix && (
              <div className="mix">
                {Object.entries(volumes).map(([name, v], i) => (
                  <label key={name}>
                    {name}
                    <small>{Math.round(v * 100)}%</small>
                    <input
                      aria-label={name}
                      type="range"
                      min="0"
                      max="1"
                      step=".01"
                      value={v}
                      onChange={(e) =>
                        i
                          ? change({ space: +e.target.value })
                          : sound(+e.target.value)
                      }
                    />
                  </label>
                ))}
              </div>
            )}
          </div>
        </>
      )}
      {immersed && (
        <div className={"miniBar " + (!controls ? "asleep" : "")}>
          <button
            className="roundPlay"
            aria-label={playing ? "Pause" : "Play"}
            onClick={toggle}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          {s.wpm} WPM · {s.ambient}
          {full && (
            <button
              title="Exit fullscreen"
              className="icon"
              onClick={fullscreen}
            >
              <Minimize />
            </button>
          )}
          <button
            onClick={() => {
              if (full) void document.exitFullscreen();
              immerse(false);
            }}
          >
            Exit
          </button>
        </div>
      )}
    </main>
  );
}
