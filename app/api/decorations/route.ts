import { NextResponse } from "next/server";
import { countByType, dbEnabled, insertRow, listRows } from "@/lib/db";
import { isOwnerRequest } from "@/lib/owner";
import { giftPosition, ornamentPosition } from "@/lib/positions";
import { verifyTurnstile } from "@/lib/turnstile";
import type { Wish } from "@/lib/types";
import { getUnlockDate, isUnlocked } from "@/lib/unlock";
import { decorationInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const owner = isOwnerRequest(req);
  const unlocked = isUnlocked() || owner;
  const unlockAt = getUnlockDate();
  const rows = await listRows();
  const decorations: Wish[] = rows.map((r) => ({
    id: r.id,
    senderName: r.hideName && !owner ? "Secret Santa" : r.senderName,
    hidden: r.hideName,
    // Sealed messages NEVER leave the server before unlock (owner excepted).
    message: unlocked ? r.message : null,
    sealed: !unlocked,
    type: r.type,
    primaryColor: r.primaryColor,
    secondaryColor: r.secondaryColor,
    pattern: r.pattern as Wish["pattern"],
    stickerData: r.stickerData,
    posX: r.posX,
    posY: r.posY,
    posZ: r.posZ,
    rotationY: r.rotationY,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  }));
  return NextResponse.json({
    unlocked,
    isOwner: owner,
    unlockAt: unlockAt ? unlockAt.toISOString() : null,
    now: new Date().toISOString(),
    decorations,
  });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Honeypot first: bots get a fake success and never reach validation or the DB.
  if (body && typeof body === "object" && "website" in body) {
    const trap = (body as Record<string, unknown>).website;
    if (typeof trap === "string" && trap.length > 0) {
      return NextResponse.json({ ok: true, id: "0" });
    }
  }

  const parsed = decorationInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid decoration." },
      { status: 400 },
    );
  }
  const data = parsed.data;

  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (secret) {
    const human = await verifyTurnstile(secret, data.turnstileToken, req.headers.get("x-forwarded-for"));
    if (!human) {
      return NextResponse.json({ error: "Bot check failed. Please try again." }, { status: 403 });
    }
  }

  if (!dbEnabled && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const index = await countByType(data.type);
  const pos = data.type === "ORNAMENT" ? ornamentPosition(index) : giftPosition(index);
  const row = await insertRow({
    id: crypto.randomUUID(),
    senderName: data.senderName,
    message: data.message,
    type: data.type,
    primaryColor: data.primaryColor,
    secondaryColor: data.secondaryColor,
    pattern: data.pattern,
    stickerData: data.stickerData ?? null,
    hideName: data.hideName,
    posX: pos.x,
    posY: pos.y,
    posZ: pos.z,
    rotationY: pos.ry,
  });

  return NextResponse.json({ ok: true, id: row.id }, { status: 201 });
}
