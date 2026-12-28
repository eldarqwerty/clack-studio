import { ReactNode } from "react";
import { ArrowUpRight, BadgeCheck } from "lucide-react";
import { Build } from "@/lib/board";
import { Palette } from "@/components/Common";
import { Preview } from "@/components/Board";
export function Author({ user }: { user: Build["user"] }) {
  return user.official ? (
    <span className="author">
      CLACK Official <BadgeCheck size={15} aria-hidden />
    </span>
  ) : (
    <span className="author">{user.name}</span>
  );
}
// The Gallery card. The publish dialog shows the same one before sending.
export function Card({
  b,
  open,
  children,
}: {
  b: Pick<Build, "name" | "configuration" | "user">;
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
          <Author user={b.user} /> <em> / </em> {c.size ?? "60%"} · {c.switch}
        </span>
        <Palette c={c} />
      </div>
    </article>
  );
}
