"use client";

import { useEffect, useRef, useState } from "react";
import { popClick } from "@/lib/sound";
import { fileToPixelSticker } from "@/lib/sticker";
import type { WishPattern, WishType } from "@/lib/types";

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string;
      execute: (widgetId: string) => void;
      reset: (widgetId: string) => void;
    };
    __turnstileLoaded?: boolean;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

const SWATCHES = [
  "#e63946",
  "#ffd166",
  "#7ddf90",
  "#289672",
  "#4cc9f0",
  "#f72585",
  "#ff9f5a",
  "#eef4ff",
  "#9b5de5",
  "#3a4a7a",
];

const PATTERNS: WishPattern[] = ["SOLID", "STRIPED", "POLKA", "STAR"];

function loadTurnstile(): Promise<void> {
  if (typeof window === "undefined" || window.turnstile) return Promise.resolve();
  if (window.__turnstileLoaded) {
    return new Promise((res) => {
      const id = setInterval(() => {
        if (window.turnstile) {
          clearInterval(id);
          res();
        }
      }, 100);
      setTimeout(() => {
        clearInterval(id);
        res();
      }, 8000);
    });
  }
  window.__turnstileLoaded = true;
  return new Promise((res) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.onload = () => res();
    s.onerror = () => res();
    document.head.appendChild(s);
  });
}

function PatternTile({ pattern, primary, secondary }: { pattern: WishPattern; primary: string; secondary: string }) {
  if (pattern === "SOLID") return <span className="block h-10 w-full" style={{ background: primary }} />;
  if (pattern === "STRIPED")
    return (
      <span
        className="block h-10 w-full"
        style={{ background: `repeating-linear-gradient(0deg, ${primary} 0 6px, ${secondary} 6px 10px)` }}
      />
    );
  if (pattern === "POLKA")
    return (
      <span
        className="block h-10 w-full"
        style={{
          backgroundColor: primary,
          backgroundImage: `radial-gradient(circle, ${secondary} 3px, transparent 3.5px)`,
          backgroundSize: "11px 11px",
        }}
      />
    );
  return (
    <span className="flex h-10 w-full items-center justify-center text-xl" style={{ background: primary, color: secondary }}>
      ★
    </span>
  );
}

