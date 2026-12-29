import { cloud } from "./cloud";
import { configSchema, initial } from "./board";
const signature = (user: { name: string; official: boolean }) =>
  user.official ? "CLACK Official" : user.name;
// A build anyone may see. Private and hidden ones never reach a link preview.
export async function published(id: unknown) {
  if (!cloud || typeof id !== "string" || !id || id.length > 64) return;
  try {
    const { db } = await import("./db");
    const b = await db.keyboardBuild.findFirst({
      where: { id, isPublic: true, hiddenAt: null },
      select: {
        id: true,
        name: true,
        updatedAt: true,
        configuration: true,
        user: { select: { name: true, official: true } },
      },
    });
    const c = configSchema.safeParse(b?.configuration);
    if (b && c.success)
      return {
        id: b.id,
        name: b.name,
        version: b.updatedAt.getTime(),
        author: signature(b.user),
        config: c.data,
      };
  } catch (error) {
    console.error(error);
  }
}
// An author with at least one build anyone may see, and the newest of them.
export async function publishedBy(id: unknown) {
  if (!cloud || typeof id !== "string" || !id || id.length > 64) return;
  try {
    const { db } = await import("./db");
    const where = { userId: id, isPublic: true, hiddenAt: null };
    const [count, newest] = await Promise.all([
      db.keyboardBuild.count({ where }),
      db.keyboardBuild.findFirst({
        where,
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        select: {
          updatedAt: true,
          configuration: true,
          user: { select: { name: true, official: true } },
        },
      }),
    ]);
    if (!newest) return;
    const c = configSchema.safeParse(newest.configuration);
    return {
      id,
      name: signature(newest.user),
      count,
      latest: {
        version: newest.updatedAt.getTime(),
        config: c.success ? c.data : initial,
      },
    };
  } catch (error) {
    console.error(error);
  }
}
