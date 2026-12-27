import { db } from "../lib/db";
import { presets } from "../lib/board";
const user = await db.user.upsert({
  where: { id: "clack" },
  update: {},
  create: {
    id: "clack",
    name: "CLACK",
    official: true,
    email: "studio@clack.invalid",
    passwordHash: "disabled",
  },
});
for (const [i, { name, config }] of presets.entries()) {
  const id = "preset-" + (i + 1);
  await db.keyboardBuild.upsert({
    where: { id },
    update: { configuration: config },
    create: {
      id,
      name,
      userId: user.id,
      isPublic: true,
      configuration: config,
      createdAt: new Date(Date.UTC(2026, 0, 12 - i)),
    },
  });
}
await db.$disconnect();
console.log("18 official builds ready");
