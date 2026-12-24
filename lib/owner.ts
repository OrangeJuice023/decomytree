import { createHmac, timingSafeEqual } from "node:crypto";

export const OWNER_COOKIE = "gervi_owner";

/** Stateless serverless-safe owner token: an HMAC keyed by the PIN itself, so only the PIN holder can mint it. */
export function ownerToken(pin: string): string {
  return createHmac("sha256", pin).update("gervi-owner-v1").digest("hex");
}

export function verifyOwnerPin(pin: string): boolean {
  const real = process.env.OWNER_ADMIN_PIN ?? "";
  if (!real || !pin) return false;
  const a = Buffer.from(pin);
  const b = Buffer.from(real);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isOwnerRequest(req: Request): boolean {
  const pin = process.env.OWNER_ADMIN_PIN ?? "";
  if (!pin) return false;
  const cookie = req.headers.get("cookie") ?? "";
  const m = cookie.match(/(?:^|;\s*)gervi_owner=([^;]+)/);
  if (!m) return false;
  try {
    const given = Buffer.from(decodeURIComponent(m[1]), "hex");
    const expected = Buffer.from(ownerToken(pin), "hex");
    return given.length === expected.length && timingSafeEqual(given, expected);
  } catch {
    return false;
  }
}
