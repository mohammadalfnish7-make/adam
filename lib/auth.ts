import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";

const COOKIE = "session";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export type User = { id: number; username: string; isAdmin: boolean };

// The database keeps only a hash of the session token, so a copy of the file cannot be used to sign in.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** The signed-in user for this request, or null. */
export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT u.id, u.username, u.is_admin FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > unixepoch('now') * 1000`,
    )
    .get(hashToken(token)) as { id: number; username: string; is_admin: number } | undefined;
  return row ? { id: row.id, username: row.username, isAdmin: row.is_admin === 1 } : null;
}

export async function startSession(userId: number) {
  const token = randomBytes(32).toString("hex");
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
    hashToken(token),
    userId,
    Date.now() + THIRTY_DAYS * 1000,
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Plain http is allowed only when explicitly asked for (local testing without https).
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_COOKIES !== "1",
    path: "/",
    maxAge: THIRTY_DAYS,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  store.delete(COOKIE);
}
