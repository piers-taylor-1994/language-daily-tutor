// Tiny synthesized sound effects, so no audio files are needed.
type Sound = 'correct' | 'wrong' | 'tap' | 'levelup';

const NOTES: Record<Sound, number[]> = {
  correct: [660, 880],
  wrong: [220, 180],
  tap: [520],
  levelup: [523, 659, 784, 1046],
};

let context: AudioContext | null = null;

export function sfxEnabled(): boolean {
  try {
    return localStorage.getItem('sfx') !== 'off';
  } catch {
    return true;
  }
}

export function setSfxEnabled(on: boolean): void {
  try {
    localStorage.setItem('sfx', on ? 'on' : 'off');
  } catch {
    // Storage can be blocked; the toggle still works for this page view.
  }
}

export function playSfx(sound: Sound): void {
  if (typeof window === 'undefined' || !sfxEnabled()) return;
  const AudioCtor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return;
  context ??= new AudioCtor();

  const start = context.currentTime;
  NOTES[sound].forEach((frequency, i) => {
    const oscillator = context!.createOscillator();
    const gain = context!.createGain();
    oscillator.type = sound === 'wrong' ? 'sawtooth' : 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start + i * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.2, start + i * 0.09 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.09 + 0.12);
    oscillator.connect(gain).connect(context!.destination);
    oscillator.start(start + i * 0.09);
    oscillator.stop(start + i * 0.09 + 0.13);
  });
}
