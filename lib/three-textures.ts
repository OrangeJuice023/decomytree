import * as THREE from "three";
import type { WishPattern } from "./types";

/**
 * Procedural 32x32 ornament/gift patterns. Everything uses NearestFilter with
 * no mipmaps, so wishes stay razor sharp under the pixelation pass.
 */

const patternCache = new Map<string, THREE.CanvasTexture>();

function crisp(tex: THREE.Texture): void {
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
}

export function getPatternTexture(
  primary: string,
  secondary: string,
  pattern: WishPattern,
): THREE.CanvasTexture {
  const key = `${primary}|${secondary}|${pattern}`;
  const hit = patternCache.get(key);
  if (hit) return hit;

  const S = 32;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  if (!g) throw new Error("Canvas 2D is not supported.");
  g.fillStyle = primary;
  g.fillRect(0, 0, S, S);

  if (pattern === "STRIPED") {
    g.fillStyle = secondary;
    for (let y = 3; y < S; y += 10) g.fillRect(0, y, S, 4);
  } else if (pattern === "POLKA") {
    g.fillStyle = secondary;
    let row = 0;
    for (let y = 2; y < S; y += 9) {
      const off = row % 2 === 0 ? 2 : 6;
      for (let x = off; x < S; x += 9) g.fillRect(x, y, 4, 4);
      row++;
    }
  } else if (pattern === "STAR") {
    g.fillStyle = secondary;
    // Chunky 8-point star center.
    g.fillRect(13, 5, 6, 22);
    g.fillRect(5, 13, 22, 6);
    g.fillRect(9, 9, 4, 4);
    g.fillRect(19, 9, 4, 4);
    g.fillRect(9, 19, 4, 4);
    g.fillRect(19, 19, 4, 4);
    // Corner sparkles.
    for (const [x, y] of [[1, 1], [27, 1], [1, 27], [27, 27]] as const) {
      g.fillRect(x, y + 1, 4, 2);
      g.fillRect(x + 1, y, 2, 4);
    }
  }

  // Bauble shine, top-left.
  g.fillStyle = "rgba(255,255,255,0.5)";
  g.fillRect(5, 4, 7, 3);
  g.fillStyle = "rgba(255,255,255,0.3)";
  g.fillRect(4, 7, 3, 6);

  const tex = new THREE.CanvasTexture(c);
  crisp(tex);
  if (patternCache.size > 240) {
    const first = patternCache.keys().next();
    if (!first.done) {
      patternCache.get(first.value)?.dispose();
      patternCache.delete(first.value);
    }
  }
  patternCache.set(key, tex);
  return tex;
}

const labelCache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>();

/** Floating pixel name tag (VT323 on a dark gold-trimmed pill). Cached per unique name. */
export function getNameLabel(name: string): { texture: THREE.CanvasTexture; aspect: number } {
  const hit = labelCache.get(name);
  if (hit) return hit;
  const meas = document.createElement("canvas").getContext("2d");
  if (!meas) throw new Error("Canvas 2D is not supported.");
  // Big canvas type: tiny textures turn to mush under the pixelation pass.
  meas.font = '36px "VT323", "Courier New", monospace';
  let px = 36;
  let label = name.trim() || "★";
  if (meas.measureText(label).width > 360) {
    px = 28;
    meas.font = '28px "VT323", "Courier New", monospace';
    while (label.length > 5 && meas.measureText(label).width > 360) label = label.slice(0, -1);
    label = `${label.trimEnd()}…`;
  }
  const tw = Math.ceil(meas.measureText(label).width);
  const W = tw + 30;
  const H = 52;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) throw new Error("Canvas 2D is not supported.");
  g.fillStyle = "rgba(6,9,19,0.88)";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#ffd166";
  g.fillRect(0, 0, W, 3);
  g.fillRect(0, H - 3, W, 3);
  g.fillRect(0, 0, 3, H);
  g.fillRect(W - 3, 0, 3, H);
  g.font = `${px}px "VT323", "Courier New", monospace`;
  g.fillStyle = "#eef4ff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(label, W / 2 - 1, H / 2 + 2);
  g.fillText(label, W / 2 + 1, H / 2 + 2);
  const texture = new THREE.CanvasTexture(c);
  crisp(texture);
  const out = { texture, aspect: W / H };
  if (labelCache.size > 240) {
    const first = labelCache.keys().next();
    if (!first.done) {
      labelCache.get(first.value)?.texture.dispose();
      labelCache.delete(first.value);
    }
  }
  labelCache.set(name, out);
  return out;
}

const stickerCache = new Map<string, THREE.Texture>();

/** Nearest-filter texture for a 48x48 sticker data URL (cached per unique upload). */
export function getStickerTexture(dataUrl: string): THREE.Texture {
  const hit = stickerCache.get(dataUrl);
  if (hit) return hit;
  const tex = new THREE.Texture();
  crisp(tex);
  const img = new Image();
  img.onload = () => {
    tex.image = img;
    tex.needsUpdate = true;
  };
  img.src = dataUrl;
  if (stickerCache.size > 240) {
    const first = stickerCache.keys().next();
    if (!first.done) {
      stickerCache.get(first.value)?.dispose();
      stickerCache.delete(first.value);
    }
  }
  stickerCache.set(dataUrl, tex);
  return tex;
}
