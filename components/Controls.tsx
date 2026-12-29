"use client";
import { sizes, tones, boardFor, layoutNames } from "@/lib/board";
import { useStore, keyDown, keyUp } from "@/lib/store";
import { strike } from "@/lib/audio";
import { releaseFocus } from "./Common";
import { useState, useEffect, useRef } from "react";
import { Play, Square } from "lucide-react";

export function LayoutPicker() {
  const { c, change } = useStore();
  return (
    <div className="sizePicker">
      <div className="between">
        <b>Layout</b>
        <small>
          {layoutNames[c.size]} · {boardFor(c.size, c).keys.length} keys
        </small>
      </div>
      <div className="segments" role="group" aria-label="Keyboard size">
        {sizes.map((size) => (
          <button
            key={size}
            aria-pressed={size === c.size}
            onClick={() => {
              if (size !== c.size) change({ size });
            }}
          >
            {size}
          </button>
        ))}
      </div>
    </div>
  );
}
export function TonePicker() {
  const { c, change, volume, muted } = useStore();
  return (
    <div className="tonePicker">
      <div className="between">
        <b>Typing sound</b>
      </div>
      <div className="segments" role="group" aria-label="Typing sound">
        {tones.map((tone) => (
          <button
            key={tone}
            aria-pressed={tone === c.tone}
            onClick={(e) => {
              releaseFocus(e);
              if (tone !== c.tone) change({ tone });
              if (!muted && volume)
                strike(c.switch, "KeyA", false, volume, tone, c);
            }}
          >
            {tone}
          </button>
        ))}
      </div>
    </div>
  );
}
const sequence = [
  "KeyC",
  "KeyL",
  "KeyA",
  "KeyC",
  "KeyK",
  "Space",
  "KeyS",
  "KeyT",
  "KeyU",
  "KeyD",
  "KeyI",
  "KeyO",
  "Enter",
];
// While two sounds are compared the sample plays on through the change.
export function TypingSample({ comparing = false }: { comparing?: boolean }) {
  const { c, muted, volume, toast } = useStore();
  const [playing, set] = useState(false);
  const [pace, speed] = useState("Natural");
  const stop = useRef(() => {});
  const voice = comparing ? "" : c.switch;
  useEffect(() => {
    set(false);
    return () => stop.current();
  }, [voice, c.tone, c.size, muted, pace]);
  function toggle() {
    if (playing) {
      stop.current();
      set(false);
      return;
    }
    if (muted || !volume) {
      toast("Unmute to listen");
      return;
    }
    set(true);
    const ids: number[] = [];
    let current = "";
    let ms = 0;
    const pattern =
      pace === "Spacebar"
        ? [
            "KeyA",
            "Space",
            "KeyA",
            "Space",
            "Enter",
            "Space",
            "Backspace",
            "Space",
          ]
        : sequence;
    pattern.forEach((code, i) => {
      function press() {
        current = code;
        keyDown(code);
      }
      if (!i) press();
      else ids.push(window.setTimeout(press, ms));
      ids.push(
        window.setTimeout(
          () => {
            keyUp(code);
            current = "";
          },
          ms + (pace === "Fast" ? 48 : 74),
        ),
      );
      ms +=
        (pace === "Fast"
          ? 0.65
          : pace === "Slow"
            ? 1.72
            : pace === "Spacebar"
              ? 1.5
              : 1) *
        [147, 96, 132, 115, 171, 246, 106, 139, 101, 178, 117, 283, 160][i];
    });
    ids.push(window.setTimeout(() => set(false), ms));
    stop.current = () => {
      ids.forEach((id) => clearTimeout(id));
      if (current) keyUp(current);
      current = "";
    };
  }
  return (
    <div className="sampleBar">
      <select
        aria-label="Sample style"
        value={pace}
        onChange={(e) => speed(e.target.value)}
      >
        {["Slow", "Natural", "Fast", "Spacebar"].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <button
        className="btn small orange"
        onClick={toggle}
        aria-pressed={playing}
      >
        {playing ? (
          <Square size={13} fill="currentColor" />
        ) : (
          <Play size={14} fill="currentColor" />
        )}
        {playing ? "Stop sample" : "Play sample"}
      </button>
    </div>
  );
}
