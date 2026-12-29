import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hash, verify, session, signIn, logout } from "@/lib/auth";
import { configSchema, switches } from "@/lib/board";
import {
  dailyLimit,
  pageSize,
  publicLimit,
  reasons,
  sorts,
  views,
} from "@/lib/gallery";

const name = z.string().trim().min(1).max(48);
// Only the official account may sign as CLACK.
const taken = "Please choose another name";
const author = name.refine((v) => !/^clack\b/i.test(v), {
  message: taken,
});
const secret = z.string().min(8).max(128);
const login = z.object({
  email: z.email().max(254).toLowerCase(),
  password: secret,
});
const build = z
  .object({
    name,
    configuration: configSchema,
    isPublic: z.boolean().optional(),
  })
  .strict();
const result = z
  .object({
    wpm: z.int().min(0).max(3000),
    rawWpm: z.int().min(0).max(3000),
    accuracy: z.number().min(0).max(100),
    duration: z.number().positive().max(86400),
    mode: z.string().regex(/^(15s|30s|60s|25 words|50 words) · (EN|RU)$/),
  })
  .strict()
  .refine((v) => v.rawWpm >= v.wpm);
const listing = z.object({
  q: z.string().trim().max(60).default(""),
  switch: z.enum(switches).optional(),
  sort: z.enum(sorts).default("Newest"),
  view: z.enum(views).default("published"),
  skip: z.coerce.number().int().min(0).max(20000).default(0),
  author: z.string().max(64).optional(),
});
const postgres = !!process.env.DATABASE_URL?.startsWith("postgres");
// Administrators are listed in ADMIN_EMAILS, separated by commas.
const isAdmin = (email = "") =>
  (process.env.ADMIN_EMAILS || "")
    .toLowerCase()
    .split(",")
    .some((v) => !!v.trim() && v.trim() === email);
// Vercel rejects responses above 4.5 MB. Uploaded images can make a page of
// builds larger, so a page ends early instead.
const pageBytes = 3000000;
function paginate<R, T>(rows: R[], skip: number, map: (row: R) => T | null) {
  const items: T[] = [];
  let used = 0,
    bytes = 0;
  for (const row of rows.slice(0, pageSize)) {
    const item = map(row);
    bytes += JSON.stringify(item).length;
    if (used && bytes > pageBytes) break;
    used++;
    if (item) items.push(item);
  }
  return { items, next: used < rows.length ? skip + used : null };
}
const json = NextResponse.json;
const error = (message: string, status = 400) =>
  json({ error: message }, { status });
