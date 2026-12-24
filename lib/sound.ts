/** Tiny asset-free WebAudio chimes (8-bit bleeps). No downloads, no files. */

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean): void {
  enabled = v;
}
export function isSoundEnabled(): boolean {
  return enabled;
}

function ac(): AudioContext | null {
  if (typeof window === "undefined" || !enabled) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq: number, delay: number, dur = 0.12, type: OscillatorType = "square", gain = 0.05): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Sparkle arpeggio when a wish lands on the tree. */
export function chimePlace(): void {
  blip(659.25, 0, 0.1);
  blip(830.61, 0.08, 0.1);
  blip(987.77, 0.16, 0.18, "square", 0.06);
}

/** Soft pop for taps and modal opens. */
export function popClick(): void {
  blip(520, 0, 0.07, "square", 0.04);
}

/** Distant soft thump for firework bursts. */
export function thump(): void {
  blip(110, 0, 0.22, "sine", 0.05);
  blip(82, 0.03, 0.28, "triangle", 0.045);
}

/** Little jingle when the tree unlocks / a sealed wish opens. */
export function fanfareUnlock(): void {
  const seq = [523.25, 523.25, 659.25, 783.99, 659.25, 783.99];
  seq.forEach((f, i) => blip(f, i * 0.11, 0.12, "triangle", 0.08));
}
