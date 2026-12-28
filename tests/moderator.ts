// Creates the moderator account for the browser tests. The site itself never
// lets anyone register an address from ADMIN_EMAILS.
import { db } from "../lib/db";
import { hash } from "../lib/auth";
const email = "moderator@example.org";
await db.user.upsert({
  where: { email },
  update: {},
  create: {
    name: "Moderator",
    email,
    passwordHash: await hash("moderator-test-only"),
  },
});
await db.$disconnect();
