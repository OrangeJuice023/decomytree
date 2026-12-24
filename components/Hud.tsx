"use client";

import { useEffect, useState } from "react";
import { popClick } from "@/lib/sound";
import { formatCountdown } from "@/lib/time";
import type { WishType } from "@/lib/types";

function useNow(tickMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), tickMs);
    return () => clearInterval(id);
  }, [tickMs]);
  return now;
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M3 9v6h4l5 5V4L7 9H3z" />
      {on ? (
        <>
          <path d="M16 8a5 5 0 0 1 0 8v-2a3 3 0 0 0 0-4V8z" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13v-2a7 7 0 0 0 0-9v-2z" />
        </>
      ) : (
        <path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" strokeWidth="2" fill="none" />
      )}
    </svg>
  );
}

function KeyIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
      <circle cx="8" cy="8" r="4.5" />
      <path d="M11.5 11.5 21 21M16 16l2.5-2.5M19 19l2-2" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="5" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export default function Hud({
  count,
  unlocked,
  unlockAt,
  isOwner,
  phase,
  pixelSize,
  onCyclePixel,
  soundOn,
  onToggleSound,
  onAdd,
  onShare,
  onOwner,
  onIntroTap,
}: {
  count: number;
  unlocked: boolean;
  unlockAt: string | null;
  isOwner: boolean;
  phase: "intro" | "main";
  pixelSize: number;
  onCyclePixel: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  onAdd: (t: WishType) => void;
  onShare: () => void;
  onOwner: () => void;
  onIntroTap: () => void;
}) {
  const now = useNow(1000);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    if (phase !== "main") return;
    const id = setTimeout(() => setHint(false), 14000);
    return () => clearTimeout(id);
  }, [phase]);

  const click = (fn: () => void) => () => {
    popClick();
    fn();
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col">
      {/* Top bar */}
      <div className="flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="flex flex-col gap-2">
          <div className="pixel-chip px-3 py-2">
            <p className="font-pixel text-[10px] text-gold sm:text-xs">★ GERVI&apos;S TREE</p>
          </div>
          <div className="pixel-chip px-3 py-1.5">
            <p className="font-pixel text-[9px] text-snow sm:text-[10px]">
              {count} WISH{count === 1 ? "" : "ES"}
              {isOwner && <span className="text-mint"> • OWNER</span>}
            </p>
          </div>
          {!unlocked && unlockAt && (
            <div className="pixel-chip border-gold px-3 py-1.5">
              <p className="font-pixel text-[9px] text-gold sm:text-[10px]">
                OPENS IN {formatCountdown(unlockAt, now)}
              </p>
            </div>
          )}
          {unlocked && (
            <div className="pixel-chip px-3 py-1.5">
              <p className="font-pixel text-[9px] text-mint sm:text-[10px]">★ TREE IS OPEN ★</p>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex gap-2">
          <button
            type="button"
            onClick={click(onCyclePixel)}
            className="pixel-btn bg-twilight px-2.5 py-2 text-[10px] text-snow"
            title="Pixel crispness"
            aria-label={`Pixel size ${pixelSize}, tap to change`}
          >
            PX{pixelSize}
          </button>
          <button
            type="button"
            onClick={click(onToggleSound)}
            className="pixel-btn bg-twilight px-2.5 py-2 text-snow"
            title={soundOn ? "Mute" : "Unmute"}
            aria-label={soundOn ? "Mute sounds" : "Unmute sounds"}
          >
            <SoundIcon on={soundOn} />
          </button>
          <button
            type="button"
            onClick={click(onOwner)}
            className={`pixel-btn px-2.5 py-2 ${isOwner ? "bg-gold text-night" : "bg-twilight text-snow"}`}
            title="Owner mode"
            aria-label="Owner mode"
          >
            <KeyIcon />
          </button>
        </div>
      </div>

      <div className="flex-1" />

      {/* Welcome moment: the swirl settles, tap to step in. */}
      {phase === "intro" && (
        <button
          type="button"
          onClick={onIntroTap}
          className="pointer-events-auto absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-5 px-6 text-center"
          aria-label="Enter Gervi's tree"
        >
          <span className="font-pixel pixel-float text-sm text-snow sm:text-base">WELCOME TO</span>
          <span className="pixel-panel font-pixel px-6 py-5 text-xl leading-relaxed text-gold sm:text-3xl">
            GERVI&apos;S
            <br />
            TREE
          </span>
          <span className="font-body text-2xl text-snow/90">Drag to spin • Tap a ball to read</span>
          <span className="pixel-btn pixel-blink bg-gold px-5 py-3 font-pixel text-[10px] text-night sm:text-xs">
            DECORATE GERVI&apos;S TREE
          </span>
        </button>
      )}

      {/* Main actions */}
      {phase === "main" && (
        <div className="flex flex-col items-center gap-2 p-4 pb-5">
          {hint && (
            <div className="pixel-chip px-3 py-1.5">
              <p className="font-body text-xl text-snow/90">Tap a ball or gift to read • Pinch to zoom</p>
            </div>
          )}
          <div className="pointer-events-auto flex w-full max-w-md gap-2">
            <button
              type="button"
              onClick={click(() => {
                setHint(false);
                onAdd("ORNAMENT");
              })}
              className="pixel-btn flex-1 bg-crimson px-2 py-4 text-xs text-snow sm:text-sm"
            >
              + BALL
            </button>
            <button
              type="button"
              onClick={click(() => {
                setHint(false);
                onAdd("GIFT");
              })}
              className="pixel-btn flex-1 bg-pine px-2 py-4 text-xs text-snow sm:text-sm"
            >
              + GIFT
            </button>
            <button
              type="button"
              onClick={click(onShare)}
              className="pixel-btn flex items-center gap-2 bg-gold px-3 py-4 text-xs text-night sm:text-sm"
              title="Share story card"
            >
              <ShareIcon />
              <span className="hidden sm:inline">SHARE</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
