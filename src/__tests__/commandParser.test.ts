import { describe, expect, it } from 'vitest';
import { parseVoiceCommand } from '../commands/commandParser';

describe('commandParser', () => {
  it('parses theme and solid color commands from natural spoken phrases', () => {
    expect(parseVoiceCommand('cyberpunk')?.action).toEqual({
      type: 'SET_THEME',
      theme: 'cyberpunk',
    });
    expect(parseVoiceCommand('change color to neon')?.action).toEqual({
      type: 'SET_THEME',
      theme: 'cyberpunk',
    });
    expect(parseVoiceCommand('make it rainbow please')?.action).toEqual({
      type: 'SET_THEME',
      theme: 'rainbow',
    });
    expect(parseVoiceCommand('switch to ice mode')?.action).toEqual({
      type: 'SET_THEME',
      theme: 'ice',
    });
    expect(parseVoiceCommand('matrix')?.action).toEqual({
      type: 'SET_THEME',
      theme: 'matrix',
    });
    expect(parseVoiceCommand('turn red')?.action).toEqual({
      type: 'SET_THEME',
      theme: 'red',
    });
  });

  it('prioritizes fireworks over fire and parses visual effect commands', () => {
    expect(parseVoiceCommand('launch fireworks')?.action).toEqual({
      type: 'TRIGGER_EFFECT',
      effect: 'fireworks',
    });
    expect(parseVoiceCommand('fire')?.action).toEqual({
      type: 'SET_THEME',
      theme: 'fire',
    });
    expect(parseVoiceCommand('shockwave')?.action).toEqual({
      type: 'TRIGGER_EFFECT',
      effect: 'shockwave',
    });
    expect(parseVoiceCommand('turn on lightning')?.action).toEqual({
      type: 'TOGGLE_EFFECT',
      effect: 'lightning',
    });
    expect(parseVoiceCommand('stop lightning')?.action).toEqual({
      type: 'TOGGLE_EFFECT',
      effect: 'lightning',
      value: false,
    });
    expect(parseVoiceCommand('paint in the air')?.action).toEqual({
      type: 'TOGGLE_EFFECT',
      effect: 'trail',
    });
    expect(parseVoiceCommand('clear screen')?.action).toEqual({
      type: 'CLEAR_EFFECTS',
    });
  });

  it('parses style and system commands cleanly', () => {
    expect(parseVoiceCommand('make bones thicker')?.action).toEqual({
      type: 'SET_THICKNESS',
      mode: 'thick',
    });
    expect(parseVoiceCommand('show landmarks')?.action).toEqual({
      type: 'TOGGLE_LANDMARKS',
    });
    expect(parseVoiceCommand('reset everything')?.action).toEqual({
      type: 'RESET',
    });
    expect(parseVoiceCommand('mute sound')?.action).toEqual({
      type: 'TOGGLE_MUTE',
      muted: true,
    });
  });

  it('avoids false-positive substring matches and returns null for unknown speech', () => {
    // "nice" and "voice" contain "ice", "colored" contains "red" — must NOT match!
    expect(parseVoiceCommand('nice voice today')).toBeNull();
    expect(parseVoiceCommand('colored pencil')).toBeNull();
    expect(parseVoiceCommand('')).toBeNull();
    expect(parseVoiceCommand('hello how are you doing')).toBeNull();
  });
});
