"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, X } from "lucide-react";
import { audition, releaseFocus } from "@/components/Common";
import type { Switch } from "@/lib/board";
import { prepare, recordings } from "@/lib/recordings";
import { editable, useStore } from "@/lib/store";

// The board always plays the switch in the store. Comparing only remembers the
// other one and which of the two places it takes.
export function Compare({
  on,
  toggle,
}: {
  on: boolean;
  toggle: (on: boolean) => void;
}) {
  return on ? (
    <Pair close={() => toggle(false)} />
  ) : (
    <button
      className="btn small outline compareStart"
      onClick={() => toggle(true)}
    >
      <ArrowLeftRight size={16} /> Compare two sounds
    </button>
  );
}
function Pair({ close }: { close: () => void }) {
  const current = useStore((s) => s.c.switch);
  const [{ side, other }, set] = useState<{ side: 0 | 1; other: Switch }>(
    () => ({
      side: 0,
      other: current === "Kailh Box Jade" ? "Epomaker SK71" : "Kailh Box Jade",
    }),
  );
  // Going back and forth is one step for Undo, not twenty.
  const moved = useRef(false);
  useEffect(
    () =>
      useStore.subscribe((now, before) => {
        if (now.c.switch !== before.c.switch)
          set((pair) =>
            now.c.switch === pair.other
              ? { side: pair.side ? 0 : 1, other: before.c.switch }
              : pair,
          );
      }),
    [],
  );
  useEffect(() => {
    if (recordings[other]) void prepare(other, true);
  }, [other]);
  const pair = side ? [other, current] : [current, other];
  function listen(place: number) {
    const type = pair[place];
    audition(type, moved.current);
    if (type !== current) moved.current = true;
  }
  const press = useRef(listen);
  useEffect(() => {
    press.current = listen;
  });
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (
        (e.code !== "ArrowLeft" && e.code !== "ArrowRight") ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        editable(e.target) ||
        document.querySelector("dialog[open]")
      )
        return;
      // The arrows choose a sound here, so the board must not type them too.
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) press.current(e.code === "ArrowLeft" ? 0 : 1);
    }
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, []);
  const card = (place: number) => (
    <button
      aria-pressed={place === side}
      onClick={(e) => {
        releaseFocus(e);
        listen(place);
      }}
    >
      <b>{pair[place]}</b>
      <small>{recordings[pair[place]]?.sound ?? "Synthesized"}</small>
    </button>
  );
  return (
    <section className="compare" aria-label="Compare two sounds">
      <div className="between">
        <b>Compare</b>
        <button className="icon" aria-label="Stop comparing" onClick={close}>
          <X />
        </button>
      </div>
      <div className="pair">
        {card(0)}
        <button
          className="icon"
          aria-label="Switch sound"
          title="Switch sound"
          onClick={(e) => {
            releaseFocus(e);
            listen(side ? 0 : 1);
          }}
        >
          <ArrowLeftRight />
        </button>
        {card(1)}
      </div>
      <p>
        <span className="withKeys">
          Type, then press ← or → to hear the other keyboard.{" "}
        </span>
        Pick from the list to replace the highlighted one.
      </p>
    </section>
  );
}
