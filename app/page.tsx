"use client";
import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import Link from "next/link";
import {
  ArrowRight,
  Keyboard,
  Rotate3D,
  ArrowDown,
  ArrowUpRight,
} from "lucide-react";
import { boardFor } from "@/lib/board";
import Board from "@/components/Board";
import { Layers, Schemes, Switches } from "@/components/Common";
import { Logo, Theme } from "@/components/Header";
import { useStore } from "@/lib/store";
export default function Home() {
  const c = useStore((s) => s.c);
  const scroll = useRef(0),
    container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function update() {
      const el = container.current!;
      scroll.current = Math.max(
        0,
        -el.getBoundingClientRect().top / (el.offsetHeight / 3),
      );
      el.classList.toggle("past-model", el.getBoundingClientRect().bottom <= 0);
    }
    update();
    window.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return (
    <main className="home">
      <div className="experience" ref={container}>
        <div className="pin">
          <Board hero c={c} scroll={scroll} />
        </div>
        <section className="intro">
          <div className="headline">
            <div className="tag">
              <i /> CLACK <em>/</em> MODEL 01
            </div>
            <h1>
              {["MAKE IT", "YOURS"].map((line, i) => (
                <span key={line}>
                  <motion.strong
                    initial={{ y: "100%" }}
                    animate={{ y: "0%" }}
                    transition={{
                      duration: 0.68,
                      delay: 0.05 + i * 0.08,
                      ease: [0.2, 0.7, 0.1, 1],
                    }}
                  >
                    {i ? (
                      line
                    ) : (
                      <>
                        MAKE I<span className="lastT">T</span>
                      </>
                    )}
                    {i === 1 && <b>.</b>}
                  </motion.strong>
                </span>
              ))}
            </h1>
            <motion.div
              className="calls"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
            >
              <p>Design a keyboard that feels like you.</p>
              <div className="flex gap-3">
                <Link href="/studio" className="btn orange">
                  Start building <ArrowRight size={20} />
                </Link>
                <Link href="/typing-test" className="btn outline">
                  <Keyboard size={20} />
                  Try typing
                </Link>
              </div>
            </motion.div>
          </div>
          <div className="spec">
            <strong>{c.size} MECHANICAL KEYBOARD</strong>
            <span>
              {boardFor(c.size).keys.length} KEYS <em>/</em> HOT-SWAPPABLE
            </span>
          </div>
          <div className="dock">
            <Schemes />
            <div className="hint">
              <Rotate3D size={19} />
              Drag to rotate <i /> Press any key
            </div>
            <a href="#detail">
              Scroll to explore <ArrowDown size={17} />
            </a>
          </div>
        </section>
        <section id="detail" className="story">
          <div>
            <div className="tag">
              <i />
              01 / FORM
            </div>
            <h2>
              Every detail
              <br />
              matters.
            </h2>
            <p>
              Follow the curve of each keycap. A shallow dish guides your
              fingers across each row of sculpted keys.
            </p>
          </div>
        </section>
        <section className="story">
          <div>
            <div className="tag">
              <i />
              02 / CONSTRUCTION
            </div>
            <h2>
              Built from the
              <br />
              inside out.
            </h2>
            <Layers />
          </div>
        </section>
      </div>
      <section className="soundStory">
        <div className="tag">
          <i />
          03 / SWITCHES
        </div>
        <h2>Find your sound.</h2>
        <Switches />
        <Link href="/sound-lab" className="btn orange">
          Open Sound Lab <ArrowUpRight />
        </Link>
      </section>
      <section className="colorStory">
        <div>
          <div className="tag">
            <i />
            04 / PALETTE
          </div>
          <h2>
            Your colors.
            <br />
            Your rules.
          </h2>
          <Schemes all />
        </div>
        <Board lazy c={c} />
      </section>
      <section className="end">
        <div>
          <h2>
            WHAT WILL
            <br />
            YOU BUILD<span>?</span>
          </h2>
          <Link className="btn orange" href="/studio">
            Open Studio <ArrowRight />
          </Link>
        </div>
      </section>
      <footer>
        <Logo />
        <Theme />
        <small>BUILT BY YOU.</small>
      </footer>
    </main>
  );
}
