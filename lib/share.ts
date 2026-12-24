/** "Share Story" snapshot: WebGL canvas composited onto a vertical 9:16 holiday card. */

const W = 1080;
const H = 1920;

function pixelFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string, t: number): void {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, t);
  ctx.fillRect(x, y + h - t, w, t);
  ctx.fillRect(x, y, t, h);
  ctx.fillRect(x + w - t, y, t, h);
}

export async function captureStoryCard(glCanvas: HTMLCanvasElement, wishCount: number): Promise<Blob> {
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported in this browser.");

  // Midnight winter backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0b1026");
  bg.addColorStop(0.55, "#1b2845");
  bg.addColorStop(1, "#0b1026");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Square pixel snow.
  ctx.fillStyle = "#eef4ff";
  for (let i = 0; i < 220; i++) {
    const s = 3 + Math.floor(Math.random() * 7);
    ctx.globalAlpha = 0.25 + Math.random() * 0.6;
    ctx.fillRect(Math.random() * W, Math.random() * H, s, s);
  }
  ctx.globalAlpha = 1;

  // Tree screenshot, cover-fit into the top card area.
  const pad = 72;
  const shotH = 1180;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const sw = glCanvas.width;
  const sh = glCanvas.height;
  const scale = Math.max((W - pad * 2) / sw, shotH / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(glCanvas, pad + (W - pad * 2 - dw) / 2, pad + 190 + (shotH - dh) / 2, dw, dh);
  ctx.restore();
  pixelFrame(ctx, pad - 14, pad + 190 - 14, W - pad * 2 + 28, shotH + 28, "#ffd166", 10);

  // Headline.
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166";
  ctx.font = '72px "Press Start 2P", monospace';
  ctx.fillText("DECORATE", W / 2, 130);
  ctx.fillStyle = "#eef4ff";
  ctx.fillText("GERVI'S TREE!", W / 2, 218);

  // Footer.
  ctx.fillStyle = "#ffd166";
  ctx.font = '40px "Press Start 2P", monospace';
  ctx.fillText(`${wishCount} WISH${wishCount === 1 ? "" : "ES"} AND COUNTING`, W / 2, 1560);
  ctx.fillStyle = "#eef4ff";
  ctx.font = '44px "VT323", monospace';
  ctx.fillText("Hang a ball or leave a gift —", W / 2, 1650);
  ctx.fillText("messages open on unlock day!", W / 2, 1700);
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/^https?:\/\//, "") || "gervis-tree";
  ctx.fillStyle = "#7ddf90";
  ctx.font = '52px "VT323", monospace';
  ctx.fillText(site, W / 2, 1810);

  const blob = await new Promise<Blob | null>((res) => out.toBlob(res, "image/png"));
  if (!blob) throw new Error("Could not encode the story card.");
  return blob;
}

/** Share via the mobile share sheet when available, otherwise download the PNG. */
export async function shareStory(glCanvas: HTMLCanvasElement, wishCount: number): Promise<"shared" | "downloaded"> {
  const blob = await captureStoryCard(glCanvas, wishCount);
  const file = new File([blob], "gervis-tree.png", { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "Decorate Gervi's Tree!" });
      return "shared";
    }
  } catch {
    // User dismissed the sheet — fall through to download.
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gervis-tree.png";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "downloaded";
}
