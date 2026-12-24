/** Client-side sticker pixelation: any upload becomes a crisp 48x48 WebP (PNG fallback). */

export const STICKER_SIZE = 48;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export function validateStickerFile(file: File): string | null {
  if (!file.type.startsWith("image/")) return "Please choose an image file.";
  if (file.size > MAX_FILE_BYTES) return "Image must be under 5MB.";
  return null;
}

/** Cover-crop + nearest-neighbor downsample to 48x48. Target output is ~2-8KB. */
export async function fileToPixelSticker(file: File): Promise<string> {
  const problem = validateStickerFile(file);
  if (problem) throw new Error(problem);
  const bitmap = await createImageBitmap(file);
  try {
    const S = STICKER_SIZE;
    const canvas = document.createElement("canvas");
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not supported in this browser.");
    ctx.imageSmoothingEnabled = false;
    const scale = Math.max(S / bitmap.width, S / bitmap.height);
    const w = bitmap.width * scale;
    const h = bitmap.height * scale;
    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(bitmap, (S - w) / 2, (S - h) / 2, w, h);

    let url = canvas.toDataURL("image/webp", 0.92);
    // Older browsers ignore webp and return PNG; recompress if the row budget is at risk.
    if (!url.startsWith("data:image/webp") || url.length * 0.75 > 24 * 1024) {
      const small = canvas.toDataURL("image/webp", 0.72);
      if (small.startsWith("data:image/webp")) url = small;
    }
    if (url.length * 0.75 > 25 * 1024) {
      throw new Error("That image is too detailed to shrink under 25KB. Try a simpler one.");
    }
    return url;
  } finally {
    bitmap.close();
  }
}
