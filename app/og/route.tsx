import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import {
  boardFor,
  caseColor,
  color,
  Config,
  initial,
  Key,
  metalColors,
} from "@/lib/board";
import { engravingFor, hasIcon, winSquares } from "@/lib/legends";
import { readDesign, readName } from "@/lib/link";
import { published, publishedBy } from "@/lib/published";
const fonts = Promise.all(
  ([600, 700] as const).map(async (weight) => ({
    name: "Geist",
    weight,
    data: await readFile(
      join(
        process.cwd(),
        "node_modules/geist/dist/fonts/geist-sans",
        weight === 600 ? "Geist-SemiBold.ttf" : "Geist-Bold.ttf",
      ),
    ),
  })),
);
// Only characters the font has: anything else would be fetched from outside.
const clean = (text: string) =>
  text
    .replaceAll("−", "-")
    .replace(/[^\u0020-\u007e\u00a1-\u00ff\u0400-\u045f←↑→↓]/g, "")
    .trim();
function Cap({ k, c, u }: { k: Key; c: Config; u: number }) {
  const text = clean(engravingFor(k, c)),
    ink = c.inks[k.code] || (k.code === "Space" && c.spaceInk) || c.legend,
    pair = /^\S \S$/.test(text),
    space = k.code === "Space",
    side = k.w * u - 0.05 * u,
    tall = k.h * u - 0.05 * u;
  return (
    <div
      style={{
        position: "absolute",
        display: "flex",
        left: (k.x - k.w / 2 + 0.025) * u,
        top: (k.z - k.h / 2 + 0.025) * u,
        width: side,
        height: tall,
        borderRadius: 0.1 * u,
        background: color(c, k),
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: side,
          height: tall,
          borderRadius: 0.1 * u,
          background: "rgba(0,0,0,.26)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0.07 * u,
          top: 0.03 * u,
          width: side - 0.14 * u,
          height: tall - 0.2 * u,
          borderRadius: 0.1 * u,
          background: color(c, k),
          color: ink,
          display: "flex",
          flexDirection: "column",
          alignItems: space ? "center" : "flex-start",
          justifyContent: space ? "center" : "flex-start",
          padding: space ? 0 : `${0.06 * u}px ${0.09 * u}px`,
          fontSize: (text.length === 1 ? 0.3 : pair ? 0.22 : 0.17) * u,
          fontWeight: 600,
          lineHeight: 1.15,
          whiteSpace: "nowrap",
        }}
      >
        {!hasIcon(k) &&
          (pair ? text.split(" ") : [text]).map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        {hasIcon(k) &&
          text &&
          winSquares(0.12 * u, 0.12 * u, 0.2 * u).map((s) => (
            <div
              key={s.x + "," + s.y}
              style={{
                position: "absolute",
                left: s.x,
                top: s.y,
                width: s.side,
                height: s.side,
                background: ink,
              }}
            />
          ))}
      </div>
    </div>
  );
}
function Keyboard({ c }: { c: Config }) {
  const { width, depth, keys, knob, lcd } = boardFor(c.size, c);
  const u = Math.min(1060 / (width + 0.6), 345 / (depth + 0.6)),
    w = (width + 0.6) * u,
    h = (depth + 0.6) * u,
    shell = caseColor(c);
  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        width: w,
        height: h + 0.28 * u,
        transform: "rotate(-5deg)",
      }}
    >
      {[
        { top: 0.34 * u, background: "rgba(40,30,20,.16)" },
        { top: 0.2 * u, background: shell },
        { top: 0.2 * u, background: "rgba(0,0,0,.34)" },
        { top: 0, background: shell },
      ].map((style, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 0,
            width: w,
            height: h,
            borderRadius: 0.24 * u,
            ...style,
          }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: 0.2 * u,
          top: 0.2 * u,
          width: w - 0.4 * u,
          height: h - 0.4 * u,
          borderRadius: 0.14 * u,
          background: "rgba(0,0,0,.2)",
        }}
      />
      <div
        style={{
          position: "absolute",
          display: "flex",
          left: w / 2,
          top: h / 2,
        }}
      >
        {[
          lcd && { ...lcd, gap: 0.04, radius: 0.1, background: "#151619" },
          knob && {
            ...knob,
            gap: 0.05,
            radius: 0.5,
            background: metalColors[c.metal],
          },
        ].map(
          (part, i) =>
            part && (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: (part.x - part.w / 2 + part.gap) * u,
                  top: (part.z - part.h / 2 + part.gap) * u,
                  width: (part.w - part.gap * 2) * u,
                  height: (part.h - part.gap * 2) * u,
                  borderRadius: part.radius * u,
                  background: part.background,
                }}
              />
            ),
        )}
        {keys.map((k) => (
          <Cap key={k.code} k={k} c={c} u={u} />
        ))}
      </div>
    </div>
  );
}
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const build = await published(query.get("build"));
  const author = await publishedBy(query.get("author"));
  const design = readDesign(query.get("d"));
  const c = build?.config ?? author?.latest.config ?? design ?? initial;
  const name = build
    ? build.name
    : author
      ? author.name
      : design
        ? readName(query.get("n")) || "Shared keyboard"
        : "Design your own keyboard";
  const title = clean(name) || (author ? "CLACK author" : "Custom keyboard");
  const note = build
    ? `${c.size} keyboard by ${clean(build.author) || "a CLACK author"}`
    : author
      ? `${author.count === 1 ? "1 keyboard" : author.count + " keyboards"} made in CLACK`
      : design
        ? `${c.size} keyboard, ${c.switch} switches`
        : "Build it in 3D, hear it, type on it";
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "#f2f1ed",
        color: "#181818",
        fontFamily: "Geist",
        padding: "44px 60px 0",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "block",
              lineClamp: 1,
              width: 840,
              fontWeight: 700,
              fontSize: title.length > 22 ? 48 : 68,
              letterSpacing: "-0.05em",
              lineHeight: 1.1,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 30, fontWeight: 600, color: "#64625c" }}>
            {note}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 44,
            fontWeight: 700,
            letterSpacing: "-0.06em",
          }}
        >
          CLACK<span style={{ color: "#ff501a" }}>.</span>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Keyboard c={c} />
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: await fonts,
      headers: {
        // A published build can be hidden or renamed, so it is kept briefly.
        "Cache-Control":
          design && !build && !author
            ? "public, max-age=86400, s-maxage=604800"
            : "public, max-age=300, s-maxage=600",
      },
    },
  );
}
