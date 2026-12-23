import "server-only";
import { randomInt } from "node:crypto";
import { getDb } from "./db";
import { SHIPMENT_KEYS, type SavedLabel, type Shipment } from "./labels";

// No 0/O or 1/I, so a code read aloud or typed by hand is not confused.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** Random 10-character record code. It says nothing about the delivery and cannot be guessed. */
function newCode() {
  return Array.from({ length: 10 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

type Row = Shipment & {
  code: string;
  print_count: number;
  created_by: string;
  created_at: string;
  updated_by: string | null;
  updated_at: string | null;
  last_printed_at: string | null;
};

export function getLabel(code: string): SavedLabel | null {
  const r = getDb().prepare("SELECT * FROM labels WHERE code = ?").get(code.toUpperCase()) as Row | undefined;
  if (!r) return null;
  const s = Object.fromEntries(SHIPMENT_KEYS.map((k) => [k, r[k]])) as Shipment;
  return {
    ...s,
    code: r.code,
    printCount: r.print_count,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedBy: r.updated_by,
    updatedAt: r.updated_at,
    lastPrintedAt: r.last_printed_at,
  };
}

export function createLabel(s: Shipment, username: string) {
  const insert = getDb().prepare(
    `INSERT OR IGNORE INTO labels (code, ${SHIPMENT_KEYS.join(", ")}, created_by)
     VALUES (?, ${SHIPMENT_KEYS.map(() => "?").join(", ")}, ?)`,
  );
  // A clash with an existing code is next to impossible; try again if it ever happens.
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    const done = insert.run(code, ...SHIPMENT_KEYS.map((k) => s[k].trim()), username);
    if (done.changes === 1) return code;
  }
  throw new Error("Could not create a record code");
}

export function updateLabel(code: string, s: Shipment, username: string) {
  const done = getDb()
    .prepare(
      `UPDATE labels SET ${SHIPMENT_KEYS.map((k) => `${k} = ?`).join(", ")},
       updated_by = ?, updated_at = datetime('now') WHERE code = ?`,
    )
    .run(...SHIPMENT_KEYS.map((k) => s[k].trim()), username, code);
  return done.changes === 1;
}

/** Adds one to the print count and returns the new count (null if the record is gone). */
export function countPrint(code: string) {
  const row = getDb()
    .prepare(
      `UPDATE labels SET print_count = print_count + 1, last_printed_at = datetime('now')
       WHERE code = ? RETURNING print_count`,
    )
    .get(code) as { print_count: number } | undefined;
  return row ? row.print_count : null;
}
