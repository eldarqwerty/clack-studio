import { db } from "../lib/db";
import { presets } from "../lib/board";
import { official } from "../lib/official";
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
const builds = [
  ...official.map((b, i) => ({
    ...b,
    id: "official-" + (i + 1),
    date: new Date(Date.UTC(2026, 1, 24 - i)),
  })),
  ...presets.map((b, i) => ({
    ...b,
    id: "preset-" + (i + 1),
    date: new Date(Date.UTC(2026, 0, 12 - i)),
  })),
];
for (const { id, name, config, date } of builds)
  await db.keyboardBuild.upsert({
    where: { id },
    update: { configuration: config },
    create: {
      id,
      name,
      userId: user.id,
      isPublic: true,
      configuration: config,
      createdAt: date,
      publishedAt: date,
    },
  });
// SQLite has no migrations here, so older local databases are completed now.
await db.$executeRawUnsafe(
  'UPDATE "KeyboardBuild" SET "publishedAt" = "createdAt" WHERE "isPublic" AND "publishedAt" IS NULL',
);
await db.$disconnect();
console.log(builds.length + " official builds ready");
