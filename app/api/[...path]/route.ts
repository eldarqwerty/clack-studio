import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hash, verify, session, signIn, logout } from "@/lib/auth";
import { configSchema } from "@/lib/board";

const name = z.string().trim().min(1).max(48);
const login = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(8).max(128),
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
const json = NextResponse.json;
const error = (message: string, status = 400) =>
  json({ error: message }, { status });
const missing = () => error("Build unavailable", 404);
const attempts = new Map<string, { count: number; end: number }>();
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
      const now = Date.now();
      for (const [key, record] of attempts)
        if (record.end < now) attempts.delete(key);
      const rec = attempts.get(email) || { count: 0, end: now + 60000 };
      attempts.set(email, rec);
      if (++rec.count > 10)
        return error("Please wait a minute before trying again", 429);
      let user = await db.user.findUnique({ where: { email } });
      if (area === "register") {
        if (user) return error("This email is already registered", 409);
        user = await db.user.create({
          data: {
            name: name.parse(body.name),
            email,
            passwordHash: await hash(password),
          },
        });
      } else if (
        !(await verify(password, user?.passwordHash || "absent")) ||
        !user
      )
        return error("Incorrect email or password", 401);
      await signIn(
        user.id,
        trusted.startsWith("https://") || req.nextUrl.protocol === "https:",
      );
      return json({ id: user.id, email: user.email, name: user.name });
    }
    if (post && area === "logout") {
      await logout();
      return json({ ok: true });
    }
    const user = await session();
    if (get && area === "me") return json({ user });
    const include = {
      user: { select: { name: true, official: true } },
      _count: { select: { likes: true } },
      likes: { where: { userId: user?.id || "" }, select: { userId: true } },
    };
    const serialize = <
      T extends {
        configuration: unknown;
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
      _count: undefined,
      userId: undefined,
    });
    if (get && area === "gallery" && !id) {
      const data = await db.keyboardBuild.findMany({
        where: { isPublic: true },
        include,
        orderBy: { createdAt: "desc" },
      });
      return json(data.map(serialize));
    }
    if (area === "builds" && id && get && !action) {
      const b = await db.keyboardBuild.findFirst({
        where: { id, OR: [{ isPublic: true }, { userId: user?.id || "" }] },
        include,
      });
      return b ? json(serialize(b)) : missing();
    }
    if (!user) return error("Please sign in first", 401);
    const userId = user.id;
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
        if (get)
          return json(
            (
              await db.keyboardBuild.findMany({
                where: { userId },
                include,
                orderBy: { updatedAt: "desc" },
              })
            ).map(serialize),
          );
        if (post)
          return json(
            serialize(
              await db.keyboardBuild.create({
                data: { ...build.parse(body), userId },
                include,
              }),
            ),
          );
      }
      if (id && action && post) {
        const b = await db.keyboardBuild.findFirst({
          where: { id, OR: [{ isPublic: true }, { userId }] },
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
          const changed = await db.keyboardBuild.updateMany({
            where: { id, userId },
            data: build.partial().parse(body),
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
      return error("Please check your details and try again");
    console.error(e instanceof Error ? e.name : "Request failed");
    return error("Could not complete your request", 500);
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
