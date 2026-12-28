import { cloud } from "./cloud";
import { configSchema } from "./board";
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
        author: b.user.official ? "CLACK Official" : b.user.name,
        config: c.data,
      };
  } catch (error) {
    console.error(error);
  }
}
