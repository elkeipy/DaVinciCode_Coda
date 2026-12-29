import { create } from 'zustand';

/** 효과음은 갑자기 울리지 않도록 직접 켜야 나고, 진동은 처음부터 켜져 있다. */
interface FeedbackState {
  sound: boolean;
  vibration: boolean;
  toggleSound: () => void;
  toggleVibration: () => void;
}

export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;

const isOn = (key: string, fallback: boolean): boolean => {
  const saved = localStorage.getItem(key);
  return saved === null ? fallback : saved === 'on';
};

export const useFeedbackStore = create<FeedbackState>((set, get) => ({
  sound: isOn('davinci_sound', false),
  vibration: isOn('davinci_vibration', true),
  toggleSound: () => {
    const sound = !get().sound;
    localStorage.setItem('davinci_sound', sound ? 'on' : 'off');
    set({ sound });
    if (sound) {
      sounds.turn();
    }
  },
  toggleVibration: () => {
    const vibration = !get().vibration;
    localStorage.setItem('davinci_vibration', vibration ? 'on' : 'off');
    set({ vibration });
    if (vibration) {
      vibrate(40);
    }
  },
}));

export function vibrate(pattern: number | number[]): void {
  if (canVibrate && useFeedbackStore.getState().vibration) {
    navigator.vibrate(pattern);
  }
}

let context: AudioContext | null = null;

interface Note {
  frequency: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  delay?: number;
  slideTo?: number;
}

/** 음원 파일 없이 짧은 소리를 합성한다. */
function play(...notes: Note[]): void {
  if (!useFeedbackStore.getState().sound || typeof AudioContext === 'undefined') {
    return;
  }
  context ??= new AudioContext();
  void context.resume();
  for (const { frequency, duration, type = 'triangle', volume = 0.12, delay = 0, slideTo } of notes) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) {
      oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    }
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }
}

const C5 = 523;
const semitones = (n: number) => C5 * 2 ** (n / 12);

export const sounds = {
  tick: () => play({ frequency: 900, duration: 0.04, type: 'square', volume: 0.05, slideTo: 300 }),
  flip: () => play({ frequency: 500, duration: 0.07, slideTo: 900 }),
  turn: () => play({ frequency: 660, duration: 0.1 }, { frequency: 880, duration: 0.14, delay: 0.1 }),
  /** 연속으로 맞힐수록 음이 높아진다. */
  correct: (streak: number) =>
    play(...[0, 4, 7].map((n, i) => ({ frequency: semitones(n + Math.min(streak, 6) * 2), duration: 0.18, delay: i * 0.07 }))),
  wrong: () => play({ frequency: 190, duration: 0.28, type: 'sawtooth', volume: 0.07, slideTo: 90 }),
  thud: () => play({ frequency: 130, duration: 0.16, type: 'sine', volume: 0.35, slideTo: 45 }),
  win: () => play(...[0, 4, 7, 12].map((n, i) => ({ frequency: semitones(n), duration: 0.3, delay: i * 0.12 }))),
};
