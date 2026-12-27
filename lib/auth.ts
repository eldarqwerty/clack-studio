import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
export async function hash(password: string) {
  const salt = randomBytes(24).toString("hex");
  return salt + ":" + (await derive(password, salt)).toString("hex");
}
export async function verify(password: string, saved: string) {
  const [salt, key] = saved.split(":");
  const input = await derive(password, salt);
  return !!key && timingSafeEqual(input, Buffer.from(key, "hex"));
}
const digest = (v: string) => createHash("sha256").update(v).digest("hex");
const cookie = "clack_session";
export async function session() {
  const token = (await cookies()).get(cookie)?.value;
  if (!token) return null;
  const found = await db.session.findUnique({
    where: { id: digest(token) },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return found && found.expires > new Date() ? found.user : null;
}
export async function logout() {
  const jar = await cookies(),
    token = jar.get(cookie)?.value;
  if (token) await db.session.deleteMany({ where: { id: digest(token) } });
  jar.delete(cookie);
}
export async function signIn(userId: string, secure: boolean) {
  await logout();
  const token = randomBytes(32).toString("hex"),
    expires = new Date(Date.now() + 30 * 86400000);
  await db.session.create({ data: { id: digest(token), userId, expires } });
  (await cookies()).set(cookie, token, {
    expires,
    secure,
    httpOnly: true,
    path: "/",
    sameSite: "lax",
  });
}
