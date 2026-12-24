import { NextResponse } from "next/server";
import { OWNER_COOKIE, ownerToken, verifyOwnerPin } from "@/lib/owner";
import { ownerUnlockInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Exchange the owner PIN for an HTTP-only cookie. The PIN itself never leaves this check. */
export async function POST(req: Request) {
  const body: unknown = await req.json().catch(() => null);
  const parsed = ownerUnlockInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "PIN is required." }, { status: 400 });
  }
  if (!verifyOwnerPin(parsed.data.pin)) {
    return NextResponse.json({ error: "Wrong PIN." }, { status: 401 });
  }
  const pin = process.env.OWNER_ADMIN_PIN ?? "";
  const res = NextResponse.json({ ok: true });
  res.cookies.set(OWNER_COOKIE, ownerToken(pin), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

/** Log out of owner mode. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(OWNER_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
