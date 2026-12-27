"use client";
import Link from "next/link";
import { Headphones } from "lucide-react";
import { useRef, useEffect } from "react";
import { TonePicker, TypingSample } from "@/components/Controls";
import { switches, Switch } from "@/lib/board";
import { audition } from "@/components/Common";
import { scope } from "@/lib/audio";
import { Volume, Switches } from "@/components/Common";
import { useStore } from "@/lib/store";
import Board from "@/components/Board";
function Wave() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    let frame = 0,
      until = 0;
    const arr = new Uint8Array(1024);
    function draw() {
      const a = scope();
      if (a) a.getByteTimeDomainData(arr);
      else arr.fill(128);
      ctx.clearRect(0, 0, 1000, 180);
      ctx.strokeStyle = "#ff501a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 1024; i++) {
        ctx.lineTo((i * 1000) / 1023, 90 + (arr[i] - 128) * 0.93);
      }
      ctx.stroke();
      if (performance.now() < until) frame = requestAnimationFrame(draw);
    }
    function wake() {
      cancelAnimationFrame(frame);
      until = performance.now() + 230;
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
  const c = useStore((s) => s.c);
  return (
    <main className="lab">
      <div className="instrument">
        <div className="tag">
          <i /> CLACK / AUDIO
        </div>
        <h2>
          Sound Lab<span>.</span>
        </h2>
        <Link className="asmrLink" href="/asmr">
          <Headphones size={16} /> Keyboard ASMR ↗
        </Link>
        <TonePicker />
        <div className="between soundSelect">
          <label htmlFor="switch-list">Switches · {switches.length}</label>
          <select
            id="switch-list"
            className="field"
            value={c.switch}
            onChange={(e) => audition(e.target.value as Switch)}
          >
            {switches.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
        <Switches compact />
        <p className="simNote">
          Synthesized previews inspired by real switches.
        </p>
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
            <TypingSample />
          </div>
          <Wave />
        </div>
      </div>
    </main>
  );
}
