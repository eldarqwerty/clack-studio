"use client";
import { cloud } from "@/lib/cloud";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Search, ArrowUpRight, SlidersHorizontal } from "lucide-react";
import { Build, finishInfo, switches, presets } from "@/lib/board";
import { useStore, api } from "@/lib/store";
import { Palette } from "@/components/Common";
import Board, { Preview } from "@/components/Board";
import { Modal } from "@/components/Modal";

export default function Gallery() {
  const [items, list] = useState<Build[]>([]),
    [active, set] = useState(""),
    [pending, loading] = useState(true);
  const [q, search] = useState(""),
    [sort, order] = useState("Newest"),
    [filter, choose] = useState("");
  const { user, load, toast } = useStore(),
    router = useRouter();
  useEffect(() => {
    if (!cloud) {
      let favorites: string[] = [];
      try {
        favorites = JSON.parse(localStorage.getItem("clack-favorites") || "[]");
      } catch {}
      list(
        presets.map(({ name, config }, i) => ({
          id: "preset-" + (i + 1),
          name,
          configuration: config,
          isPublic: true,
          user: { official: true, name: "CLACK" },
          liked: favorites.includes(name),
          likes: 0,
        })),
      );
      loading(false);
      return;
    }
    api<Build[]>("gallery")
      .then(list)
      .catch(() => toast("Unable to load builds"))
      .finally(() => loading(false));
  }, [user, toast]);
  const visible = items.filter(
    (b) =>
      (!filter || b.configuration.switch === filter) &&
      (b.name + " " + b.user.name).toLowerCase().includes(q.toLowerCase()),
  );
  if (sort === "Popular") visible.sort((a, b) => b.likes - a.likes);
  if (sort === "Favorites first")
    visible.sort((a, b) => Number(b.liked) - Number(a.liked));
  const selected = items.find((b) => b.id === active);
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
      const updates = await api<{ liked: boolean; likes: number }>(
        "builds/" + b.id + "/like",
        "POST",
        { liked: !b.liked },
      );
      list((items) =>
        items.map((item) =>
          item.id === b.id ? { ...item, ...updates } : item,
        ),
      );
    } catch (err) {
      toast((err as Error).message);
    }
  }
  const likeButton = (b: Build) => (
    <button
      aria-label={(cloud ? "Like " : "Favorite ") + b.name}
      aria-pressed={b.liked}
      className="like"
      onClick={() => like(b)}
    >
      <Heart size={18} fill={b.liked ? "currentColor" : "none"} />
      {cloud && b.likes}
    </button>
  );
  return (
    <main className="page gallery">
      <div className="tag">
        <i />
        {cloud ? "COMMUNITY" : "OFFICIAL PRESETS"} / MODEL 01
      </div>
      <div className="galleryTitle">
        <h2>
          Gallery<span>.</span>
        </h2>
        <div className="filters">
          <label className="field">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search builds"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <select
            className="field"
            aria-label="Filter switches"
            value={filter}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All switches</option>
            {switches.map((s) => (
              <option key={s}>{s}</option>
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
      </div>
      <section className="gridBuilds">
        {visible.map((b) => (
          <article key={b.id}>
            <button
              className="thumb"
              onClick={() => set(b.id)}
              aria-label={"Open " + b.name}
            >
              <Preview c={b.configuration} />
              <ArrowUpRight />
            </button>
            <div className="between">
              <button onClick={() => set(b.id)}>
                <h4>{b.name}</h4>
              </button>
              {likeButton(b)}
            </div>
            <div className="between">
              <span>
                {b.user.official ? "CLACK Official" : b.user.name} <em> / </em>{" "}
                {b.configuration.size ?? "60%"} · {b.configuration.switch}
              </span>
              <Palette c={b.configuration} />
            </div>
          </article>
        ))}
      </section>
      {!visible.length && (
        <p>{pending ? "Loading builds…" : "No builds match these filters."}</p>
      )}
      {selected && (
        <Modal title={selected.name} close={() => set("")} wide>
          <div
            className="buildView"
            style={{ background: selected.configuration.bg }}
          >
            <Board c={selected.configuration} />
          </div>
          <div className="between flex-wrap gap-3">
            <div>
              <h4>
                {selected.user.official ? "CLACK Official" : selected.user.name}
              </h4>
              <small>
                {selected.configuration.switch} /{" "}
                {finishInfo[selected.configuration.finish][0]}
              </small>
            </div>
            {likeButton(selected)}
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
        </Modal>
      )}
    </main>
  );
}
