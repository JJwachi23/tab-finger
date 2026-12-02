import type { FingerSlotId, HandSide } from '../vision/fingerTapDetector';
import type { TapFinger } from '../vision/types';

export type FingerWordMap = Record<FingerSlotId, string>;

export interface WordPreset {
  id: string;
  label: string;
  words: FingerWordMap;
}

export const DEFAULT_FINGER_WORDS: FingerWordMap = {
  'right-index': 'I',
  'right-middle': 'love',
  'right-ring': 'this',
  'right-pinky': 'project',
  'left-index': 'Hello',
  'left-middle': 'we',
  'left-ring': 'can',
  'left-pinky': 'build',
};

export const WORD_PRESETS: WordPreset[] = [
  {
    id: 'sentence',
    label: 'Sentence',
    words: DEFAULT_FINGER_WORDS,
  },
  {
    id: 'replies',
    label: 'Quick Replies',
    words: {
      'right-index': 'I',
      'right-middle': 'yes',
      'right-ring': 'no',
      'right-pinky': 'thanks',
      'left-index': 'Hello',
      'left-middle': 'wait',
      'left-ring': 'awesome',
      'left-pinky': 'bye',
    },
  },
  {
    id: 'numbers',
    label: '1 to 8',
    words: {
      'left-index': 'one',
      'left-middle': 'two',
      'left-ring': 'three',
      'left-pinky': 'four',
      'right-index': 'five',
      'right-middle': 'six',
      'right-ring': 'seven',
      'right-pinky': 'eight',
    },
  },
  {
    id: 'solfege',
    label: 'Do Re Mi',
    words: {
      'left-index': 'Do',
      'left-middle': 'Re',
      'left-ring': 'Mi',
      'left-pinky': 'Fa',
      'right-index': 'Sol',
      'right-middle': 'La',
      'right-ring': 'Ti',
      'right-pinky': 'Do',
    },
  },
];

export const FINGER_DISPLAY_NAMES: Record<TapFinger, string> = {
  index: 'Index',
  middle: 'Middle',
  ring: 'Ring',
  pinky: 'Pinky',
};

const STORAGE_KEY = 'tap-finger:word-map:v1';

export function loadFingerWordMap(): FingerWordMap {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_FINGER_WORDS };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_FINGER_WORDS };
    const parsed = JSON.parse(raw) as Partial<FingerWordMap>;
    return {
      ...DEFAULT_FINGER_WORDS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_FINGER_WORDS };
  }
}

export function saveFingerWordMap(map: FingerWordMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function getHandFingerLabels(
  map: FingerWordMap,
  side: HandSide
): Record<TapFinger, string> {
  return {
    index: map[`${side}-index`],
    middle: map[`${side}-middle`],
    ring: map[`${side}-ring`],
    pinky: map[`${side}-pinky`],
  };
}
