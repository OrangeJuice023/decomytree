import { neon } from "@neondatabase/serverless";
import { asc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { decorations, type DecorationRow, type NewDecorationRow } from "./schema";

const url = process.env.DATABASE_URL?.trim() ?? "";

/** True when Neon Postgres is configured. Without it (local dev), a temporary in-memory store is used. */
export const dbEnabled = url.length > 0;

const client = dbEnabled ? neon(url) : null;
const db = client ? drizzle(client) : null;

let ensured = false;

/** Idempotent one-click schema setup so a fresh Neon DB works with zero manual migrations. */
async function ensureSchema(): Promise<void> {
  if (!db || ensured) return;
  ensured = true;
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE decoration_type AS ENUM ('ORNAMENT', 'GIFT');
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS decorations (
      id TEXT PRIMARY KEY,
      sender_name TEXT NOT NULL,
      message TEXT NOT NULL,
      type decoration_type NOT NULL,
      primary_color TEXT NOT NULL,
      secondary_color TEXT NOT NULL,
      pattern TEXT NOT NULL,
      sticker_data TEXT,
      hide_name BOOLEAN NOT NULL DEFAULT FALSE,
      pos_x REAL NOT NULL,
      pos_y REAL NOT NULL,
      pos_z REAL NOT NULL,
      rotation_y REAL NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS decorations_type_created_idx ON decorations (type, created_at);
  `);
}

/**
 * Local-dev fallback only: rows live in this server process and reset on restart.
 * Kept on globalThis so Next.js dev-server module reloads don't wipe the tree.
 */
const globalForStore = globalThis as unknown as { __gerviMemStore?: DecorationRow[] };
const memory: DecorationRow[] = (globalForStore.__gerviMemStore ??= []);

export async function listRows(): Promise<DecorationRow[]> {
  if (!db) return [...memory].sort((a, b) => +a.createdAt - +b.createdAt);
  await ensureSchema();
  return db.select().from(decorations).orderBy(asc(decorations.createdAt));
}

export async function insertRow(row: NewDecorationRow): Promise<DecorationRow> {
  if (!db) {
    const full: DecorationRow = {
      id: row.id ?? crypto.randomUUID(),
      senderName: row.senderName,
      message: row.message,
      type: row.type,
      primaryColor: row.primaryColor,
      secondaryColor: row.secondaryColor,
      pattern: row.pattern,
      stickerData: row.stickerData ?? null,
      hideName: row.hideName ?? false,
      posX: row.posX,
      posY: row.posY,
      posZ: row.posZ,
      rotationY: row.rotationY ?? 0,
      createdAt: new Date(),
    };
    memory.push(full);
    return full;
  }
  await ensureSchema();
  const [out] = await db.insert(decorations).values(row).returning();
  return out;
}

export async function deleteRow(id: string): Promise<boolean> {
  if (!db) {
    const i = memory.findIndex((r) => r.id === id);
    if (i < 0) return false;
    memory.splice(i, 1);
    return true;
  }
  await ensureSchema();
  const out = await db.delete(decorations).where(eq(decorations.id, id)).returning({ id: decorations.id });
  return out.length > 0;
}

export async function countByType(type: "ORNAMENT" | "GIFT"): Promise<number> {
  if (!db) return memory.filter((r) => r.type === type).length;
  await ensureSchema();
  const rows = await db.select({ id: decorations.id }).from(decorations).where(eq(decorations.type, type));
  return rows.length;
}
