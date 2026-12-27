"use client";
import { cloud } from "@/lib/cloud";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Copy,
  Pencil,
  Trash2,
  Globe,
  Lock,
  LogOut,
  Plus,
} from "lucide-react";
import { Build, initial, Score, User } from "@/lib/board";
import { api, useStore } from "@/lib/store";
import { localList, removeBuild, saveBuild, scores } from "@/lib/library";
import { Preview } from "@/components/Board";
import { Modal } from "@/components/Modal";
import { Theme } from "@/components/Header";
import { Chart } from "@/components/Chart";

function Auth() {
  const [register, create] = useState(false),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  return (
    <div className="auth">
      <div>
        <div className="tag">
          <i />
          YOUR ACCOUNT
        </div>
        <h2>
          {register ? "Join CLACK" : "Sign in"}
          <span>.</span>
        </h2>
        <p>
          Keep your builds and typing history in one place. Publish your designs
          in the Gallery.
        </p>
      </div>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const body = Object.fromEntries(new FormData(e.currentTarget));
          wait(true);
          warn("");
          try {
            const user = await api<User>(
              register ? "register" : "login",
              "POST",
              body,
            );
            useStore.setState({ user, id: "" });
          } catch (err) {
            warn((err as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        {register && (
          <label>
            Name
            <input
              className="field"
              autoComplete="name"
              name="name"
              required
              maxLength={48}
            />
          </label>
        )}
        <label>
          Email
          <input
            className="field"
            type="email"
            name="email"
            autoComplete="email"
            required
          />
        </label>
        <label>
          Password
          <input
            className="field"
            type="password"
            name="password"
            autoComplete={register ? "new-password" : "current-password"}
            placeholder="At least 8 characters"
            minLength={8}
            maxLength={128}
            required
          />
        </label>
        {error && <span role="alert">{error}</span>}
        <div className="flex gap-4 items-center flex-wrap">
          <button className="btn orange" disabled={busy}>
            {register ? "Register" : "Sign in"} <ArrowRight size={17} />
          </button>
          <button
            type="button"
            className="textLink"
            onClick={() => {
              create(!register);
              warn("");
            }}
          >
            {register ? "Sign in instead" : "Create account"}
          </button>
        </div>
      </form>
    </div>
  );
}
export default function Profile() {
  const { user, toast, load } = useStore();
  const [builds, list] = useState<Build[]>([]),
    [history, results] = useState<Score[]>([]),
    [action, set] = useState<{ title: string; b: Build }>();
  const router = useRouter();
  const refresh = useCallback(async () => {
    try {
      list(user ? await api<Build[]>("builds") : localList<Build>("builds"));
      results(await scores());
    } catch {
      toast("Unable to load profile");
    }
  }, [user, toast]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const average = (key: "wpm" | "accuracy") =>
    Math.round(
      history.reduce((sum, item) => sum + item[key], 0) / (history.length || 1),
    );
  async function change(title: string, b: Build, value?: string) {
    try {
      if (title === "Delete") await removeBuild(b);
      else if (title === "Duplicate") {
        if (user) await api("builds/" + b.id + "/copy", "POST");
        else await saveBuild(b.name.slice(0, 42) + " copy", b.configuration);
      } else {
        const saved = await saveBuild(
          value || b.name,
          b.configuration,
          b.id,
          title === "Rename" ? undefined : !b.isPublic,
        );
        if (saved.id === useStore.getState().id)
          useStore.setState({ name: saved.name });
      }
      set(undefined);
      await refresh();
    } catch (err) {
      toast((err as Error).message);
    }
  }
  return (
    <main className="page profile">
      {user ? (
        <div className="between flex-wrap">
          <h2>
            {user.name}
            <span>.</span>
          </h2>
          <button
            className="btn outline small"
            onClick={async () => {
              await api("logout", "POST");
              load(initial);
              useStore.setState({ user: null });
            }}
          >
            Sign out <LogOut size={17} />
          </button>
        </div>
      ) : cloud ? (
        <Auth />
      ) : (
        <section>
          <div className="tag">
            <i />
            LOCAL LIBRARY
          </div>
          <h2>
            My collection<span>.</span>
          </h2>
          <p>
            Builds and typing results stay in this browser. Use Share in Studio
            to send a design to a friend.
          </p>
        </section>
      )}
      <div className="profileBlock">
        <div className="between flex-wrap gap-3">
          <h3>
            {user ? "Your builds" : "On this device"}{" "}
            <small>/ {builds.length}</small>
          </h3>
          <Link className="btn small black" href="/studio">
            Open Studio <Plus size={16} />
          </Link>
        </div>
        {builds.map((b) => (
          <article className="saved" key={b.id}>
            <button
              onClick={() => {
                load(b.configuration, b.name, b.id);
                router.push("/studio");
              }}
            >
              <Preview c={b.configuration} />
              <span>
                <h4>{b.name}</h4>
                <small>
                  {b.configuration.size ?? "60%"} · {b.configuration.switch} /{" "}
                  {b.isPublic ? "Published" : user ? "Private" : "Guest"}
                </small>
              </span>
            </button>
            <div className="flex gap-1">
              {(
                [
                  ["Rename", Pencil],
                  ["Duplicate", Copy],
                  [
                    b.isPublic ? "Unpublish" : "Publish",
                    b.isPublic ? Lock : Globe,
                  ],
                  ["Delete", Trash2],
                ] as const
              ).map(([title, Icon], i) =>
                !user && i === 2 ? null : (
                  <button
                    key={title}
                    title={title}
                    aria-label={title}
                    className="icon"
                    onClick={() =>
                      title === "Delete" || title === "Rename"
                        ? set({ title, b })
                        : change(title, b)
                    }
                  >
                    <Icon />
                  </button>
                ),
              )}
            </div>
          </article>
        ))}
        {!builds.length && (
          <p>Save your first design in Studio to see it here.</p>
        )}
      </div>
      <div className="profileBlock">
        <div className="between">
          <h3>Typing history</h3>
          <Link className="textLink" href="/typing-test">
            Take a test
          </Link>
        </div>
        {history.length ? (
          <>
            <div className="stats">
              {Object.entries({
                "Best WPM": Math.max(...history.map((t) => t.wpm)),
                "Average WPM": average("wpm"),
                Accuracy: average("accuracy") + "%",
              }).map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
            <Chart
              data={history
                .slice(0, 40)
                .reverse()
                .map((t) => t.wpm)}
            />
            {history.map((t, i) => (
              <div className="history" key={i}>
                <small>
                  {new Date(t.createdAt).toLocaleDateString("en-GB")}
                </small>
                <span>{t.mode}</span>
                <strong>{t.wpm} WPM</strong>
                <span>{t.accuracy}%</span>
              </div>
            ))}
          </>
        ) : (
          <p>Complete a typing test to track your speed and accuracy.</p>
        )}
      </div>
      <div className="profileBlock">
        <Theme />
      </div>
      {action && (
        <Modal title={action.title + " build"} close={() => set(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void change(
                action.title,
                action.b,
                String(new FormData(e.currentTarget).get("name") || "").trim(),
              );
            }}
          >
            {action.title === "Rename" ? (
              <input
                className="field"
                name="name"
                required
                maxLength={48}
                defaultValue={action.b.name}
              />
            ) : (
              <p>Permanently remove “{action.b.name}” from your library?</p>
            )}
            <button className="btn orange">{action.title}</button>
          </form>
        </Modal>
      )}
    </main>
  );
}
