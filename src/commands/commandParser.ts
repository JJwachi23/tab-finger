import type { ThemeId } from './themes';

export type CommandCategory = 'theme' | 'effect' | 'style' | 'system';

export type CommandAction =
  | { type: 'SET_THEME'; theme: ThemeId }
  | { type: 'TRIGGER_EFFECT'; effect: 'fireworks' | 'shockwave' }
  | { type: 'TOGGLE_EFFECT'; effect: 'lightning' | 'trail'; value?: boolean }
  | { type: 'CLEAR_EFFECTS' }
  | { type: 'SET_GLOW'; level: 'low' | 'medium' | 'high' | 'cycle' }
  | { type: 'SET_THICKNESS'; mode: 'thin' | 'normal' | 'thick' }
  | { type: 'TOGGLE_LANDMARKS'; value?: boolean }
  | { type: 'SET_DIMMING'; amount: number }
  | { type: 'TOGGLE_MUTE'; muted?: boolean }
  | { type: 'TOGGLE_MIRROR' }
  | { type: 'RESET' };

export interface ParsedCommand {
  id: string;
  label: string;
  category: CommandCategory;
  action: CommandAction;
  rawTranscript: string;
}

interface CommandRule {
  id: string;
  label: string;
  category: CommandCategory;
  patterns: RegExp[];
  action: CommandAction;
}

