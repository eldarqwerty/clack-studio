"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  Sun,
  Moon,
  UserRound,
  Volume2,
  VolumeX,
  Menu,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import {
  hydrate,
  useStore,
  keyDown,
  keyUp,
  clearKeys,
  editable,
} from "@/lib/store";
import { closeAudio, unlock } from "@/lib/audio";
const links = [
  ["Studio", "/studio"],
  ["Sound Lab", "/sound-lab"],
  ["ASMR", "/asmr"],
  ["Typing Test", "/typing-test"],
  ["Gallery", "/gallery"],
];
export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="CLACK home">
      <svg viewBox="0 0 42 36" fill="none" width="39" aria-hidden>
        <path
          d="M6 6Q7 2 12 2H30Q35 2 36 6L41 26Q42 34 35 34H7Q0 34 1 26Z"
          fill="currentColor"
        />
        <path
          d="M10 7Q10.5 5 14 5H28Q31 5 32 7L34 18Q34 22 30 22H12Q8 22 8 18Z"
          stroke="var(--paper)"
          strokeWidth="2.6"
        />
        <path d="M15 14H27" stroke="var(--paper)" strokeWidth="2.6" />
      </svg>
      CLACK
    </Link>
  );
}
function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => set(document.documentElement.dataset.theme === "dark"), []);
  return (
    <button
      className="icon theme"
      aria-label="Dark mode"
      aria-pressed={dark}
      title={dark ? "Light mode" : "Dark mode"}
      onClick={() => {
        const next = dark ? "light" : "dark";
        set(!dark);
        document.documentElement.dataset.theme = next;
        localStorage.setItem("clack-theme", next);
      }}
    >
      {/* The style sheet picks one, so the right icon shows from the start. */}
      <Sun />
      <Moon />
    </button>
  );
}
export default function Header() {
  const path = usePathname().replace(/\/$/, "") || "/",
    [menu, set] = useState(false);
  const { muted, sound, volume, notice, user } = useStore();
  useEffect(() => {
    const unsub = hydrate();
    function down(e: KeyboardEvent) {
      if (
        !e.repeat &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !editable(e.target) &&
        // Only a keyboard on the screen sounds. A dialog covers the page, but
        // the Gallery shows a build of its own in one.
        document.querySelector(".board") &&
        (useStore.getState().shown || !document.querySelector("dialog[open]"))
      )
        keyDown(e.code);
      if (e.key === "Escape") set(false);
    }
    function up(e: KeyboardEvent) {
      keyUp(e.code);
    }
    const clear = clearKeys;
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    window.addEventListener("touchend", unlock, true);
    window.addEventListener("click", unlock, true);
    return () => {
      unsub();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      window.removeEventListener("touchend", unlock, true);
      window.removeEventListener("click", unlock, true);
    };
  }, []);
  useEffect(() => {
    set(false);
    return () => {
      clearKeys();
      closeAudio();
    };
  }, [path]);
  return (
    <>
      <header>
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Logo />
        </motion.div>
        <nav className={menu ? "open" : ""}>
          {links.map(([title, url]) => (
            <Link
              aria-current={url === path ? "page" : undefined}
              key={url}
              href={url}
            >
              {title}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <button
            className="icon"
            aria-label={muted ? "Enable sound" : "Mute sound"}
            onClick={() => sound(volume || 0.65, !muted)}
          >
            {muted || !volume ? <VolumeX /> : <Volume2 />}
          </button>
          <Theme />
          <Link className="icon" aria-label="Profile" href="/profile">
            {user ? (
              <b className="avatar">{user.name[0].toUpperCase()}</b>
            ) : (
              <UserRound />
            )}
          </Link>
          {path === "/studio" ? (
            <button
              className="btn small black"
              onClick={() => window.dispatchEvent(new Event("save-build"))}
            >
              Save <ArrowUpRight size={17} />
            </button>
          ) : (
            <Link href="/studio" className="btn small black">
              Build yours <ArrowUpRight size={17} />
            </Link>
          )}
          <button
            className="icon mobile"
            aria-label="Menu"
            onClick={() => set(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      {notice && (
        <div role="status" className="notice">
          {notice}
        </div>
      )}
    </>
  );
}
