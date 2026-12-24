"use client";

import { useEffect, useState } from "react";
import { fanfareUnlock, popClick } from "@/lib/sound";
import { formatCountdown, formatWishDate } from "@/lib/time";
import type { Wish } from "@/lib/types";

function SealedGift({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <div className="relative h-[72px] w-[72px] border-4 border-edge" style={{ background: primary }}>
      <div className="absolute inset-y-0 left-1/2 w-4 -translate-x-1/2" style={{ background: secondary }} />
      <div className="absolute inset-x-0 top-1/2 h-4 -translate-y-1/2" style={{ background: secondary }} />
      <div className="absolute -top-3 left-1/2 h-4 w-4 -translate-x-[90%] rotate-45 border-2 border-edge" style={{ background: secondary }} />
      <div className="absolute -top-3 left-1/2 h-4 w-4 -translate-x-[10%] -rotate-45 border-2 border-edge" style={{ background: secondary }} />
    </div>
  );
}

export default function WishModal({
  wish,
  isOwner,
  unlockAt,
  onClose,
  onDeleted,
}: {
  wish: Wish;
  isOwner: boolean;
  unlockAt: string | null;
  onClose: () => void;
  onDeleted: (id: string) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sealed = wish.message === null;

  useEffect(() => {
    if (!sealed) {
      fanfareUnlock();
      return;
    }
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sealed]);

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/decorations/${wish.id}`, { method: "DELETE" });
      if (!res.ok) {
        setError("Could not remove it. Try again.");
        return;
      }
      onDeleted(wish.id);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-night/80 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Wish from ${wish.senderName}`}
    >
      <div
        className="pixel-panel max-h-[92dvh] w-full max-w-sm overflow-y-auto p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <span className={`pixel-btn px-2.5 py-1.5 text-[9px] ${wish.type === "ORNAMENT" ? "bg-crimson text-snow" : "bg-pine text-snow"}`}>
            {wish.type === "ORNAMENT" ? "BALL" : "GIFT"}
          </span>
          <span className="font-body text-xl text-snow/60">{formatWishDate(wish.createdAt)}</span>
          <button type="button" onClick={onClose} className="font-pixel text-sm text-snow/70" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-3 text-center">
          {wish.stickerData ? (
            <img
              src={wish.stickerData}
              alt="Wish sticker"
              width={96}
              height={96}
              className="pixelated h-24 w-24 border-4 border-snow bg-night"
            />
          ) : (
            <div
              className="flex h-24 w-24 items-center justify-center border-4 border-snow text-4xl"
              style={{ background: wish.primaryColor, color: wish.secondaryColor }}
            >
              ★
            </div>
          )}

          <div>
            <p className="font-pixel text-sm leading-relaxed text-gold">{wish.senderName}</p>
            {isOwner && wish.hidden && (
              <p className="font-body mt-1 text-lg text-mint">(name hidden from visitors)</p>
            )}
          </div>

          {sealed ? (
            <div className="flex flex-col items-center gap-3">
              <SealedGift primary={wish.primaryColor} secondary={wish.secondaryColor} />
              <p className="font-pixel text-[10px] leading-relaxed text-snow">
                SEALED UNTIL
                <br />
                OPENING DAY
              </p>
              {unlockAt && (
                <p className="font-pixel text-xs text-gold">{formatCountdown(unlockAt, now)}</p>
              )}
            </div>
          ) : (
            <p className="font-body w-full whitespace-pre-wrap break-words border-[3px] border-line bg-night px-4 py-3 text-left text-2xl leading-snug text-snow">
              {wish.message}
            </p>
          )}

          {isOwner && (
            <div className="mt-1 w-full">
              {error && <p className="font-body mb-2 text-xl text-crimson">{error}</p>}
              {!confirming ? (
                <button
                  type="button"
                  onClick={() => {
                    popClick();
                    setConfirming(true);
                  }}
                  className="pixel-btn w-full bg-twilight px-4 py-3 text-[10px] text-crimson"
                >
                  REMOVE FROM TREE
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void remove()}
                    disabled={busy}
                    className="pixel-btn bg-crimson px-4 py-3 text-[10px] text-snow"
                  >
                    {busy ? "…" : "YES, REMOVE"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(false)}
                    className="pixel-btn bg-twilight px-4 py-3 text-[10px] text-snow"
                  >
                    KEEP
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
