"use client";
import { cloud } from "@/lib/cloud";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag, Heart, Link2, Search, SlidersHorizontal } from "lucide-react";
import { Build, finishInfo, presets } from "@/lib/board";
import { grouped } from "@/lib/recordings";
import { GalleryView, Page, pageSize, reasons } from "@/lib/gallery";
import { official } from "@/lib/official";
import { useStore, api } from "@/lib/store";
import { copyLink, share } from "@/lib/library";
import { releaseFocus } from "@/components/Common";
import { Author, Card } from "@/components/Card";
import Board from "@/components/Board";
import { Modal } from "@/components/Modal";

// Without a database the Gallery shows the official designs from the bundle.
function bundled(): Build[] {
  let favorites: string[] = [];
  try {
    favorites = JSON.parse(localStorage.getItem("clack-favorites") || "[]");
  } catch {}
  return [...official, ...presets].map(({ name, config }, i) => ({
    id: "local-" + i,
    name,
    configuration: config,
    isPublic: true,
    user: { official: true, name: "CLACK" },
    liked: favorites.includes(name),
    likes: 0,
  }));
}
// The same list is the page of one author when it gets one.
export default function Gallery({
  author,
}: {
  author?: { id: string; name: string; count: number };
}) {
  const [items, list] = useState<Build[]>([]),
    [next, more] = useState<number | null>(null),
    [active, set] = useState<Build>(),
    [pending, loading] = useState(true),
    [failed, fail] = useState(false);
  const [q, search] = useState(""),
    [query, submit] = useState(""),
    [sort, order] = useState("Newest"),
    [filter, choose] = useState(""),
    [view, show] = useState<GalleryView>("published"),
    [shown, reveal] = useState(pageSize),
    [reporting, report] = useState(false);
  const { user, load, toast } = useStore(),
    router = useRouter();
  const request = useRef(0);
  const authorId = author?.id ?? "";
  useEffect(() => {
    const wait = setTimeout(() => submit(q.trim()), 250);
    return () => clearTimeout(wait);
  }, [q]);
  const fetchPage = useCallback(
    async (skip: number) => {
      const turn = ++request.current;
      loading(true);
      fail(false);
      try {
        const page = await api<Page>(
          "gallery?" +
            new URLSearchParams({
              q: query,
              switch: filter,
              sort,
              view,
              skip: String(skip),
              author: authorId,
            }),
        );
        if (turn !== request.current) return;
        list((now) => {
          if (!skip) return page.items;
          const known = new Set(now.map((b) => b.id));
          return [...now, ...page.items.filter((b) => !known.has(b.id))];
        });
        more(page.next);
      } catch {
        if (turn === request.current) fail(true);
      } finally {
        if (turn === request.current) loading(false);
      }
    },
    [query, filter, sort, view, authorId],
  );
  const account = user?.id;
  useEffect(() => {
    if (cloud) void fetchPage(0);
    else {
      list(bundled());
      loading(false);
    }
  }, [fetchPage, account]);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("build");
    if (!id || !cloud) return;
    history.replaceState(null, "", location.pathname);
    api<Build>("builds/" + encodeURIComponent(id))
      .then(set)
      .catch(() => toast("This build is no longer in the Gallery"));
  }, [toast]);
  let visible = items;
  if (!cloud) {
    visible = items.filter(
      (b) =>
        (!filter || b.configuration.switch === filter) &&
        b.name.toLowerCase().includes(query.toLowerCase()),
    );
    if (sort === "Favorites first")
      visible.sort((a, b) => Number(b.liked) - Number(a.liked));
  }
  const rest = cloud ? next !== null : visible.length > shown;
  if (!cloud) visible = visible.slice(0, shown);
  const selected = active && (items.find((b) => b.id === active.id) || active);
  const heard = selected?.configuration;
  const stage = useRef(null as HTMLDivElement | null);
  useEffect(() => {
    if (!heard) return;
    useStore.setState({ shown: heard });
    // Otherwise Space would press the Close button.
    stage.current?.focus();
    return () => useStore.setState({ shown: null });
  }, [heard]);
  function patch(b: Build, updates: Partial<Build>) {
    list((now) =>
      now.map((item) => (item.id === b.id ? { ...item, ...updates } : item)),
    );
    set((now) => (now?.id === b.id ? { ...now, ...updates } : now));
  }
  async function like(b: Build) {
    if (!cloud) {
      const updated = items.map((it) =>
        it.id === b.id ? { ...it, liked: !it.liked } : it,
      );
      try {
        localStorage.setItem(
          "clack-favorites",
          JSON.stringify(updated.filter((it) => it.liked).map((it) => it.name)),
        );
        list(updated);
      } catch {
        toast("Browser storage unavailable");
      }
      return;
    }
    if (!user) {
      toast("Sign in to like a build");
      return;
    }
    try {
      patch(
        b,
        await api<{ liked: boolean; likes: number }>(
          "builds/" + b.id + "/like",
          "POST",
          { liked: !b.liked },
        ),
      );
    } catch (err) {
      toast((err as Error).message);
    }
  }
  async function review(b: Build, hidden: boolean) {
    try {
      await api("builds/" + b.id + "/review", "POST", { hidden });
      toast(hidden ? "Hidden from the Gallery" : "Visible in the Gallery");
      close();
      await fetchPage(0);
    } catch (err) {
      toast((err as Error).message);
    }
  }
  const linkTo = (b: Build) =>
    cloud
      ? location.origin + "/gallery?build=" + encodeURIComponent(b.id)
      : share(b.configuration, b.name);
  function close() {
    set(undefined);
    report(false);
  }
  const likeButton = (b: Build) => (
    <button
      aria-label={(cloud ? "Like " : "Favorite ") + b.name}
      aria-pressed={b.liked}
      className="like"
      onClick={(e) => {
        releaseFocus(e);
        void like(b);
      }}
    >
      <Heart size={18} fill={b.liked ? "currentColor" : "none"} />
      {cloud && b.likes}
    </button>
  );
  return (
    <main className="page gallery">
      <div className="galleryTitle">
        {author ? (
          <div className="authorHead">
            <h2>
              {author.name}
              <span>.</span>
            </h2>
            <p className="authorNote">
              {author.count === 1 ? "1 build" : author.count + " builds"} in the
              Gallery
            </p>
          </div>
        ) : (
          <h2>
            Gallery<span>.</span>
          </h2>
        )}
        {author && (
          <button
            className="btn small outline"
            onClick={() => copyLink(location.origin + "/author/" + author.id)}
          >
            Copy link <Link2 size={17} />
          </button>
        )}
        {(!author || author.count > pageSize) && (
          <div className="filters">
            <label className="field">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search builds"
                maxLength={60}
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {user?.admin && !author && (
              <select
                className="field"
                aria-label="Moderation"
                value={view}
                onChange={(e) => show(e.target.value as GalleryView)}
              >
                <option value="published">Published</option>
                <option value="reported">Reported</option>
                <option value="hidden">Hidden</option>
              </select>
            )}
            <select
              className="field"
              aria-label="Filter switches"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All switches</option>
              {grouped.map(([label, list]) => (
                <optgroup label={label} key={label}>
                  {list.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <select
              className="field"
              aria-label="Sort"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              <option>Newest</option>
              {cloud ? (
                <option>Popular</option>
              ) : (
                <option>Favorites first</option>
              )}
            </select>
          </div>
        )}
      </div>
      <section className="gridBuilds" aria-busy={pending}>
        {visible.map((b) => (
          <Card
            key={b.id}
            b={author ? { ...b, author: undefined } : b}
            open={() => set(b)}
          >
            {likeButton(b)}
          </Card>
        ))}
      </section>
      {failed ? (
        <div className="stack more">
          <p role="alert">Unable to load builds.</p>
          <button
            className="btn small outline"
            onClick={() => fetchPage(items.length ? (next ?? 0) : 0)}
          >
            Try again
          </button>
        </div>
      ) : (
        !visible.length && (
          <p>
            {pending ? "Loading builds…" : "No builds match these filters."}
          </p>
        )
      )}
      {!failed && !!visible.length && rest && (
        <button
          className="btn outline more"
          disabled={pending}
          onClick={() =>
            cloud ? fetchPage(next!) : reveal((n) => n + pageSize)
          }
        >
          {pending ? "Loading…" : "Load more"}
        </button>
      )}
      {selected && (
        <Modal title={selected.name} close={close} wide>
          <div
            className="buildView"
            ref={stage}
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.code === "Space") e.preventDefault();
            }}
            style={{ background: selected.configuration.bg }}
          >
            <Board c={selected.configuration} />
          </div>
          <div className="between flex-wrap gap-3">
            <div>
              <h4>
                <Author
                  user={selected.user}
                  id={author ? undefined : selected.author}
                />
              </h4>
              <small>
                {selected.configuration.switch} /{" "}
                {finishInfo[selected.configuration.finish][0]}
              </small>
              <p className="hearNote">Type or press the keys to hear it.</p>
            </div>
            {likeButton(selected)}
            {selected.isPublic && !selected.hidden && (
              <button
                className="btn outline"
                onClick={(e) => {
                  releaseFocus(e);
                  void copyLink(linkTo(selected));
                }}
              >
                Copy link <Link2 size={17} />
              </button>
            )}
            <button
              className="btn orange"
              onClick={() => {
                load(
                  structuredClone(selected.configuration),
                  selected.name.slice(0, 42) + " copy",
                );
                router.push("/studio");
              }}
            >
              Customize this build <SlidersHorizontal size={17} />
            </button>
          </div>
          {cloud && !selected.user.official && !selected.mine && (
            <div className="reportBar">
              {reporting ? (
                <form
                  className="flex flex-wrap gap-3 items-center"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await api("builds/" + selected.id + "/report", "POST", {
                        reason: new FormData(e.currentTarget).get("reason"),
                      });
                      report(false);
                      toast("Report sent. Thank you");
                    } catch (err) {
                      toast((err as Error).message);
                    }
                  }}
                >
                  <select
                    className="field"
                    name="reason"
                    aria-label="Reason for the report"
                  >
                    {reasons.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <button className="btn small black">Send report</button>
                  <button
                    type="button"
                    className="textLink"
                    onClick={() => report(false)}
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <button
                  className="reportLink"
                  onClick={() =>
                    user ? report(true) : toast("Sign in to report a build")
                  }
                >
                  <Flag size={15} /> Report this build
                </button>
              )}
            </div>
          )}
          {user?.admin && !selected.user.official && (
            <div className="reportBar between flex-wrap gap-3">
              <p>
                {selected.reports?.length
                  ? "Reports: " + selected.reports.join(", ")
                  : "No open reports"}
              </p>
              <div className="flex gap-3">
                {(selected.hidden || !!selected.reports?.length) && (
                  <button
                    className="btn small outline"
                    onClick={() => review(selected, false)}
                  >
                    {selected.hidden ? "Show again" : "Keep"}
                  </button>
                )}
                {!selected.hidden && (
                  <button
                    className="btn small black"
                    onClick={() => review(selected, true)}
                  >
                    Hide from Gallery
                  </button>
                )}
              </div>
            </div>
          )}
        </Modal>
      )}
    </main>
  );
}
