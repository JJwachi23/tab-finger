export type ThemeId =
  | 'rainbow'
  | 'cyberpunk'
  | 'fire'
  | 'ice'
  | 'matrix'
  | 'gold'
  | 'red'
  | 'blue'
  | 'green'
  | 'purple'
  | 'pink'
  | 'cyan'
  | 'white';

export interface SkeletonTheme {
  id: ThemeId;
  label: string;
  swatch: string;
  palmFill: string;
  palmStroke: string;
  fingers: {
    thumb: string;
    index: string;
    middle: string;
    ring: string;
    pinky: string;
  };
  jointCore: string;
  jointGlow: string;
  pinchColor: string;
  particleColors: string[];
}

function makeSolidTheme(
  id: ThemeId,
  label: string,
  hex: string,
  rgb: string,
  accent: string
): SkeletonTheme {
  return {
    id,
    label,
    swatch: hex,
    palmFill: `rgba(${rgb}, 0.16)`,
    palmStroke: hex,
    fingers: {
      thumb: hex,
      index: hex,
      middle: hex,
      ring: hex,
      pinky: hex,
    },
    jointCore: '#ffffff',
    jointGlow: hex,
    pinchColor: accent,
    particleColors: [hex, accent, '#ffffff'],
  };
}

export const SKELETON_THEMES: Record<ThemeId, SkeletonTheme> = {
  rainbow: {
    id: 'rainbow',
    label: 'Rainbow',
    swatch: 'linear-gradient(135deg, #ff6b6b, #ffd93d, #4ade80, #38bdf8, #c084fc)',
    palmFill: 'rgba(56, 189, 248, 0.14)',
    palmStroke: '#38bdf8',
    fingers: {
      thumb: '#ff7b54',
      index: '#22d3ee',
      middle: '#4ade80',
      ring: '#a78bfa',
      pinky: '#f472b6',
    },
    jointCore: '#ffffff',
    jointGlow: '#38bdf8',
    pinchColor: '#facc15',
    particleColors: ['#ff7b54', '#22d3ee', '#4ade80', '#a78bfa', '#f472b6', '#facc15'],
  },
  cyberpunk: {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    swatch: 'linear-gradient(135deg, #ff2a85, #00f5ff)',
    palmFill: 'rgba(255, 42, 133, 0.16)',
    palmStroke: '#ff2a85',
    fingers: {
      thumb: '#fcee0a',
      index: '#00f5ff',
      middle: '#ff2a85',
      ring: '#9d4edd',
      pinky: '#00f5ff',
    },
    jointCore: '#ffffff',
    jointGlow: '#00f5ff',
    pinchColor: '#fcee0a',
    particleColors: ['#ff2a85', '#00f5ff', '#fcee0a', '#9d4edd'],
  },
  fire: {
    id: 'fire',
    label: 'Fire',
    swatch: 'linear-gradient(135deg, #ff2e00, #ff9900, #fff066)',
    palmFill: 'rgba(255, 94, 0, 0.18)',
    palmStroke: '#ff5e00',
    fingers: {
      thumb: '#ff3b00',
      index: '#ff6d00',
      middle: '#ff9e00',
      ring: '#ffbe0b',
      pinky: '#ff4800',
    },
    jointCore: '#fff7d6',
    jointGlow: '#ff6d00',
    pinchColor: '#fff066',
    particleColors: ['#ff2e00', '#ff6d00', '#ffbe0b', '#fff066'],
  },
  ice: {
    id: 'ice',
    label: 'Ice',
    swatch: 'linear-gradient(135deg, #0ea5e9, #a5f3fc, #e0f2fe)',
    palmFill: 'rgba(56, 189, 248, 0.18)',
    palmStroke: '#38bdf8',
    fingers: {
      thumb: '#7dd3fc',
      index: '#e0f2fe',
      middle: '#38bdf8',
      ring: '#67e8f9',
      pinky: '#0284c7',
    },
    jointCore: '#ffffff',
    jointGlow: '#a5f3fc',
    pinchColor: '#e0f2fe',
    particleColors: ['#e0f2fe', '#a5f3fc', '#38bdf8', '#0284c7'],
  },
  matrix: {
    id: 'matrix',
    label: 'Matrix',
    swatch: 'linear-gradient(135deg, #003b00, #00ff41)',
    palmFill: 'rgba(0, 255, 65, 0.14)',
    palmStroke: '#00cc33',
    fingers: {
      thumb: '#00ff41',
      index: '#39ff14',
      middle: '#00e639',
      ring: '#00cc33',
      pinky: '#00ff41',
    },
    jointCore: '#dcffe4',
    jointGlow: '#00ff41',
    pinchColor: '#a7ff83',
    particleColors: ['#00ff41', '#39ff14', '#00cc33', '#dcffe4'],
  },
  gold: {
    id: 'gold',
    label: 'Gold',
    swatch: 'linear-gradient(135deg, #b45309, #fbbf24, #fef08a)',
    palmFill: 'rgba(251, 191, 36, 0.16)',
    palmStroke: '#f59e0b',
    fingers: {
      thumb: '#fbbf24',
      index: '#fde047',
      middle: '#f59e0b',
      ring: '#fcd34d',
      pinky: '#d97706',
    },
    jointCore: '#fffbeb',
    jointGlow: '#fbbf24',
    pinchColor: '#fef08a',
    particleColors: ['#fef08a', '#fbbf24', '#f59e0b', '#ffffff'],
  },
  red: makeSolidTheme('red', 'Red', '#ff3b5c', '255, 59, 92', '#ff99ac'),
  blue: makeSolidTheme('blue', 'Blue', '#3b82f6', '59, 130, 246', '#93c5fd'),
  green: makeSolidTheme('green', 'Green', '#22c55e', '34, 197, 94', '#86efac'),
  purple: makeSolidTheme('purple', 'Purple', '#a855f7', '168, 85, 247', '#e9d5ff'),
  pink: makeSolidTheme('pink', 'Pink', '#ec4899', '236, 72, 153', '#fbcfe8'),
  cyan: makeSolidTheme('cyan', 'Cyan', '#06b6d4', '6, 182, 212', '#a5f3fc'),
  white: makeSolidTheme('white', 'White', '#f8fafc', '248, 250, 252', '#38bdf8'),
};

export const FEATURED_THEME_IDS: ThemeId[] = [
  'rainbow',
  'cyberpunk',
  'fire',
  'ice',
  'matrix',
  'gold',
];
