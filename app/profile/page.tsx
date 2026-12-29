"use client";
import { cloud } from "@/lib/cloud";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Copy,
  KeyRound,
  Link2,
  Pencil,
  Trash2,
  Globe,
  Lock,
  LogOut,
  Plus,
} from "lucide-react";
import { Build, initial, Score } from "@/lib/board";
import { api, useStore } from "@/lib/store";
import {
  adoptBuilds,
  copyLink,
  listBuilds,
  localList,
  removeBuild,
  saveBuild,
  scores,
} from "@/lib/library";
import { AuthForm } from "@/components/Auth";
import { PublishDialog } from "@/components/Publish";
import { Preview } from "@/components/Board";
import { Modal } from "@/components/Modal";
import { PasswordDialog } from "@/components/Password";
import { Chart } from "@/components/Chart";

function Auth() {
  const [register, create] = useState(false);
  return (
    <div className="auth">
      <div>
        <h2>
          {register ? "Join CLACK" : "Sign in"}
          <span>.</span>
        </h2>
        <p>
          Keep your builds and typing history in one place. Publish your designs
          in the Gallery.
        </p>
      </div>
      <AuthForm register={register} toggle={create} />
    </div>
  );
}
export default function Profile() {
  const { user, toast, load } = useStore();
  const [builds, list] = useState<Build[]>([]),
    [history, results] = useState<Score[]>([]),
    [action, set] = useState<{ title: string; b: Build }>(),
    [total, count] = useState(0),
    [device, onDevice] = useState(0),
    [shown, publish] = useState(0),
    [locking, lock] = useState(false),
    [busy, wait] = useState(false);
  const router = useRouter();
  const refresh = useCallback(
    async (atLeast = 1) => {
      try {
        const saved = await listBuilds(atLeast);
        list(saved.items);
        count(saved.total);
        publish(saved.published);
        onDevice(user ? localList<Build>("builds").length : 0);
        results(await scores());
      } catch {
        toast("Unable to load profile");
      }
    },
    [user, toast],
  );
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
          useStore.setState({ name: saved.name, live: saved.isPublic });
      }
      set(undefined);
      await refresh(builds.length);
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
          <div className="flex flex-wrap gap-3">
            <button className="btn outline small" onClick={() => lock(true)}>
              Change password <KeyRound size={17} />
            </button>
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
        </div>
      ) : cloud ? (
        <Auth />
      ) : (
        <section>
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
            {user ? "Your builds" : "On this device"} <small>/ {total}</small>
          </h3>
          <Link className="btn small black" href="/studio">
            Open Studio <Plus size={16} />
          </Link>
        </div>
        {user && !!shown && (
          <div className="deviceNote between flex-wrap gap-3">
            <p>
              Your author page shows{" "}
              {shown === 1 ? "1 published build" : shown + " published builds"}.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link className="btn small outline" href={"/author/" + user.id}>
                Open page
              </Link>
              <button
                className="btn small outline"
                onClick={() => copyLink(location.origin + "/author/" + user.id)}
              >
                Copy link <Link2 size={17} />
              </button>
            </div>
          </div>
        )}
        {!!device && (
          <div className="deviceNote between flex-wrap gap-3">
            <p>
              {device === 1 ? "1 build is" : device + " builds are"} saved only
              in this browser.
            </p>
            <button
              className="btn small outline"
              disabled={busy}
              onClick={async () => {
                wait(true);
                try {
                  await adoptBuilds();
                  toast("Added to your account");
                } catch (err) {
                  toast((err as Error).message);
                }
                await refresh();
                wait(false);
              }}
            >
              Add to your account
            </button>
          </div>
        )}
        {builds.map((b) => (
          <article className="saved" key={b.id}>
            <button
              onClick={() => {
                load(b.configuration, b.name, b.id, b.isPublic);
                router.push("/studio");
              }}
            >
              <Preview c={b.configuration} />
              <span>
                <h4>{b.name}</h4>
                <small>
                  {b.configuration.size ?? "60%"} · {b.configuration.switch} /{" "}
                  {b.hidden && b.isPublic
                    ? "Hidden by a moderator"
                    : b.isPublic
                      ? "Published"
                      : user
                        ? "Private"
                        : "Guest"}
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
                      title !== "Duplicate" && title !== "Unpublish"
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
        {builds.length < total && (
          <button
            className="btn small outline more"
            onClick={() => refresh(builds.length + 1)}
          >
            Load more
          </button>
        )}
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
      {locking && user && (
        <PasswordDialog user={user} close={() => lock(false)} />
      )}
      {action?.title === "Publish" && (
        <PublishDialog
          name={action.b.name}
          c={action.b.configuration}
          id={action.b.id}
          close={() => set(undefined)}
          done={() => refresh(builds.length)}
        />
      )}
      {action && action.title !== "Publish" && (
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
