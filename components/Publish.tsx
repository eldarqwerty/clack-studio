"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Globe } from "lucide-react";
import { Config, User } from "@/lib/board";
import { saveBuild } from "@/lib/library";
import { api, useStore } from "@/lib/store";
import { AuthForm } from "@/components/Auth";
import { Card } from "@/components/Card";
import { Modal } from "@/components/Modal";

export function PublishDialog({
  name,
  c,
  id,
  live: initiallyLive = false,
  close,
  done,
}: {
  name: string;
  c: Config;
  id: string;
  live?: boolean;
  close: () => void;
  done: (b: { id: string; name: string }) => void;
}) {
  const { user } = useStore();
  // Publishing makes the build live, but this dialog keeps its first wording.
  const [live] = useState(initiallyLive);
  const [title, rename] = useState(name),
    [typed, sign] = useState<string>(),
    [register, create] = useState(true),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [sent, send] = useState("");
  const author = typed ?? user?.name ?? "";
  if (!user)
    return (
      <Modal title="Publish to Gallery" close={close}>
        <p>
          {register
            ? "Create an account to publish. Your design stays open here."
            : "Sign in to publish. Your design stays open here."}
        </p>
        <AuthForm register={register} toggle={create} />
      </Modal>
    );
  const card = (
    <Card
      b={{
        name: title.trim() || "Untitled",
        configuration: c,
        user: { name: author.trim() || "Author", official: false },
      }}
    />
  );
  if (sent)
    return (
      <Modal title={live ? "Gallery updated" : "Published"} close={close}>
        {card}
        <p>
          {live
            ? "Everyone sees the new version now."
            : "Your build is in the Gallery. Unpublish it any time in your profile."}
        </p>
        <Link className="btn orange" href={"/gallery?build=" + sent}>
          Open in Gallery <ArrowUpRight size={17} />
        </Link>
      </Modal>
    );
  return (
    <Modal
      title={live ? "Update in Gallery" : "Publish to Gallery"}
      close={close}
    >
      {card}
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          warn("");
          try {
            if (author.trim() !== user.name)
              useStore.setState(
                await api<{ user: User }>("me", "PATCH", {
                  name: author.trim(),
                }),
              );
            const b = await saveBuild(title.trim(), c, id, true);
            done(b);
            send(b.id);
          } catch (err) {
            warn((err as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Build name
          <input
            className="field"
            required
            pattern=".*\S.*"
            maxLength={48}
            value={title}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <label>
          Author name
          <input
            className="field"
            required
            pattern=".*\S.*"
            maxLength={48}
            value={author}
            onChange={(e) => sign(e.target.value)}
          />
          <small>Shown on all your builds. A nickname is fine.</small>
        </label>
        <p>
          Anyone can view, like and copy this build
          {Object.keys(c.art).length ? ", including the uploaded images" : ""}.
        </p>
        {error && <span role="alert">{error}</span>}
        <button className="btn orange" disabled={busy}>
          <Globe size={17} /> {live ? "Update" : "Publish"}
        </button>
      </form>
    </Modal>
  );
}
