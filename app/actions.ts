"use server";

import { revalidatePath } from "next/cache";
import { currentUser, endSession, startSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { countPrint, createLabel, getLabel, updateLabel } from "@/lib/label-store";
import { SHIPMENT_KEYS, validate, type Shipment } from "@/lib/labels";
import { hashPassword, verifyPassword } from "@/lib/password";

export type FormState = { error?: string; ok?: string };

// Wrong-password attempts per username, kept in memory: 5 tries, then a 5-minute wait.
const fails = new Map<string, { count: number; until: number }>();
const MAX_TRIES = 5;
const LOCK_MS = 5 * 60 * 1000;

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Enter your username and password." };

  const key = username.toLowerCase();
  const f = fails.get(key);
  if (f && f.count >= MAX_TRIES && f.until > Date.now()) {
    return { error: "Too many wrong tries. Wait 5 minutes and try again." };
  }

  const user = getDb().prepare("SELECT id, password_hash FROM users WHERE username = ?").get(username) as
    | { id: number; password_hash: string }
    | undefined;
  if (!user || !verifyPassword(password, user.password_hash)) {
    const count = f && f.until > Date.now() ? f.count + 1 : 1;
    fails.set(key, { count, until: Date.now() + LOCK_MS });
    return { error: "Wrong username or password." };
  }

  fails.delete(key);
  await startSession(user.id);
  return {};
}

export async function logout() {
  await endSession();
}

/** Takes only the known fields from whatever the browser sent. */
function clean(input: Shipment): Shipment {
  return Object.fromEntries(SHIPMENT_KEYS.map((k) => [k, String(input?.[k] ?? "")])) as Shipment;
}

/** Creates the record (no code yet) or updates it (code given). Returns the record code. */
export async function saveLabel(
  code: string | null,
  input: Shipment,
): Promise<{ code: string } | { error: string }> {
  const user = await currentUser();
  if (!user) return { error: "Your sign-in has ended. Reload the page and sign in again." };

  const s = clean(input);
  const problem = validate(s);
  if (problem) return { error: problem };

  if (!code) return { code: createLabel(s, user.username) };
  if (!updateLabel(code, s, user.username)) return { error: "This record no longer exists." };
  return { code };
}

/** Counts one print of a stored label. */
export async function recordPrint(code: string): Promise<{ printCount: number } | { error: string }> {
  const user = await currentUser();
  if (!user) return { error: "Your sign-in has ended. Reload the page and sign in again." };
  const printCount = countPrint(code);
  return printCount === null ? { error: "This record no longer exists." } : { printCount };
}

/** Loads a stored label for editing. */
export async function loadLabel(code: string) {
  const user = await currentUser();
  return user ? getLabel(code) : null;
}

export async function addUser(_: FormState, form: FormData): Promise<FormState> {
  const me = await currentUser();
  if (!me?.isAdmin) return { error: "Only an admin can add users." };

  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const isAdmin = form.get("admin") === "on" ? 1 : 0;
  if (!/^[\w.-]{2,40}$/.test(username)) return { error: "Username: 2 to 40 letters, digits, dot, dash or underscore." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  const done = getDb()
    .prepare("INSERT OR IGNORE INTO users (username, password_hash, is_admin) VALUES (?, ?, ?)")
    .run(username, hashPassword(password), isAdmin);
  if (done.changes === 0) return { error: `"${username}" already exists.` };

  revalidatePath("/users");
  return { ok: `${username} can now sign in.` };
}

export async function removeUser(form: FormData) {
  const me = await currentUser();
  const id = Number(form.get("id"));
  // An admin cannot remove their own account, so there is always one left.
  if (!me?.isAdmin || !Number.isInteger(id) || id === me.id) return;
  getDb().prepare("DELETE FROM users WHERE id = ?").run(id);
  revalidatePath("/users");
}
