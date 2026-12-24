"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AddWishModal from "@/components/AddWishModal";
import Hud from "@/components/Hud";
import LoadingScreen from "@/components/LoadingScreen";
import OwnerModal from "@/components/OwnerModal";
import PixelSnow from "@/components/PixelSnow";
import TreeScene from "@/components/TreeScene";
import WishModal from "@/components/WishModal";
import { fanfareUnlock, chimePlace, setSoundEnabled } from "@/lib/sound";
import { startMusic } from "@/lib/music";
import type { TreePayload, Wish, WishType } from "@/lib/types";

type Phase = "loading" | "intro" | "main";

const MIN_SPLASH_MS = 2800;
const INTRO_MS = 4500;
const MILESTONES = [10, 25, 50, 100, 200];

export default function Home() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [canSkip, setCanSkip] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [bootId, setBootId] = useState(0);
  const [payload, setPayload] = useState<TreePayload | null>(null);
  const [selected, setSelected] = useState<Wish | null>(null);
  const [adding, setAdding] = useState<WishType | null>(null);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [pixelSize, setPixelSize] = useState(4);
  const [soundOn, setSoundOn] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const glRef = useRef<HTMLCanvasElement | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const celebrated = useRef<Set<number>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const fetchTree = useCallback(async (): Promise<TreePayload> => {
    const res = await fetch("/api/decorations", { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load the tree.");
    const data = (await res.json()) as TreePayload;
    setPayload(data);
    return data;
  }, []);

  // Boot: fetch wishes in parallel with a minimum-length splash.
  useEffect(() => {
    let alive = true;
    const started = Date.now();
    setProgress(0);
    setCanSkip(false);
    setBootError(null);
    const tick = setInterval(() => {
      const elapsed = Date.now() - started;
      setProgress((p) => (p >= 90 ? 90 : Math.min(90, Math.floor((elapsed / MIN_SPLASH_MS) * 90))));
    }, 100);
    (async () => {
      try {
        await fetchTree();
      } catch {
        if (!alive) return;
        clearInterval(tick);
        setBootError("The tree did not load. Check your connection and retry.");
        return;
      }
      const wait = Math.max(0, MIN_SPLASH_MS - (Date.now() - started));
      setTimeout(() => {
        if (!alive) return;
        clearInterval(tick);
        setProgress(100);
        setCanSkip(true);
        setTimeout(() => {
          if (alive) setPhase("intro");
        }, 300);
      }, wait);
    })();
    return () => {
      alive = false;
      clearInterval(tick);
    };
  }, [fetchTree, bootId]);

  // Music kicks in on the first gesture (browser autoplay rules).
  useEffect(() => {
    const kick = () => startMusic();
    window.addEventListener("pointerdown", kick);
    window.addEventListener("keydown", kick);
    return () => {
      window.removeEventListener("pointerdown", kick);
      window.removeEventListener("keydown", kick);
    };
  }, []);

  // Intro auto-advance: the swirl settles into the interactive tree.
  useEffect(() => {
    if (phase !== "intro") return;
    const t = setTimeout(() => setPhase("main"), INTRO_MS);
    return () => clearTimeout(t);
  }, [phase]);

  // Live wishes: gentle polling while hanging out at the tree.
  useEffect(() => {
    if (phase !== "main") return;
    const id = setInterval(() => {
      if (!selected && !adding && !ownerOpen) void fetchTree().catch(() => undefined);
    }, 30000);
    return () => clearInterval(id);
  }, [phase, selected, adding, ownerOpen, fetchTree]);

  // Milestones + unlock watch.
  useEffect(() => {
    if (!payload || phase === "loading") return;
    const count = payload.decorations.length;
    for (const m of MILESTONES) {
      if (count >= m && !celebrated.current.has(m)) {
        celebrated.current.add(m);
        fanfareUnlock();
        showToast(`★ ${m} wishes! The star shines brighter! ★`);
      }
    }
  }, [payload, phase, showToast]);

  useEffect(() => {
    if (!payload || payload.unlocked || !payload.unlockAt) return;
    const id = setInterval(() => {
      if (Date.now() >= new Date(payload.unlockAt as string).getTime()) {
        clearInterval(id);
        void fetchTree()
          .then(() => {
            fanfareUnlock();
            showToast("★ THE TREE IS OPEN! Read every wish! ★");
          })
          .catch(() => undefined);
      }
    }, 2000);
    return () => clearInterval(id);
  }, [payload, fetchTree, showToast]);

  const handlePlaced = useCallback(() => {
    chimePlace();
    setAdding(null);
    showToast("Your wish is on the tree!");
    setTimeout(() => void fetchTree().catch(() => undefined), 400);
  }, [fetchTree, showToast]);

  const handleDeleted = useCallback(
    (id: string) => {
      setPayload((p) => (p ? { ...p, decorations: p.decorations.filter((d) => d.id !== id) } : p));
      setSelected(null);
      showToast("Wish removed.");
    },
    [showToast],
  );

  const handleShare = useCallback(async () => {
    const gl = glRef.current;
    if (!gl) {
      showToast("Tree is still loading…");
      return;
    }
    showToast("Making your story card…");
    try {
      const { shareStory } = await import("@/lib/share");
      const how = await shareStory(gl, payload?.decorations.length ?? 0);
      showToast(how === "shared" ? "Shared! Tell them to hang a wish ★" : "Saved! Post it to your story ★");
    } catch {
      showToast("Snapshot failed on this browser.");
    }
  }, [payload?.decorations.length, showToast]);

  const toggleSound = useCallback(() => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) startMusic();
  }, [soundOn]);

  const cyclePixel = useCallback(() => {
    setPixelSize((s) => (s === 3 ? 4 : s === 4 ? 6 : 3));
  }, []);

  const modalOpen = selected !== null || adding !== null || ownerOpen;
  const spinSpeed = phase === "intro" ? 7 : modalOpen ? 0 : 0.7;
  const count = payload?.decorations.length ?? 0;
  const glowLevel = count >= 50 ? 3 : count >= 25 ? 2 : count >= 10 ? 1 : 0;

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      {phase === "loading" && (
        <LoadingScreen
          progress={progress}
          canSkip={canSkip}
          onSkip={() => setPhase("intro")}
          error={bootError}
          onRetry={() => setBootId((n) => n + 1)}
        />
      )}

      {phase !== "loading" && payload && (
        <>
          <TreeScene
            wishes={payload.decorations}
            spinSpeed={spinSpeed}
            pixelSize={pixelSize}
            glowLevel={glowLevel}
            onSelectWish={setSelected}
            onStarTap={() => {
              fanfareUnlock();
              showToast("★ Make a wish! Tap + BALL to hang it. ★");
            }}
            onGlReady={(el) => {
              glRef.current = el;
            }}
          />
          <PixelSnow />
          <Hud
            count={count}
            unlocked={payload.unlocked}
            unlockAt={payload.unlockAt}
            isOwner={payload.isOwner}
            phase={phase === "intro" ? "intro" : "main"}
            pixelSize={pixelSize}
            onCyclePixel={cyclePixel}
            soundOn={soundOn}
            onToggleSound={toggleSound}
            onAdd={setAdding}
            onShare={handleShare}
            onOwner={() => setOwnerOpen(true)}
            onIntroTap={() => setPhase("main")}
          />
        </>
      )}

      {selected && (
        <WishModal
          wish={selected}
          isOwner={payload?.isOwner ?? false}
          unlockAt={payload?.unlockAt ?? null}
          onClose={() => setSelected(null)}
          onDeleted={handleDeleted}
        />
      )}
      {adding && (
        <AddWishModal type={adding} onClose={() => setAdding(null)} onPlaced={handlePlaced} />
      )}
      <OwnerModal
        open={ownerOpen}
        isOwner={payload?.isOwner ?? false}
        onClose={() => setOwnerOpen(false)}
        onUnlocked={() => {
          setOwnerOpen(false);
          showToast("Welcome back, Gervi — owner mode on.");
          void fetchTree().catch(() => undefined);
        }}
        onLoggedOut={() => {
          setOwnerOpen(false);
          showToast("Owner mode off.");
          void fetchTree().catch(() => undefined);
        }}
      />

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-40 flex justify-center px-4">
          <div className="pixel-toast pixel-panel px-4 py-2 text-center">
            <p className="font-pixel text-[10px] leading-relaxed text-gold">{toast}</p>
          </div>
        </div>
      )}
    </main>
  );
}
