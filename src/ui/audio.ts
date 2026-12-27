/** Tiny synth. Every sound is a list of notes: [frequency, start, length, end frequency?]. */
type Note = [number, number, number, number?];

const SOUNDS = {
  tap: { wave: 'triangle', volume: 0.12, notes: [[300, 0, 0.07, 520]] },
  empty: { wave: 'square', volume: 0.04, notes: [[150, 0, 0.09, 110]] },
  coin: { wave: 'sine', volume: 0.06, notes: [[880, 0, 0.05], [1320, 0.05, 0.1]] },
  upgrade: { wave: 'square', volume: 0.05, notes: [[440, 0, 0.06], [660, 0.06, 0.09]] },
  milestone: { wave: 'square', volume: 0.06, notes: [[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.08], [1047, 0.24, 0.22]] },
  hire: { wave: 'sawtooth', volume: 0.05, notes: [[220, 0, 0.12, 440], [330, 0.12, 0.12, 660], [440, 0.24, 0.25, 900]] },
  boost: { wave: 'sawtooth', volume: 0.05, notes: [[180, 0, 0.35, 1100]] },
  event: { wave: 'triangle', volume: 0.12, notes: [[660, 0, 0.1], [880, 0.1, 0.1], [660, 0.2, 0.1], [880, 0.3, 0.18]] },
  trophy: { wave: 'triangle', volume: 0.12, notes: [[784, 0, 0.1], [1175, 0.1, 0.25]] },
  duck: { wave: 'sawtooth', volume: 0.07, notes: [[420, 0, 0.09, 260], [400, 0.13, 0.12, 230]] },
  code: { wave: 'square', volume: 0.05, notes: [[392, 0, 0.09], [523, 0.09, 0.09], [659, 0.18, 0.09], [784, 0.27, 0.09], [1047, 0.36, 0.09], [1319, 0.45, 0.35]] },
  wrong: { wave: 'sawtooth', volume: 0.06, notes: [[240, 0, 0.16, 190], [180, 0.18, 0.35, 85]] },
  grass: { wave: 'sine', volume: 0.12, notes: [[262, 0, 0.5, 524], [330, 0.15, 0.5, 660], [392, 0.3, 0.7, 784]] },
} satisfies Record<string, { wave: OscillatorType; volume: number; notes: Note[] }>;

export type Sound = keyof typeof SOUNDS;

let context: AudioContext | undefined;
let muted = false;
const lastPlayed: Partial<Record<Sound, number>> = {};

export const setMuted = (value: boolean) => void (muted = value);

// Browsers only allow sound after the player has touched the page.
function wake(): void {
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch {
    // No audio on this device; the game is fine without it.
  }
}
addEventListener('pointerdown', wake);
addEventListener('keydown', wake);

export function play(name: Sound): void {
  if (muted || document.hidden || context?.state !== 'running') return;
  const now = context.currentTime;
  if (now - (lastPlayed[name] ?? -1) < 0.12) return;
  lastPlayed[name] = now;
  const { wave, volume, notes } = SOUNDS[name];
  for (const [from, start, length, to] of notes as Note[]) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const at = now + start;
    osc.type = wave;
    osc.frequency.setValueAtTime(from, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(context.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }
}