const COMMAND_RULES: CommandRule[] = [
  // Reset / Clear
  {
    id: 'reset',
    label: 'Reset All',
    category: 'system',
    patterns: [/\breset\b/, /\bdefault\b/, /\brestart\b/],
    action: { type: 'RESET' },
  },
  {
    id: 'clear',
    label: 'Clear Effects',
    category: 'effect',
    patterns: [/\bclear\b/, /\berase\b/, /\bclean\b/],
    action: { type: 'CLEAR_EFFECTS' },
  },

  // Visual Effects (checked before solid colors so "lightning" / "fireworks" win over "fire")
  {
    id: 'fireworks',
    label: 'Fireworks Burst',
    category: 'effect',
    patterns: [/\bfireworks?\b/, /\bspark(s|le)?\b/, /\bburst\b/, /\bboom\b/, /\bexplode\b/, /\bconfetti\b/],
    action: { type: 'TRIGGER_EFFECT', effect: 'fireworks' },
  },
  {
    id: 'shockwave',
    label: 'Shockwave Pulse',
    category: 'effect',
    patterns: [/\bshockwave\b/, /\bpulse\b/, /\bwave\b/, /\bripple\b/, /\bblast\b/],
    action: { type: 'TRIGGER_EFFECT', effect: 'shockwave' },
  },
  {
    id: 'lightning-off',
    label: 'Lightning Off',
    category: 'effect',
    patterns: [/\b(stop|off|disable|no)\s+(lightning|electric|thunder)\b/, /\b(lightning|electric)\s+off\b/],
    action: { type: 'TOGGLE_EFFECT', effect: 'lightning', value: false },
  },
  {
    id: 'lightning-on',
    label: 'Lightning Arcs',
    category: 'effect',
    patterns: [/\blightning\b/, /\belectric\b/, /\bthunder\b/, /\bzap\b/, /\bvoltage\b/],
    action: { type: 'TOGGLE_EFFECT', effect: 'lightning' },
  },
  {
    id: 'trail-off',
    label: 'Air Trail Off',
    category: 'effect',
    patterns: [/\b(stop|off|disable|no)\s+(trail|trails|draw|drawing|paint)\b/, /\b(trail|trails|draw|paint)\s+off\b/],
    action: { type: 'TOGGLE_EFFECT', effect: 'trail', value: false },
  },
  {
    id: 'trail-on',
    label: 'Air Trail',
    category: 'effect',
    patterns: [/\btrails?\b/, /\bpaint\b/, /\bdraw(ing)?\b/, /\bribbon\b/],
    action: { type: 'TOGGLE_EFFECT', effect: 'trail' },
  },

  // Themes & Colors
  {
    id: 'theme-rainbow',
    label: 'Rainbow Theme',
    category: 'theme',
    patterns: [/\brainbow\b/, /\bmulti\s*color\b/, /\bcolorful\b/],
    action: { type: 'SET_THEME', theme: 'rainbow' },
  },
  {
    id: 'theme-cyberpunk',
    label: 'Cyberpunk Theme',
    category: 'theme',
    patterns: [/\bcyber\s*punk\b/, /\bneon\b/, /\bcyber\b/, /\bsynth\s*wave\b/],
    action: { type: 'SET_THEME', theme: 'cyberpunk' },
  },
  {
    id: 'theme-fire',
    label: 'Fire Theme',
    category: 'theme',
    patterns: [/\bfire\b/, /\bflame\b/, /\blava\b/, /\bember\b/],
    action: { type: 'SET_THEME', theme: 'fire' },
  },
  {
    id: 'theme-ice',
    label: 'Ice Theme',
    category: 'theme',
    patterns: [/\bice\b/, /\bfrost\b/, /\bfrozen\b/, /\bglacier\b/],
    action: { type: 'SET_THEME', theme: 'ice' },
  },
  {
    id: 'theme-matrix',
    label: 'Matrix Theme',
    category: 'theme',
    patterns: [/\bmatrix\b/, /\bhacker\b/, /\bterminal\b/],
    action: { type: 'SET_THEME', theme: 'matrix' },
  },
  {
    id: 'theme-gold',
    label: 'Gold Theme',
    category: 'theme',
    patterns: [/\bgold(en)?\b/, /\bamber\b/, /\byellow\b/],
    action: { type: 'SET_THEME', theme: 'gold' },
  },
  {
    id: 'theme-red',
    label: 'Red Skeleton',
    category: 'theme',
    patterns: [/\bred\b/, /\bcrimson\b/],
    action: { type: 'SET_THEME', theme: 'red' },
  },
  {
    id: 'theme-blue',
    label: 'Blue Skeleton',
    category: 'theme',
    patterns: [/\bblue\b/, /\bcobalt\b/],
    action: { type: 'SET_THEME', theme: 'blue' },
  },
  {
    id: 'theme-green',
    label: 'Green Skeleton',
    category: 'theme',
    patterns: [/\bgreen\b/, /\bemerald\b/],
    action: { type: 'SET_THEME', theme: 'green' },
  },
  {
    id: 'theme-purple',
    label: 'Purple Skeleton',
    category: 'theme',
    patterns: [/\bpurple\b/, /\bviolet\b/],
    action: { type: 'SET_THEME', theme: 'purple' },
  },
  {
    id: 'theme-pink',
    label: 'Pink Skeleton',
    category: 'theme',
    patterns: [/\bpink\b/, /\bmagenta\b/],
    action: { type: 'SET_THEME', theme: 'pink' },
  },
  {
    id: 'theme-cyan',
    label: 'Cyan Skeleton',
    category: 'theme',
    patterns: [/\bcyan\b/, /\baqua\b/, /\bturquoise\b/],
    action: { type: 'SET_THEME', theme: 'cyan' },
  },
  {
    id: 'theme-white',
    label: 'White Skeleton',
    category: 'theme',
    patterns: [/\bwhite\b/, /\bsilver\b/],
    action: { type: 'SET_THEME', theme: 'white' },
  },

  // Style & System controls
  {
    id: 'glow-high',
    label: 'Max Glow',
    category: 'style',
    patterns: [/\bmax\s+glow\b/, /\bmore\s+glow\b/, /\bhigh\s+glow\b/],
    action: { type: 'SET_GLOW', level: 'high' },
  },
  {
    id: 'glow-low',
    label: 'Soft Glow',
    category: 'style',
    patterns: [/\bsoft\s+glow\b/, /\blow\s+glow\b/, /\bless\s+glow\b/],
    action: { type: 'SET_GLOW', level: 'low' },
  },
  {
    id: 'glow-cycle',
    label: 'Cycle Glow',
    category: 'style',
    patterns: [/\bglow\b/, /\bbloom\b/],
    action: { type: 'SET_GLOW', level: 'cycle' },
  },
  {
    id: 'thick',
    label: 'Thick Bones',
    category: 'style',
    patterns: [/\bthick(er)?\b/, /\bbig(ger)?\b/, /\bbold\b/],
    action: { type: 'SET_THICKNESS', mode: 'thick' },
  },
  {
    id: 'thin',
    label: 'Thin Bones',
    category: 'style',
    patterns: [/\bthin(ner)?\b/, /\bslim\b/, /\bfine\b/],
    action: { type: 'SET_THICKNESS', mode: 'thin' },
  },
  {
    id: 'landmarks-off',
    label: 'Hide Numbers',
    category: 'style',
    patterns: [/\bhide\s+(points|numbers|landmarks|labels)\b/],
    action: { type: 'TOGGLE_LANDMARKS', value: false },
  },
  {
    id: 'landmarks',
    label: 'Toggle Numbers',
    category: 'style',
    patterns: [/\bpoints\b/, /\blandmarks?\b/, /\bnumbers\b/, /\blabels\b/],
    action: { type: 'TOGGLE_LANDMARKS' },
  },
  {
    id: 'dark-bg',
    label: 'Dark Backdrop',
    category: 'style',
    patterns: [/\bdark(er)?\b/, /\bdim\b/, /\bnight\b/],
    action: { type: 'SET_DIMMING', amount: 0.72 },
  },
  {
    id: 'bright-bg',
    label: 'Bright Camera',
    category: 'style',
    patterns: [/\bbright(er)?\b/, /\bcamera\s+clear\b/, /\bnormal\s+camera\b/],
    action: { type: 'SET_DIMMING', amount: 0.15 },
  },
  {
    id: 'mute',
    label: 'Mute Sound',
    category: 'system',
    patterns: [/\bmute\b/, /\bsilent\b/, /\bsound\s+off\b/],
    action: { type: 'TOGGLE_MUTE', muted: true },
  },
  {
    id: 'unmute',
    label: 'Sound On',
    category: 'system',
    patterns: [/\bunmute\b/, /\bsound\s+on\b/, /\baudio\s+on\b/],
    action: { type: 'TOGGLE_MUTE', muted: false },
  },
  {
    id: 'mirror',
    label: 'Flip Mirror',
    category: 'system',
    patterns: [/\bmirror\b/, /\bflip\b/],
    action: { type: 'TOGGLE_MIRROR' },
  },
];

export function parseVoiceCommand(transcript: string): ParsedCommand | null {
  const normalized = transcript.trim().toLowerCase();
  if (!normalized) return null;

  for (const rule of COMMAND_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(normalized))) {
      return {
        id: rule.id,
        label: rule.label,
        category: rule.category,
        action: rule.action,
        rawTranscript: transcript.trim(),
      };
    }
  }

  return null;
}

export interface QuickCommandChip {
  phrase: string;
  label: string;
  category: CommandCategory;
}

export const QUICK_COMMAND_CHIPS: QuickCommandChip[] = [
  { phrase: 'fireworks', label: 'Fireworks', category: 'effect' },
  { phrase: 'shockwave', label: 'Shockwave', category: 'effect' },
  { phrase: 'lightning', label: 'Lightning', category: 'effect' },
  { phrase: 'trail', label: 'Air Trail', category: 'effect' },
  { phrase: 'clear', label: 'Clear', category: 'effect' },
  { phrase: 'landmarks', label: 'Numbers', category: 'style' },
  { phrase: 'dark', label: 'Dark Mode', category: 'style' },
  { phrase: 'bright', label: 'Bright Cam', category: 'style' },
  { phrase: 'reset', label: 'Reset', category: 'system' },
];
