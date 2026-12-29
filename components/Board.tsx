"use client";
import { engravingFor, hasIcon, winSquares } from "@/lib/legends";
import type { Session } from "@/lib/session";
import { memo, Component, ReactNode, useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Config,
  Key,
  boardFor,
  caseColor,
  color,
  metalColors,
} from "@/lib/board";
import { keyDown, keyUp, pressed } from "@/lib/store";
export type View =
  "Studio" | "Top" | "Side" | "Isometric" | "Zoom in" | "Zoom out";
export type Props = {
  c: Config;
  capture?: React.RefObject<(() => HTMLCanvasElement) | null>;
  cinema?: Session["camera"];
  scene?: Session["scene"];
  hero?: boolean;
  explosion?: number;
  view?: { name: View };
  onPick?: (k: Key) => void;
  brush?: boolean;
  selected?: string;
  lux?: number;
  lazy?: boolean;
  scroll?: { current: number };
  onFail?: () => void;
};
// Two-character legends sit one above the other, as on the 3D keycaps.
function Legend({ c, k }: { c: Config; k: Key }) {
  const text = engravingFor(k, c);
  const pair = /^\S \S$/.test(text);
  return (
    <text
      fontSize={text.length === 1 ? 0.32 : pair ? 0.24 : 0.19}
      fontWeight="600"
      fill={c.inks?.[k.code] || c.legend}
    >
      {(pair ? text.split(" ") : [text]).map((line, i) => (
        <tspan key={i} x=".18" y={(text.length === 1 ? 0.4 : 0.32) + i * 0.29}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
export function Preview({
  c,
  interactive = false,
}: {
  c: Config;
  interactive?: boolean;
}) {
  const { width: w, depth: d, keys, knob, lcd } = boardFor(c.size, c);
  const [, repaint] = useState(0);
  useEffect(() => {
    if (interactive) {
      const draw = () => repaint((x) => x + 1);
      window.addEventListener("clack", draw);
      return () => window.removeEventListener("clack", draw);
    }
  }, [interactive]);
  return (
    <svg
      viewBox={[-w / 2 - 0.4, -d / 2 - 0.4, w + 0.8, d + 0.95].join(" ")}
      aria-label="Keyboard preview"
      className="preview"
    >
      <rect
        x={-w / 2 - 0.3}
        y={-d / 2 - 0.09}
        width={w + 0.6}
        height={d + 0.62}
        rx=".19"
        fill={caseColor(c)}
      />
      <rect
        x={-w / 2 - 0.3}
        y={-d / 2 - 0.09}
        width={w + 0.6}
        height={d + 0.62}
        rx=".19"
        opacity=".31"
      />
      <rect
        x={-w / 2 - 0.3}
        y={-d / 2 - 0.3}
        width={w + 0.6}
        height={d + 0.6}
        rx=".2"
        fill={caseColor(c)}
      />
      <rect
        x={-w / 2 - 0.05}
        y={-d / 2 - 0.05}
        width={w + 0.1}
        height={d + 0.1}
        fill={caseColor(c)}
        rx=".1"
      />
      <rect
        x={-w / 2 - 0.05}
        y={-d / 2 - 0.05}
        width={w + 0.1}
        height={d + 0.1}
        rx=".1"
        opacity=".2"
      />
      {lcd && (
        <rect
          x={lcd.x - lcd.w / 2 + 0.04}
          y={lcd.z - lcd.h / 2 + 0.04}
          width={lcd.w - 0.08}
          height={lcd.h - 0.08}
          rx=".1"
          fill="#151619"
        />
      )}
      {knob && (
        <>
          <circle cx={knob.x} cy={knob.z} r=".49" fill="#00000055" />
          <circle cx={knob.x} cy={knob.z} r=".45" fill={metalColors[c.metal]} />
        </>
      )}
      {keys.map((k) => (
        <g
          key={k.code}
          data-code={k.code}
          transform={`translate(${k.x - k.w / 2} ${k.z - k.h / 2})`}
        >
          <rect
            x=".019"
            y=".02"
            width={k.w - 0.038}
            height={k.h - 0.04}
            rx=".09"
            fill={color(c, k)}
          />
          <rect
            x=".019"
            y=".02"
            width={k.w - 0.038}
            height={k.h - 0.04}
            rx=".09"
            opacity=".29"
          />
          <rect
            x=".088"
            y=".044"
            width={k.w - 0.176}
            height={k.h - 0.22}
            rx=".1"
            fill={interactive && pressed.has(k.code) ? "#ff501a" : color(c, k)}
          />
          {c.art?.[k.code] ? (
            <image
              href={c.art[k.code].src}
              x=".12"
              y=".09"
              width={k.w - 0.24}
              height={k.h - 0.32}
            />
          ) : hasIcon(k) && engravingFor(k, c) ? (
            winSquares(0.18, 0.2, 0.17).map((s) => (
              <rect
                key={s.x + "," + s.y}
                x={s.x}
                y={s.y}
                width={s.side}
                height={s.side}
                fill={c.inks?.[k.code] || c.legend}
              />
            ))
          ) : (
            <Legend c={c} k={k} />
          )}
        </g>
      ))}
    </svg>
  );
}
class Boundary extends Component<{ children: ReactNode; onFail: () => void }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}
const WebGL = dynamic(() => import("./WebGL"), { ssr: false });
export default memo(Board);
function Board(props: Props) {
  const holder = useRef<HTMLDivElement>(null);
  const [render, enable] = useState(!props.lazy);
  useEffect(() => {
    if (!props.lazy) return;
    const observer = new IntersectionObserver(
      ([entry]) => enable(entry.isIntersecting),
      { rootMargin: "300px" },
    );
    observer.observe(holder.current!);
    return () => observer.disconnect();
  }, [props.lazy]);
  const [failed, fail] = useState(false);
  const [supported, set] = useState(false);
  useEffect(() => {
    if (!render) return;
    const context = document.createElement("canvas").getContext("webgl2");
    if (context) {
      context.getExtension("WEBGL_lose_context")?.loseContext();
      set(true);
    } else fail(true);
  }, [render]);
  return (
    <div
      ref={holder}
      data-size={props.c.size ?? "60%"}
      data-keys={boardFor(props.c.size, props.c).keys.length}
      className={"board " + (props.hero ? "heroBoard" : "")}
    >
      {failed ? (
        <div
          className="fallback"
          onPointerDown={(e) => {
            const k = boardFor(props.c.size, props.c).keys.find(
              (k) =>
                k.code === (e.target as Element).closest("g")?.dataset.code,
            );
            if (k) {
              keyDown(k.code);
              props.onPick?.(k);
              setTimeout(() => keyUp(k.code), 160);
            }
          }}
        >
          <Preview c={props.c} interactive />
        </div>
      ) : (
        supported &&
        render && (
          <Boundary onFail={() => fail(true)}>
            <WebGL {...props} onFail={() => fail(true)} />
          </Boundary>
        )
      )}
    </div>
  );
}
