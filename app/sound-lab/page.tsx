"use client";
import Link from "next/link";
import { Headphones } from "lucide-react";
import { useRef, useEffect, useState } from "react";
import { Compare } from "@/components/Compare";
import { TonePicker, TypingSample } from "@/components/Controls";
import { Switch } from "@/lib/board";
import { audition } from "@/components/Common";
import { waveform } from "@/lib/audio";
import { grouped, offered, recordings } from "@/lib/recordings";
import { Volume, SoundNote, Switches } from "@/components/Common";
import { useStore } from "@/lib/store";
import Board from "@/components/Board";
function Wave() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    let frame = 0,
      until = 0,
      heard = 0;
    // Long enough that a slow screen cannot skip a whole key press.
    const arr = new Uint8Array(4096);
    // The sound may start well after the click on a slow computer, so follow
    // the audio clock and give up two seconds after the last press.
    function playing() {
      const now = performance.now(),
        audio = waveform()?.context;
      if (now < until) return true;
      if (!audio || now > until + 2000) return false;
      if (audio.state === "running") heard ||= audio.currentTime + 0.3;
      return !heard || audio.currentTime < heard;
    }
    function draw() {
      const a = waveform();
      if (a) a.getByteTimeDomainData(arr);
      else arr.fill(128);
      ctx.clearRect(0, 0, 1000, 180);
      ctx.strokeStyle = "#ff501a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        ctx.lineTo((i * 1000) / (arr.length - 1), 90 + (arr[i] - 128) * 0.93);
      }
      ctx.stroke();
      if (playing()) frame = requestAnimationFrame(draw);
    }
    function wake() {
      cancelAnimationFrame(frame);
      until = performance.now() + 230;
      heard = 0;
      draw();
    }
    window.addEventListener("click", wake);
    window.addEventListener("clack", wake);
    draw();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("click", wake);
      window.removeEventListener("clack", wake);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      width="1000"
      height="180"
      aria-label="Live output waveform"
    />
  );
}
export default function Sound() {
  const c = useStore((s) => s.c),
    list = offered(c.switch);
  const [comparing, compare] = useState(false);
  return (
    <main className="lab">
      <div className="instrument">
        <h2>
          Sound Lab<span>.</span>
        </h2>
        <Link className="asmrLink" href="/asmr">
          <Headphones size={16} /> Keyboard ASMR ↗
        </Link>
        <TonePicker />
        <Compare on={comparing} toggle={compare} />
        <div className="between soundSelect">
          <label htmlFor="switch-list">Switches · {list.length}</label>
          <select
            id="switch-list"
            className="field"
            value={c.switch}
            onChange={(e) => audition(e.target.value as Switch)}
          >
            {!recordings[c.switch] && <option>{c.switch}</option>}
            {grouped.map(([category, types]) => (
              <optgroup label={category} key={category}>
                {types.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <Switches compact />
        <SoundNote />
        <Volume />
      </div>
      <div className="soundBoard">
        <Board c={c} />
        <div className="osc">
          <div className="flex justify-between items-center">
            <small>
              {c.switch.toUpperCase()}
              <br />
              {c.size} / {c.tone.toUpperCase()}
            </small>
            <TypingSample comparing={comparing} />
          </div>
          <Wave />
        </div>
      </div>
    </main>
  );
}
