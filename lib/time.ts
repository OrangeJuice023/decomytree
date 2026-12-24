/** Chunky countdown text, e.g. 04D 11H 22M 33S. */
export function formatCountdown(targetIso: string, nowMs: number): string {
  const ms = Math.max(0, new Date(targetIso).getTime() - nowMs);
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d)}D ${p(h)}H ${p(m)}M ${p(sec)}S`;
}

export function formatWishDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
