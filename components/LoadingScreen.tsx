"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Splash scene: Santa's sleigh loops over a pixel Philippines archipelago.
 * Everything is drawn on a tiny offscreen buffer, then scaled up with
 * smoothing off — authentic chunky pixels on any screen.
 */

const MAP_W = 40;
// Traced from the 8-bit reference map: # = island, E = shaded bevel edge,
// o = twinkling city light. Padded to MAP_W at render time.
const PH_MAP: string[] = [
  "             #####E",
  "             ##o##E",
  "             #####E",
  "             #####E",
  "             #####E",
  "             o####E",
  "             ####EE",
  "           E####E",
  "            ####E",
  "            ###E",
  "            ##E#E E",
  "            EE EE",
  "              E E",
  "              EEEE #E   E",
  "                   E EE E",
  "             E#E EE   #E",
  "              EE      EE",
  "               #E       E",
  "               EE EE  EE E#E",
  "            E          E  E#E",
  "                           #E",
  "           E       #oE   E EE",
  "          E       ##E     E  E",
  "          E       EE #E",
  "          E          E E   E",
  "        EE           E",
  "                   E##E E",
  "                    EE      #E",
  "                     E    E ##E",
  "    EE                      ##E",
  "                     ##E #####E",
  "                     #########E",
  "                   EEEEEE######E",
  "                  E      ######E",
  "                  E     ###oEE#E",
  "                        ###E  E",
  "                        E###E",
  "                         EEEE",
  "                            E",
];

const SANTA_SPRITE: string[] = [
  "......GG.......................",
  ".....GGGG......................",
  "......GG.......................",
  "...BBBBBB......................",
  "..BBBBBBBB....WW....RRR........",
  "..BBBBBBBB...WWWW...RRRRR......",
  "...BBBBBB....WWWW...RRRRRRR....",
  "....B..B.....WW.....RRRRRRRRR..",
  "....B..B............RRRRRRRRRRR",
  "...BB..BB...........RRRRRRRRRRR",
  ".....................RRR.RRR...",
  ".....................RRR.RRR...",
];

const SANTA_PALETTE: Record<string, string> = {
  G: "#ffd166",
  B: "#8a5a2b",
  W: "#eef4ff",
  R: "#e63946",
};

// Island labels as DOM overlays (razor sharp). dcol = map cells east of the
// map's left edge (negative = west over open sea), row = map cells from top.
const LABELS = [
  { text: "LUZON", dcol: 20, row: 4, color: "#7ddf90" },
  { text: "VISAYAS", dcol: 26, row: 13, color: "#7ddf90" },
  { text: "MINDANAO", dcol: 31, row: 33, color: "#7ddf90" },
  { text: "PALAWAN", dcol: -9, row: 23, color: "#6b7aa8" },
];

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface Flake {
  x: number;
  y: number;
  v: number;
  s: number;
}

interface Star {
  x: number;
  y: number;
  phase: number;
  speed: number;
}

function drawParol(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number,
): void {
  const glow = 0.5 + 0.5 * Math.sin(t * 3);
  // Rotating rays.
  ctx.fillStyle = "#ffd166";
  const rays = 8;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + t * 0.6;
    const on = (i + Math.floor(t * 4)) % 2 === 0;
    ctx.globalAlpha = on ? 0.9 : 0.35;
    const r1 = 7;
    const r2 = 10 + glow * 2;
    ctx.fillRect(
      Math.round(cx + Math.cos(a) * r1),
      Math.round(cy + Math.sin(a) * r1),
      Math.max(1, Math.round(Math.cos(a) * (r2 - r1))),
      Math.max(1, Math.round(Math.sin(a) * (r2 - r1))),
    );
  }
  ctx.globalAlpha = 1;
  // Five-point star, chunky fill.
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 7 : 3;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.round(cx + Math.cos(a) * r);
    const y = Math.round(cy + Math.sin(a) * r);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e63946";
  ctx.fillRect(cx - 2, cy - 2, 4, 4);
  ctx.fillStyle = "#7ddf90";
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
  // Tassels.
  ctx.fillStyle = (Math.floor(t * 4) % 2 === 0 ? "#e63946" : "#ffd166");
  ctx.fillRect(cx - 3, cy + 8, 2, 4);
  ctx.fillRect(cx + 1, cy + 8, 2, 5);
}

