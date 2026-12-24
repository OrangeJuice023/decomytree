/**
 * Ambient Christmas music: a soft music-box "Jingle Bells" (public domain, 1857),
 * synthesized live with WebAudio — zero audio files, zero downloads.
 * Starts on the first user gesture (browser autoplay rules), loops forever.
 */

import { isSoundEnabled, sharedContext } from "./sound";

const BEAT = 60 / 96; // 96 bpm
const MASTER_VOLUME = 0.15; // deliberately quiet ambiance

// [midi, beats] — the full chorus, 32 beats, loops seamlessly.
const MELODY: [number, number][] = [
  [64, 1], [64, 1], [64, 2],
  [64, 1], [64, 1], [64, 2],
  [64, 1], [67, 1], [60, 1.5], [62, 0.5], [64, 4],
  [65, 1], [65, 1], [65, 1.5], [65, 0.5],
  [65, 1], [64, 1], [64, 1], [64, 1],
  [64, 1], [62, 1], [62, 1], [64, 1],
  [62, 2], [67, 2],
];
// One soft root per bar: C C C C F C G C.
const BASS = [48, 48, 48, 48, 53, 48, 55, 48];

const midi = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

let ctxRef: AudioContext | null = null;
let bus: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nextTime = 0;
let beatPos = 0;
let melIdx = 0;
let visibilityWired = false;

function buildGraph(ctx: AudioContext): void {
  bus = ctx.createGain();
  const master = ctx.createGain();
  master.gain.value = MASTER_VOLUME;
  bus.connect(master);
  master.connect(ctx.destination);
  // Gentle dotted-eighth space.
  const delay = ctx.createDelay(1);
  delay.delayTime.value = BEAT * 0.75;
  const fb = ctx.createGain();
  fb.gain.value = 0.32;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  bus.connect(delay);
  delay.connect(fb);
  fb.connect(delay);
  delay.connect(wet);
  wet.connect(master);
}

/** Bell-ish FM pluck with a long music-box decay. */
function bell(freq: number, t: number, vol: number): void {
  const ctx = ctxRef;
  if (!ctx || !bus) return;
  const dur = 2.4;
  const car = ctx.createOscillator();
  car.type = "sine";
  car.frequency.value = freq;
  const mod = ctx.createOscillator();
  mod.type = "sine";
  mod.frequency.value = freq * 3.98;
  const modG = ctx.createGain();
  modG.gain.setValueAtTime(freq * 1.2, t);
  modG.gain.exponentialRampToValueAtTime(1, t + 1.1);
  mod.connect(modG);
  modG.connect(car.frequency);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  car.connect(g);
  g.connect(bus);
  car.start(t);
  mod.start(t);
  car.stop(t + dur + 0.1);
  mod.stop(t + dur + 0.1);
}

function bassNote(freq: number, t: number): void {
  const ctx = ctxRef;
  if (!ctx || !bus) return;
  const dur = 2.2;
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(bus);
  osc.start(t);
  osc.stop(t + dur + 0.1);
}

function tick(): void {
  const ctx = ctxRef;
  if (!ctx || !isSoundEnabled() || ctx.state !== "running") return;
  // Re-sync after suspend/resume so notes don't burst.
  if (nextTime < ctx.currentTime - 0.1) nextTime = ctx.currentTime + 0.05;
  while (nextTime < ctx.currentTime + 0.4) {
    if (beatPos % 4 === 0) {
      bassNote(midi(BASS[(beatPos / 4) % BASS.length]), nextTime);
    }
    const [note, beats] = MELODY[melIdx % MELODY.length];
    bell(midi(note), nextTime, 0.5);
    nextTime += beats * BEAT;
    beatPos = (beatPos + beats) % 32;
    melIdx += 1;
  }
}

/** Idempotent: safe to call from every gesture listener. */
export function startMusic(): void {
  if (typeof window === "undefined" || !isSoundEnabled()) return;
  const ctx = sharedContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  if (!ctxRef) {
    ctxRef = ctx;
    buildGraph(ctx);
  }
  if (!visibilityWired) {
    visibilityWired = true;
    document.addEventListener("visibilitychange", () => {
      if (!ctxRef) return;
      if (document.hidden && ctxRef.state === "running") void ctxRef.suspend();
      else if (!document.hidden && isSoundEnabled() && ctxRef.state === "suspended") {
        void ctxRef.resume();
      }
    });
  }
  if (timer) return;
  nextTime = ctx.currentTime + 0.1;
  beatPos = 0;
  melIdx = 0;
  timer = setInterval(tick, 120);
}

export function stopMusic(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