export default function AddWishModal({
  type: initialType,
  onClose,
  onPlaced,
}: {
  type: WishType;
  onClose: () => void;
  onPlaced: () => void;
}) {
  const [type, setType] = useState<WishType>(initialType);
  const [primary, setPrimary] = useState("#e63946");
  const [secondary, setSecondary] = useState("#ffd166");
  const [pattern, setPattern] = useState<WishPattern>("SOLID");
  const [sticker, setSticker] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [hideName, setHideName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const widgetHost = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const pendingResolve = useRef<((t: string | null) => void) | null>(null);

  useEffect(() => {
    if (!SITE_KEY || !widgetHost.current) return;
    let cancelled = false;
    void loadTurnstile().then(() => {
      if (cancelled || !window.turnstile || !widgetHost.current || widgetId.current) return;
      widgetId.current = window.turnstile.render(widgetHost.current, {
        sitekey: SITE_KEY,
        size: "invisible",
        callback: (token: unknown) => {
          pendingResolve.current?.(typeof token === "string" ? token : null);
          pendingResolve.current = null;
        },
        "expired-callback": () => {
          pendingResolve.current?.(null);
          pendingResolve.current = null;
        },
        "error-callback": () => {
          pendingResolve.current?.(null);
          pendingResolve.current = null;
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const getToken = (): Promise<string | null> => {
    if (!SITE_KEY) return Promise.resolve(null);
    return new Promise((resolve) => {
      pendingResolve.current = resolve;
      try {
        if (window.turnstile && widgetId.current) window.turnstile.execute(widgetId.current);
        else resolve(null);
      } catch {
        resolve(null);
      }
      setTimeout(() => {
        if (pendingResolve.current === resolve) {
          pendingResolve.current = null;
          resolve(null);
        }
      }, 15000);
    });
  };

  const pickSticker = async (f: File | undefined) => {
    if (!f) return;
    setError(null);
    popClick();
    try {
      setSticker(await fileToPixelSticker(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that image.");
    }
  };

  const submit = async () => {
    if (busy) return;
    setError(null);
    if (!name.trim()) {
      setError("Tell Gervi your name (or pick Secret Santa).");
      return;
    }
    if (!message.trim()) {
      setError("Write a little message first.");
      return;
    }
    setBusy(true);
    try {
      const token = await getToken();
      if (SITE_KEY && !token) {
        setError("Bot check did not complete. Check your connection and retry.");
        return;
      }
      const res = await fetch("/api/decorations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          senderName: name.trim(),
          message: message.trim(),
          type,
          primaryColor: primary,
          secondaryColor: secondary,
          pattern,
          stickerData: sticker ?? undefined,
          hideName,
          website: honeypot.current?.value ?? "",
          turnstileToken: token ?? undefined,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Could not place your wish. Try again.");
        return;
      }
      onPlaced();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const swatches = (value: string, set: (c: string) => void, label: string) => (
    <div>
      <p className="font-pixel mb-2 text-[9px] text-snow/70">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              popClick();
              set(c);
            }}
            aria-label={`${label} ${c}`}
            className={`h-9 w-9 border-2 ${value === c ? "border-gold" : "border-edge"}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-night/80 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={type === "ORNAMENT" ? "Hang a ball" : "Leave a gift"}
    >
      <div
        className="pixel-panel max-h-[92dvh] w-full max-w-md overflow-y-auto p-4 sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="font-pixel text-xs text-gold">{type === "ORNAMENT" ? "HANG A BALL" : "LEAVE A GIFT"}</p>
          <button type="button" onClick={onClose} className="font-pixel text-sm text-snow/70" aria-label="Close">
            ✕
          </button>
        </div>

        {/* Type tabs */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              popClick();
              setType("ORNAMENT");
            }}
            className={`pixel-btn px-2 py-3 text-[10px] ${type === "ORNAMENT" ? "bg-crimson text-snow" : "bg-twilight text-snow/60"}`}
          >
            BALL
          </button>
          <button
            type="button"
            onClick={() => {
              popClick();
              setType("GIFT");
            }}
            className={`pixel-btn px-2 py-3 text-[10px] ${type === "GIFT" ? "bg-pine text-snow" : "bg-twilight text-snow/60"}`}
          >
            GIFT
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-4">
          {swatches(primary, setPrimary, "MAIN COLOR")}
          {swatches(secondary, setSecondary, "TRIM COLOR")}

          <div>
            <p className="font-pixel mb-2 text-[9px] text-snow/70">PATTERN</p>
            <div className="grid grid-cols-4 gap-1.5">
              {PATTERNS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    popClick();
                    setPattern(p);
                  }}
                  className={`border-2 ${pattern === p ? "border-gold" : "border-edge"}`}
                  aria-label={`Pattern ${p}`}
                >
                  <PatternTile pattern={p} primary={primary} secondary={secondary} />
                  <span className="font-pixel block bg-night py-1 text-[7px] text-snow/80">{p}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="font-pixel mb-2 text-[9px] text-snow/70">STICKER (PIXELATED FOR YOU)</p>
            <div className="flex items-center gap-3">
              {sticker ? (
                <img src={sticker} alt="Your pixel sticker" width={48} height={48} className="pixelated h-16 w-16 border-2 border-edge bg-night" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center border-2 border-dashed border-line font-body text-lg text-snow/50">
                  48px
                </div>
              )}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="pixel-btn bg-twilight px-3 py-2 text-[9px] text-snow"
                >
                  {sticker ? "CHANGE" : "UPLOAD"}
                </button>
                {sticker && (
                  <button
                    type="button"
                    onClick={() => setSticker(null)}
                    className="font-pixel text-[9px] text-crimson underline underline-offset-4"
                  >
                    REMOVE
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void pickSticker(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="font-pixel text-[9px] text-snow/70">YOUR NAME</p>
              <span className="font-body text-lg text-snow/50">{name.length}/32</span>
            </div>
            <input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 32))}
              placeholder="e.g. Tita Baby"
              maxLength={32}
              className="pixel-input font-body px-3 py-2 text-2xl"
            />
            <button
              type="button"
              onClick={() => {
                popClick();
                setHideName((v) => !v);
              }}
              className="mt-2 flex items-center gap-2"
              aria-pressed={hideName}
            >
              <span className={`flex h-6 w-6 items-center justify-center border-2 ${hideName ? "border-gold bg-gold text-night" : "border-line bg-night text-transparent"}`}>
                <span className="font-pixel text-[10px]">X</span>
              </span>
              <span className="font-body text-xl text-snow/80">Hide my name from other visitors</span>
            </button>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="font-pixel text-[9px] text-snow/70">MESSAGE</p>
              <span className="font-body text-lg text-snow/50">{message.length}/500</span>
            </div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 500))}
              placeholder="Merry Christmas, Gervi! …"
              rows={3}
              maxLength={500}
              className="pixel-input font-body resize-none px-3 py-2 text-2xl"
            />
          </div>

          {/* Honeypot: invisible to humans, irresistible to bots. */}
          <input
            ref={honeypot}
            type="text"
            name="website"
            defaultValue=""
            autoComplete="off"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute h-0 w-0 opacity-0"
          />
          <div ref={widgetHost} aria-hidden="true" />

          {error && <p className="font-body text-xl leading-snug text-crimson">{error}</p>}

          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className="pixel-btn bg-gold px-4 py-4 text-xs text-night"
          >
            {busy ? (type === "ORNAMENT" ? "HANGING…" : "WRAPPING…") : type === "ORNAMENT" ? "HANG IT ★" : "PLACE IT ★"}
          </button>
        </div>
      </div>
    </div>
  );
}