export default function LoadingScreen({
  progress,
  canSkip,
  onSkip,
  error,
  onRetry,
}: {
  progress: number;
  canSkip: boolean;
  onSkip: () => void;
  error: string | null;
  onRetry: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [layout, setLayout] = useState({ bw: 200, bh: 320, ox: 0, oy: 0, cell: 3 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const view = canvas.getContext("2d");
    if (!view) return;

    const buf = document.createElement("canvas");
    const ctx = buf.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let w = 0;
    let h = 0;
    let BW = 200;
    let BH = 320;
    const sparks: Spark[] = [];
    // Normalized coords (0..1) so any resize stays correct.
    const flakes: Flake[] = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      v: 0.015 + Math.random() * 0.045,
      s: Math.random() < 0.3 ? 2 : 1,
    }));
    const stars: Star[] = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: 1 + Math.random() * 3,
    }));

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      BW = w >= h ? 320 : 200;
      BH = Math.round((BW * h) / Math.max(1, w));
      buf.width = BW;
      buf.height = BH;
      const cell = Math.max(
        1,
        Math.min(Math.floor((BW * 0.86) / MAP_W), Math.floor((BH * 0.58) / PH_MAP.length), 5),
      );
      setLayout({
        bw: BW,
        bh: BH,
        ox: Math.floor((BW - MAP_W * cell) / 2),
        oy: Math.max(2, Math.floor(BH * 0.1)),
        cell,
      });
    };
    resize();
    window.addEventListener("resize", resize);

    const mapRows = PH_MAP.map((r) => r.padEnd(MAP_W, " "));
    const mapH = mapRows.length;

    const start = performance.now();
    let last = start;

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // Sea + sky.
      const sky = ctx.createLinearGradient(0, 0, 0, BH);
      sky.addColorStop(0, "#060913");
      sky.addColorStop(0.6, "#0b1026");
      sky.addColorStop(1, "#1b2845");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, BW, BH);

      // Twinkling stars.
      for (const s of stars) {
        if (Math.sin(t * s.speed + s.phase) > -0.2) {
          ctx.fillStyle = "#eef4ff";
          ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * s.speed + s.phase));
          ctx.fillRect(s.x * BW, s.y * BH, 1, 1);
        }
      }
      ctx.globalAlpha = 1;

      // Moon.
      const moon = Math.max(8, Math.round(BW * 0.045));
      const moonX = Math.round(BW * 0.07);
      const moonY = Math.round(BH * 0.06);
      ctx.fillStyle = "#eef4ff";
      ctx.fillRect(moonX, moonY, moon, moon);
      ctx.fillStyle = "#0b1026";
      ctx.fillRect(moonX + Math.round(moon * 0.35), moonY - 2, moon, moon);

      // Archipelago: guaranteed to fit (cell shrinks to 1 on super-wide screens),
      // anchored near the top so the progress UI owns the bottom.
      const cell = Math.max(
        1,
        Math.min(Math.floor((BW * 0.86) / MAP_W), Math.floor((BH * 0.58) / mapH), 5),
      );
      const mapWpx = MAP_W * cell;
      const mapHpx = mapH * cell;
      const ox = Math.floor((BW - mapWpx) / 2);
      const oy = Math.max(2, Math.floor(BH * 0.1));
      for (let r = 0; r < mapH; r++) {
        for (let c = 0; c < MAP_W; c++) {
          const ch = mapRows[r][c];
          if (ch === " " || ch === undefined) continue;
          const x = ox + c * cell;
          const y = oy + r * cell;
          if (ch === "o") {
            const tw = Math.sin(t * 4 + r + c) > 0;
            ctx.fillStyle = tw ? "#ffd166" : "#8a6a1f";
            ctx.fillRect(x, y, cell, cell);
          } else {
            ctx.fillStyle = ch === "E" ? "#256b3c" : "#3f9e4d";
            ctx.fillRect(x, y, cell, cell);
            if (ch !== "E") {
              const above = r === 0 ? " " : mapRows[r - 1][c];
              if (above === " " || above === undefined) {
                ctx.fillStyle = "#63c76f";
                ctx.fillRect(x, y, cell, 1);
              }
            }
          }
        }
      }


      // Parol lantern.
      drawParol(ctx, BW - 22, Math.min(26, BH * 0.2), t);

      // Santa sleigh on a looping sky path (clamped on screen).
      const sx = BW / 2 + Math.sin(t * 0.55) * (BW / 2 - 22);
      const sy = Math.min(BH * 0.72, Math.max(12, BH * 0.26 + Math.sin(t * 1.1 + 1.3) * BH * 0.1));
      const dir = Math.cos(t * 0.55) >= 0 ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        sparks.push({
          x: sx - dir * 4 + (Math.random() - 0.5) * 6,
          y: sy + 6 + (Math.random() - 0.5) * 4,
          vx: -dir * (4 + Math.random() * 6),
          vy: 2 + Math.random() * 4,
          life: 1,
          color: Math.random() < 0.7 ? "#ffd166" : "#eef4ff",
        });
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life -= dt * 1.4;
        if (p.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.life > 0.6 ? 2 : 1, p.life > 0.6 ? 2 : 1);
      }
      ctx.globalAlpha = 1;

      // Sleigh sprite (flips with travel direction).
      const rows = SANTA_SPRITE;
      const sw = rows[0].length;
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < sw; c++) {
          const ch = dir === 1 ? rows[r][c] : rows[r][sw - 1 - c];
          if (ch === "." || ch === undefined) continue;
          ctx.fillStyle = SANTA_PALETTE[ch] ?? "#ffffff";
          ctx.fillRect(Math.round(sx) + c - 15, Math.round(sy) + r - 6, 1, 1);
        }
      }

      // Square snow.
      ctx.fillStyle = "#eef4ff";
      for (const f of flakes) {
        f.y += f.v * dt;
        f.x += (Math.sin(t + f.y * 6) * dt * 4) / BW;
        if (f.y > 1.02) {
          f.y = -0.02;
          f.x = Math.random();
        }
        ctx.globalAlpha = 0.7;
        ctx.fillRect(Math.round(f.x * BW), Math.round(f.y * BH), f.s, f.s);
      }
      ctx.globalAlpha = 1;

      // Crisp upscale to the display canvas.
      view.imageSmoothingEnabled = false;
      view.clearRect(0, 0, canvas.width, canvas.height);
      view.drawImage(buf, 0, 0, canvas.width, canvas.height);

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-night">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />
      {LABELS.map((l) => (
        <span
          key={l.text}
          aria-hidden
          className="font-pixel pointer-events-none absolute -translate-y-1/2 text-[8px] sm:text-[10px]"
          style={{
            left: `${Math.max(0.5, ((layout.ox + l.dcol * layout.cell) / layout.bw) * 100)}%`,
            top: `${((layout.oy + l.row * layout.cell) / layout.bh) * 100}%`,
            color: l.color,
            textShadow: "2px 2px 0 #060913",
          }}
        >
          {l.text}
        </span>
      ))}
      <div className="relative flex flex-1 flex-col items-center justify-end gap-4 px-6 pb-10 text-center landscape:gap-2 landscape:pb-4">
        <p className="font-pixel text-[10px] tracking-widest text-gold landscape:hidden">★ ★ ★</p>
        <h1 className="font-pixel text-lg leading-relaxed text-snow sm:text-2xl landscape:text-sm">
          Happy Holidays
          <br />
          from Gervi
        </h1>

        {error ? (
          <div className="pixel-panel flex w-full max-w-xs flex-col gap-3 p-4">
            <p className="font-body text-xl text-crimson">{error}</p>
            <button type="button" onClick={onRetry} className="pixel-btn bg-crimson px-4 py-3 text-[10px] text-snow">
              RETRY
            </button>
          </div>
        ) : (
          <div className="w-full max-w-xs">
            <div className="pixel-chip flex h-8 items-center gap-2 p-1.5">
              <div className="relative h-full flex-1 bg-night">
                <div
                  className="pixel-loading-stripes h-full"
                  style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
              </div>
              <span className="font-pixel w-12 text-right text-[10px] text-gold">
                {Math.min(100, Math.max(0, Math.floor(progress)))}%
              </span>
            </div>
            <p className="font-body mt-2 text-xl text-snow/80 landscape:hidden">
              Santa is sleighing over the Philippines…
            </p>
          </div>
        )}

        <div className="h-8">
          {canSkip && !error && (
            <button
              type="button"
              onClick={onSkip}
              className="font-pixel pixel-blink text-xs text-mint underline underline-offset-4"
            >
              SKIP &gt;&gt;
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
