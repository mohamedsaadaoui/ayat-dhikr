import { CHIME_MESSAGE } from "@/core/notifications";

let context: AudioContext | null = null;

function getContext(): AudioContext {
  if (!context) {
    context = new AudioContext();
  }
  return context;
}

function chime(volume: number): void {
  const ctx = getContext();
  const level = Math.min(1, Math.max(0, volume));
  if (level === 0) return;
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.35 * level, now + 0.04);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
  master.connect(ctx.destination);

  const notes = [
    { frequency: 523.25, start: 0 },
    { frequency: 659.25, start: 0.32 },
    { frequency: 783.99, start: 0.64 },
  ];

  for (const note of notes) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + note.start;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(note.frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.9, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.6);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + 1.7);
  }
}

chrome.runtime.onMessage.addListener((message: unknown) => {
  if (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    (message as { type?: unknown }).type === CHIME_MESSAGE
  ) {
    const volume = (message as { volume?: unknown }).volume;
    chime(typeof volume === "number" ? volume : 0.6);
  }
  return false;
});
