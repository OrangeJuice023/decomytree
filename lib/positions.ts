/** Server-side deterministic placement so wishes spread evenly with zero overlap griefing. */

export const TREE = {
  baseY: 0.85,
  baseR: 2.3,
  topY: 4.7,
  topR: 0.22,
  ornamentMinY: 1.35,
  ornamentMaxY: 4.3,
} as const;

const GOLDEN_ANGLE = 2.399963;

function coneRadiusAt(y: number): number {
  const t = (y - TREE.baseY) / (TREE.topY - TREE.baseY);
  const clamped = Math.min(1, Math.max(0, t));
  return TREE.baseR + (TREE.topR - TREE.baseR) * clamped;
}

export interface Placed {
  x: number;
  y: number;
  z: number;
  ry: number;
}

/** Hang the nth ornament on a golden-angle spiral around the foliage cone. */
export function ornamentPosition(index: number): Placed {
  const slot = index % 16;
  const y = TREE.ornamentMinY + (slot / 15) * (TREE.ornamentMaxY - TREE.ornamentMinY);
  const r = coneRadiusAt(y) * 0.96;
  const a = index * GOLDEN_ANGLE;
  return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, ry: a };
}

/** Ring the nth gift under the tree, spiraling outward. */
export function giftPosition(index: number): Placed {
  const ring = Math.floor(index / 8);
  const a = index * GOLDEN_ANGLE + 0.7;
  const r = 2.55 + ring * 0.62;
  const clamped = Math.min(r, 4.4);
  return { x: Math.cos(a) * clamped, y: 0, z: Math.sin(a) * clamped, ry: (index * 1.93) % (Math.PI * 2) };
}
