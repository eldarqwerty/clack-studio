"use client";
import {
  memo,
  useMemo,
  useEffect,
  useState,
  useRef,
  useLayoutEffect,
  useCallback,
} from "react";
import { RotateCcw, ArrowRight } from "lucide-react";
import Board, { Preview } from "@/components/Board";
import { Chart } from "@/components/Chart";
import { useStore, keyDown, keyUp } from "@/lib/store";
import { audioBus } from "@/lib/audio";
import {
  advance,
  modes,
  metrics,
  consistency,
  passage,
  physical,
} from "@/lib/typing";
import { record, scores } from "@/lib/library";
import { Score } from "@/lib/board";

const Words = memo(function Words({
  text,
  typed,
}: {
  text: string;
  typed: string;
}) {
  const cursor = useRef<HTMLSpanElement>(null),
    frame = useRef<HTMLDivElement>(null),
    line = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    function place() {
      const c = cursor.current,
        wrapper = frame.current;
      if (!c || !wrapper || !line.current) return;
      const lineHeight = parseFloat(getComputedStyle(wrapper).lineHeight);
      line.current.style.transform =
        "translateY(-" + Math.max(0, c.offsetTop - lineHeight * 1.25) + "px)";
      wrapper.style.setProperty("--x", c.offsetLeft + "px");
      wrapper.style.setProperty("--y", c.offsetTop + "px");
    }
    place();
    window.addEventListener("resize", place);
    document.fonts.ready.then(place);
    return () => window.removeEventListener("resize", place);
  }, [typed, text]);
  let idx = 0;
  return (
    <div className="words" ref={frame}>
      <div ref={line}>
        <i />
        {text
          .slice(0, Math.max(380, typed.length + 340))
          .split(" ")
          .map((word, i) => (
            <span key={i} className="word">
              {[...(word + " ")].map((ch, j) => {
                const n = idx++;
                return (
                  <span
                    key={j}
                    ref={n === typed.length ? cursor : null}
                    className={
                      n >= typed.length
                        ? ""
                        : ch === typed[n]
                          ? "correct"
                          : "wrong"
                    }
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
          ))}
      </div>
    </div>
  );
});
function blank() {
  return {
    start: 0,
    typed: "",
    total: 0,
    errors: 0,
    correct: 0,
    heat: {} as Record<string, number>,
    history: [] as number[],
    samples: [] as number[],
    prev: 0,
    done: false,
  };
}
export default function Typing() {
  const [autoRu, setAutoRu] = useState(true);
  const [mode, setMode] = useState("30s"),
    [lang, language] = useState("EN"),
    [text, setText] = useState("");
  const [typed, setTyped] = useState(""),
    [elapsed, setTime] = useState(0),
    [results, setResults] = useState<Score[]>([]);
  const [extra, setExtra] = useState(false);
  const run = useRef(blank()),
    input = useRef<HTMLInputElement>(null);
  const c = useStore((s) => s.c),
    user = useStore((s) => s.user),
    toast = useStore((s) => s.toast);
  const keyboard = useMemo(
    () =>
      lang === "RU" && autoRu
        ? { ...c, labels: true, language: "Russian" as const }
        : c,
    [lang, autoRu, c],
  );
  const timed = /^\d+s$/.test(mode),
    limit = timed ? parseInt(mode) : 0;
  const [final, finish] = useState<
    (ReturnType<typeof metrics> & { duration: number }) | null
  >(null);
  const reset = useCallback(() => {
    run.current = blank();
    setTyped("");
    setExtra(false);
    setText(passage(lang, timed ? 340 : parseInt(mode)));
    setTime(0);
    finish(null);
    requestAnimationFrame(() => {
      if (matchMedia("(pointer:fine)").matches)
        input.current?.focus({ preventScroll: true });
    });
  }, [mode, timed, lang]);
  useEffect(reset, [reset]);
  useEffect(() => {
    scores()
      .then(setResults)
      .catch(() => toast("Unable to load history"));
  }, [user, toast]);
  const tick = useCallback(() => {
    const r = run.current;
    if (!r.start || r.done) return;
    const now = (performance.now() - r.start) / 1000;
    const duration = limit ? Math.min(now, limit) : now;
    const m = metrics(r.correct, r.total, r.errors, duration);
    setTime(duration);
    if (duration >= r.history.length + 1) {
      r.history.push(m.wpm);
      r.samples.push(r.total - r.prev);
      r.prev = r.total;
    }
    if ((limit && duration >= limit) || r.typed.length >= text.length) {
      r.done = true;
      if (!r.history.length || r.history.at(-1) !== m.wpm)
        r.history.push(m.wpm);
      if (!r.samples.length) r.samples.push(r.total);
      finish({ ...m, duration });
      input.current?.blur();
      const score = {
        ...m,
        mode: mode + " · " + lang,
        duration: +Math.max(0.1, duration).toFixed(2),
      };
      setResults((items) => [
        { ...score, createdAt: new Date().toISOString() },
        ...items,
      ]);
      Promise.resolve()
        .then(() => record(score))
        .catch(() => toast("Unable to save this result"));
    }
  }, [text, mode, lang, limit, toast]);
  useEffect(() => {
    const timer = setInterval(tick, 100);
    function focus(e: KeyboardEvent) {
      if (
        !final &&
        e.key.length === 1 &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        input.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", focus);
    };
  }, [tick, final]);
  function update(next: string) {
    const r = run.current;
    if (!text || r.done) return;
    if (limit && r.start && performance.now() - r.start >= limit * 1000) {
      tick();
      return;
    }
    if (matchMedia("(pointer:coarse)").matches) {
      let same = 0;
      while (same < next.length && r.typed[same] === next[same]) same++;
      for (const ch of next.slice(same)) {
        const k = physical(ch.toLowerCase());
        keyDown(k);
        setTimeout(() => keyUp(k), 105);
      }
    }
    const { typed: now, marks } = advance(text, r.typed, next);
    if (!r.start && marks.length) r.start = performance.now();
    for (const { at, ok } of marks) {
      r.total++;
      if (!ok) {
        r.errors++;
        const k = physical(text[at]);
        r.heat[k] = (r.heat[k] || 0) + 1;
      }
    }
    // The word is over and more letters came: show where Space is due.
    const last = marks.at(-1);
    if (last || !now) setExtra(!!last && !last.ok && last.at === now.length);
    r.typed = now;
    r.correct = [...r.typed].filter((v, i) => v === text[i]).length;
    setTyped(r.typed);
    tick();
  }
  const r = run.current,
    stat = metrics(r.correct, r.total, r.errors, elapsed),
    max = Math.max(1, ...Object.values(r.heat));
  const heat = Object.fromEntries(
    Object.entries(r.heat).map(([k, n]) => [
      k,
      "#ff" + Math.round(186 - (n / max) * 121).toString(16) + "32",
    ]),
  );
  const best = Math.max(
    0,
    ...results.filter((t) => t.mode === mode + " · " + lang).map((t) => t.wpm),
  );
  return (
    <main className="testPage">
      <div className="testBar">
        <h3>
          Typing Test<span>.</span>
        </h3>
        <div className="options">
          {modes.map((m) => (
            <button
              aria-pressed={mode === m}
              key={m}
              onClick={() => (mode === m ? reset() : setMode(m))}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="options">
          {["EN", "RU"].map((l) => (
            <button
              aria-pressed={lang === l}
              key={l}
              onClick={() => (lang === l ? reset() : language(l))}
            >
              {l}
            </button>
          ))}
        </div>
        <button
          className="icon"
          aria-label="Restart"
          title="Restart"
          onClick={reset}
        >
          <RotateCcw />
        </button>
      </div>
      {final ? (
        <section className="results">
          <div className="flex justify-between items-center flex-wrap">
            <h2>
              {final.wpm} <span>WPM</span>
            </h2>
            <button className="btn orange" onClick={reset}>
              Try again <ArrowRight size={19} />
            </button>
          </div>
          <div className="stats">
            {Object.entries({
              "Raw WPM": final.rawWpm,
              Accuracy: final.accuracy + "%",
              Correct: r.total - r.errors,
              Incorrect: r.errors,
              Consistency: consistency(r.samples) + "%",
              Duration: final.duration.toFixed(1) + "s",
              "Personal best": best,
            }).map(([key, v]) => (
              <div key={key}>
                <small>{key}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="graphs">
            <div>
              <h4>Speed over time</h4>
              <Chart data={[0, ...r.history]} />
            </div>
            <div>
              <h4>Error heatmap</h4>
              <Preview
                c={{
                  ...c,
                  main: "#e5e4de",
                  mods: "#bcbab5",
                  space: "#e5e4de",
                  esc: "#aaa9a4",
                  enter: "#aaa9a4",
                  accent: "#aaa9a4",
                  labels: true,
                  legend: "#181818",
                  paint: heat,
                }}
              />
            </div>
          </div>
        </section>
      ) : (
        <>
          <div className="readout">
            <small>
              {timed
                ? Math.ceil(limit - elapsed) + "s"
                : typed.split(" ").length - 1 + " / " + mode}
            </small>
            <span>{elapsed > 0.25 ? stat.wpm : 0} WPM</span>
            <span>{stat.accuracy}%</span>
            <small>
              {!r.start
                ? "Type to start"
                : !timed
                  ? Math.floor(elapsed) + "s"
                  : ""}
            </small>
          </div>
          <div
            className={"typeBox" + (extra ? " extra" : "")}
            onClick={() => {
              // Phones allow sound from this tap, not from the typing itself.
              const { muted, volume } = useStore.getState();
              if (!muted && volume) audioBus();
              input.current?.focus();
            }}
          >
            <Words text={text} typed={typed} />
            <input
              ref={input}
              data-typing
              aria-label="Type the words"
              value={typed}
              onChange={(e) => update(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              onPaste={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              onKeyDown={(e) => {
                if (e.key === "Escape") reset();
              }}
            />
          </div>
          <div className="progress">
            <i
              style={{
                width:
                  (timed
                    ? elapsed / limit
                    : typed.length / (text.length || 1)) *
                    100 +
                  "%",
              }}
            />
          </div>
          <div className="testBoard">
            {lang === "RU" && (
              <label className="autoRu">
                <input
                  type="checkbox"
                  checked={autoRu}
                  onChange={(e) => setAutoRu(e.target.checked)}
                />{" "}
                Русская гравировка
              </label>
            )}
            <Board c={keyboard} />
          </div>
        </>
      )}
    </main>
  );
}
