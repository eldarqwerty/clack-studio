import { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, BadgeCheck } from "lucide-react";
import { Build } from "@/lib/board";
import { Palette } from "@/components/Common";
import { Preview } from "@/components/Board";
// With an id the name leads to the page with all builds of this author.
export function Author({ user, id }: { user: Build["user"]; id?: string }) {
  const name = user.official ? (
    <span className="author">
      CLACK Official <BadgeCheck size={15} aria-hidden />
    </span>
  ) : (
    <span className="author">{user.name}</span>
  );
  return id ? (
    <Link className="authorLink" href={"/author/" + id} prefetch={false}>
      {name}
    </Link>
  ) : (
    name
  );
}
// The Gallery card. The publish dialog shows the same one before sending.
export function Card({
  b,
  open,
  children,
}: {
  b: Pick<Build, "name" | "configuration" | "user" | "author">;
  open?: () => void;
  children?: ReactNode;
}) {
  const c = b.configuration;
  return (
    <article className="card">
      {open ? (
        <button className="thumb" onClick={open} aria-label={"Open " + b.name}>
          <Preview c={c} />
          <ArrowUpRight />
        </button>
      ) : (
        <div className="thumb">
          <Preview c={c} />
        </div>
      )}
      <div className="between">
        {open ? (
          <button onClick={open}>
            <h4>{b.name}</h4>
          </button>
        ) : (
          <h4>{b.name}</h4>
        )}
        {children}
      </div>
      <div className="between">
        <span>
          <Author user={b.user} id={b.author} /> <em> / </em> {c.size ?? "60%"}{" "}
          · {c.switch}
        </span>
        <Palette c={c} />
      </div>
    </article>
  );
}
