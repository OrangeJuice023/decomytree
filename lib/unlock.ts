/** Countdown unlock: sealed wishes open at NEXT_PUBLIC_UNLOCK_DATE (blank = already open). */
export function getUnlockDate(): Date | null {
  const raw = process.env.NEXT_PUBLIC_UNLOCK_DATE?.trim();
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function isUnlocked(now: Date = new Date()): boolean {
  const d = getUnlockDate();
  return d === null || now >= d;
}
