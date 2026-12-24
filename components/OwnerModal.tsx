"use client";

import { useState } from "react";
import { popClick } from "@/lib/sound";

export default function OwnerModal({
  open,
  isOwner,
  onClose,
  onUnlocked,
  onLoggedOut,
}: {
  open: boolean;
  isOwner: boolean;
  onClose: () => void;
  onUnlocked: () => void;
  onLoggedOut: () => void;
}) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const unlock = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    popClick();
    try {
      const res = await fetch("/api/owner/unlock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Wrong PIN.");
        return;
      }
      setPin("");
      onUnlocked();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await fetch("/api/owner/unlock", { method: "DELETE" }).catch(() => undefined);
    onLoggedOut();
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-night/80 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Owner mode"
    >
      <div className="pixel-panel w-full max-w-xs p-5" onClick={(e) => e.stopPropagation()}>
        <p className="font-pixel text-xs text-gold">OWNER MODE</p>
        {isOwner ? (
          <div className="mt-4 flex flex-col gap-3">
            <p className="font-body text-2xl text-mint">Owner mode is ON. You can read sealed wishes and delete spam.</p>
            <button type="button" onClick={logout} className="pixel-btn bg-crimson px-4 py-3 text-[10px] text-snow">
              LOG OUT
            </button>
            <button type="button" onClick={onClose} className="font-pixel text-[10px] text-snow/70 underline underline-offset-4">
              CLOSE
            </button>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-3">
            <p className="font-body text-xl text-snow/80">Hi Gervi! Enter your PIN to preview wishes and prune the tree.</p>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void unlock();
              }}
              placeholder="PIN"
              className="pixel-input font-body px-3 py-2 text-2xl"
              autoFocus
            />
            {error && <p className="font-body text-xl text-crimson">{error}</p>}
            <button
              type="button"
              onClick={() => void unlock()}
              disabled={busy || pin.length === 0}
              className="pixel-btn bg-gold px-4 py-3 text-[10px] text-night"
            >
              {busy ? "CHECKING…" : "UNLOCK"}
            </button>
            <button type="button" onClick={onClose} className="font-pixel text-[10px] text-snow/70 underline underline-offset-4">
              CANCEL
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