const missing = () => error("Build unavailable", 404);
const attempts = new Map<string, { count: number; end: number }>();
function tooMany(id: string) {
  const now = Date.now();
  for (const [key, record] of attempts)
    if (record.end < now) attempts.delete(key);
  const rec = attempts.get(id) || { count: 0, end: now + 60000 };
  attempts.set(id, rec);
  return ++rec.count > 10;
}
const slowDown = () => error("Please wait a minute before trying again", 429);
async function handle(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  if (process.env.VERCEL && !process.env.DATABASE_URL)
    return error("Browser storage mode", 404);
  const { path } = await params;
  const [area, id, action] = path;
  const method = req.method,
    post = method === "POST",
    get = method === "GET";
  try {
    const origin = req.headers.get("origin");
    const trusted =
      process.env.APP_ORIGIN ||
      (process.env.VERCEL ? "https://" + req.headers.get("host") : "");
    const secure =
      trusted.startsWith("https://") || req.nextUrl.protocol === "https:";
    if (
      !get &&
      (trusted
        ? origin !== trusted
        : origin &&
          origin !== "http://" + req.headers.get("host") &&
          origin !== "https://" + req.headers.get("host"))
    )
      return error("Invalid origin", 403);
    if (
      !get &&
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      return error("JSON required", 415);
    if (Number(req.headers.get("content-length")) > 1500000)
      return error("Too large", 413);
    const raw = get ? "" : await req.text();
    if (raw.length > 1500000) return error("Too large", 413);
    const body = raw ? JSON.parse(raw) : {};
    if (path.length > 3) return missing();
    if (post && !id && (area === "login" || area === "register")) {
      const { email, password } = login.parse(body);
      if (tooMany(email)) return slowDown();
      let user = await db.user.findUnique({ where: { email } });
      if (area === "register") {
        // Otherwise a stranger could claim an administrator address first.
        if (!user && isAdmin(email))
          return error("This email is reserved by the site settings", 403);
        if (user) return error("This email is already registered", 409);
        user = await db.user.create({
          data: {
            name: author.parse(body.name),
            email,
            passwordHash: await hash(password),
          },
        });
      } else if (
        !(await verify(password, user?.passwordHash || "absent")) ||
        !user
      )
        return error("Incorrect email or password", 401);
      await signIn(user.id, secure);
      return json({
        id: user.id,
        email: user.email,
        name: user.name,
        admin: isAdmin(user.email),
      });
    }
    if (post && area === "logout") {
      await logout();
      return json({ ok: true });
    }
    const found = await session();
    const user = found && { ...found, admin: isAdmin(found.email) };
    if (get && area === "me") return json({ user });
    const include = {
      user: { select: { name: true, official: true } },
      _count: { select: { likes: true } },
      likes: { where: { userId: user?.id || "" }, select: { userId: true } },
    };
    const serialize = <
      T extends {
        configuration: unknown;
        userId: string;
        hiddenAt: Date | null;
        likes: unknown[];
        _count: { likes: number };
      },
    >(
      b: T,
    ) => ({
      ...b,
      configuration: configSchema.parse(b.configuration),
      liked: !!b.likes.length,
      likes: b._count.likes,
      hidden: !!b.hiddenAt,
      mine: b.userId === user?.id,
      author: b.userId,
      hiddenAt: undefined,
      _count: undefined,
      userId: undefined,
    });
    // One unreadable build must not take the whole list down.
    const readable = <T extends Parameters<typeof serialize>[0]>(b: T) =>
      configSchema.safeParse(b.configuration).success ? serialize<T>(b) : null;
    if (get && area === "gallery" && !id) {
      const query = listing.parse(
        Object.fromEntries(
          [...req.nextUrl.searchParams].filter(([, value]) => value),
        ),
      );
      if (query.view !== "published" && !user?.admin)
        return error("Administrators only", 403);
      const text = {
        contains: query.q,
        ...(postgres && { mode: "insensitive" as never }),
      };
      const rows = await db.keyboardBuild.findMany({
        where: {
          isPublic: true,
          userId: query.author,
          hiddenAt: query.view === "hidden" ? { not: null } : null,
          ...(query.view === "reported" && {
            reports: { some: { resolved: false } },
          }),
          ...(query.q && { OR: [{ name: text }, { user: { name: text } }] }),
          // The two databases spell a JSON path differently.
          ...(query.switch && {
            configuration: {
              path: (postgres ? ["switch"] : "$.switch") as never,
              equals: query.switch,
            },
          }),
        },
        include,
        orderBy: [
          ...(query.sort === "Popular"
            ? [{ likes: { _count: "desc" as const } }]
            : []),
          { publishedAt: "desc" },
          { id: "desc" },
        ],
        skip: query.skip,
        take: pageSize + 1,
      });
      const reports = user?.admin
        ? await db.report.findMany({
            where: { buildId: { in: rows.map((b) => b.id) }, resolved: false },
            select: { buildId: true, reason: true },
          })
        : [];
      return json(
        paginate(rows, query.skip, (b) => {
          const item = readable(b);
          if (!item) return null;
          return {
            ...(item as object),
            reports: reports
              .filter((entry) => entry.buildId === b.id)
              .map((entry) => entry.reason),
          };
        }),
      );
    }
    if (area === "builds" && id && get && !action) {
      const b = await db.keyboardBuild.findFirst({
        where: {
          id,
          OR: [
            { isPublic: true, ...(!user?.admin && { hiddenAt: null }) },
            { userId: user?.id || "" },
          ],
        },
        include,
      });
      return b ? json(serialize(b)) : missing();
    }
    if (!user) return error("Please sign in first", 401);
    const userId = user.id;
    if (area === "me" && !id && method === "PATCH") {
      const { name } = z.object({ name: author }).strict().parse(body);
      await db.user.update({ where: { id: userId }, data: { name } });
      return json({ user: { ...user, name } });
    }
    if (area === "me" && id === "password" && !action && post) {
      const { current, password } = z
        .object({ current: z.string().max(128), password: secret })
        .strict()
        .parse(body);
      if (tooMany("password " + userId)) return slowDown();
      const { passwordHash } = await db.user.findUniqueOrThrow({
        where: { id: userId },
        select: { passwordHash: true },
      });
      // Not 401: the session itself is fine.
      if (!(await verify(current, passwordHash)))
        return error("The current password is incorrect", 403);
      if (current === password)
        return error("The new password must be different");
      // A stolen session must not outlive the old password.
      await db.$transaction([
        db.user.update({
          where: { id: userId },
          data: { passwordHash: await hash(password) },
        }),
        db.session.deleteMany({ where: { userId } }),
      ]);
      await signIn(userId, secure);
      return json({ ok: true });
    }
    // The first publication sets the place in the Gallery, so publishing the
    // same build again does not move it to the top.
    async function publication(now?: {
      isPublic: boolean;
      publishedAt: Date | null;
    }) {
      if (now?.isPublic) return {};
      const day = new Date(Date.now() - 86400000);
      if (
        !now?.publishedAt &&
        (await db.keyboardBuild.count({
          where: { userId, publishedAt: { gt: day } },
        })) >= dailyLimit
      )
        return `You can publish ${dailyLimit} new builds a day. Try again tomorrow`;
      if (
        (await db.keyboardBuild.count({ where: { userId, isPublic: true } })) >=
        publicLimit
      )
        return `You have ${publicLimit} published builds. Unpublish one first`;
      return { publishedAt: now?.publishedAt || new Date() };
    }
    if (area === "results" && !id) {
      if (get)
        return json(
          await db.typingResult.findMany({
            where: { userId },
            orderBy: { createdAt: "desc" },
          }),
        );
      if (post)
        return json(
          await db.typingResult.create({
            data: { ...result.parse(body), userId },
          }),
        );
    }
    if (area === "builds") {
      if (!id) {
        if (get) {
          const { skip } = listing.parse(
            Object.fromEntries(req.nextUrl.searchParams),
          );
          const rows = await db.keyboardBuild.findMany({
            where: { userId },
            include,
            orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            skip,
            take: pageSize + 1,
          });
          return json({
            ...paginate(rows, skip, readable),
            total: await db.keyboardBuild.count({ where: { userId } }),
            published: await db.keyboardBuild.count({
              where: { userId, isPublic: true, hiddenAt: null },
            }),
          });
        }
        if (post) {
          const data = build.parse(body);
          const published = data.isPublic ? await publication() : {};
          if (typeof published === "string") return error(published, 429);
          return json(
            serialize(
              await db.keyboardBuild.create({
                data: { ...data, ...published, userId },
                include,
              }),
            ),
          );
        }
      }
      if (id && action && post) {
        const b = await db.keyboardBuild.findFirst({
          where: {
            id,
            OR: [
              { isPublic: true, ...(!user.admin && { hiddenAt: null }) },
              { userId },
            ],
          },
        });
        if (!b) return missing();
        if (action === "copy")
          return json(
            serialize(
              await db.keyboardBuild.create({
                data: {
                  name: b.name.slice(0, 41) + " copy",
                  configuration: configSchema.parse(b.configuration),
                  userId,
                },
                include,
              }),
            ),
          );
        if (action === "report" && b.isPublic && b.userId !== userId) {
          const { reason } = z
            .object({ reason: z.enum(reasons) })
            .strict()
            .parse(body);
          await db.report.upsert({
            where: { userId_buildId: { userId, buildId: id } },
            create: { userId, buildId: id, reason },
            update: { reason, resolved: false },
          });
          return json({ ok: true });
        }
        if (action === "review") {
          if (!user.admin) return error("Administrators only", 403);
          const { hidden } = z
            .object({ hidden: z.boolean() })
            .strict()
            .parse(body);
          await db.$transaction([
            db.keyboardBuild.update({
              where: { id },
              data: { hiddenAt: hidden ? new Date() : null },
            }),
            db.report.updateMany({
              where: { buildId: id },
              data: { resolved: true },
            }),
          ]);
          return json({ hidden });
        }
        if (action === "like" && b.isPublic) {
          const liked = z.boolean().parse(body.liked);
          if (liked)
            await db.like.upsert({
              where: { userId_buildId: { userId, buildId: id } },
              create: { userId, buildId: id },
              update: {},
            });
          else await db.like.deleteMany({ where: { userId, buildId: id } });
          return json({
            likes: await db.like.count({ where: { buildId: id } }),
            liked,
          });
        }
      }
      if (id && !action) {
        if (method === "DELETE") {
          const d = await db.keyboardBuild.deleteMany({
            where: { id, userId },
          });
          return d.count ? json({ ok: true }) : missing();
        }
        if (method === "PATCH") {
          const data = build.partial().parse(body);
          const now = await db.keyboardBuild.findFirst({
            where: { id, userId },
            select: { isPublic: true, publishedAt: true },
          });
          if (!now) return missing();
          const published = data.isPublic ? await publication(now) : {};
          if (typeof published === "string") return error(published, 429);
          const changed = await db.keyboardBuild.updateMany({
            where: { id, userId },
            data: { ...data, ...published },
          });
          if (!changed.count) return missing();
          return json(
            serialize(
              await db.keyboardBuild.findUniqueOrThrow({
                where: { id, userId },
                include,
              }),
            ),
          );
        }
      }
    }
    return missing();
  } catch (e) {
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return error(
        e instanceof z.ZodError && e.issues.some((v) => v.message === taken)
          ? taken
          : "Please check your details and try again",
      );
    console.error(e instanceof Error ? e.name : "Request failed");
    return error("Could not complete your request", 500);
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
