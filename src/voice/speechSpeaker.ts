export interface VoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
}

export interface SpeakOptions {
  voiceURI?: string;
  rate?: number;
  pitch?: number;
  interrupt?: boolean;
}

export class SpeechSpeaker {
  public readonly isSupported: boolean;
  private voices: SpeechSynthesisVoice[] = [];
  private listeners = new Set<(voices: VoiceOption[]) => void>();
  private boundVoicesChanged: (() => void) | null = null;

  constructor() {
    this.isSupported =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';

    if (this.isSupported) {
      this.refreshVoices();
      this.boundVoicesChanged = () => this.refreshVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', this.boundVoicesChanged);
    }
  }

  public getVoices(): VoiceOption[] {
    return this.voices.map((v) => ({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
    }));
  }

  public subscribeVoices(listener: (voices: VoiceOption[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.getVoices());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public speak(text: string, options: SpeakOptions = {}): void {
    if (!this.isSupported) return;
    const trimmed = text.trim();
    if (!trimmed) return;

    const synth = window.speechSynthesis;
    if (options.interrupt !== false) {
      synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.lang = 'en-US';
    utterance.rate = options.rate ?? 1.05;
    utterance.pitch = options.pitch ?? 1.0;

    if (options.voiceURI) {
      const selected = this.voices.find((v) => v.voiceURI === options.voiceURI);
      if (selected) {
        utterance.voice = selected;
        utterance.lang = selected.lang;
      }
    } else if (this.voices.length > 0) {
      const defaultEn = this.voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (defaultEn) {
        utterance.voice = defaultEn;
      }
    }

    synth.speak(utterance);
  }

  public speakSentence(words: string[], options: SpeakOptions = {}): void {
    const sentence = words
      .map((w) => w.trim())
      .filter(Boolean)
      .join(' ');
    if (!sentence) return;
    this.speak(sentence, { ...options, interrupt: true });
  }

  public stop(): void {
    if (!this.isSupported) return;
    window.speechSynthesis.cancel();
  }

  public dispose(): void {
    if (this.isSupported && this.boundVoicesChanged) {
      window.speechSynthesis.removeEventListener?.('voiceschanged', this.boundVoicesChanged);
    }
    this.listeners.clear();
  }

  private refreshVoices(): void {
    if (!this.isSupported) return;
    const all = window.speechSynthesis.getVoices();
    // Prioritize English voices at the top for quick selection
    this.voices = [...all].sort((a, b) => {
      const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
      const bEn = b.lang.toLowerCase().startsWith('en') ? 0 : 1;
      if (aEn !== bEn) return aEn - bEn;
      return a.name.localeCompare(b.name);
    });

    const mapped = this.getVoices();
    for (const listener of this.listeners) {
      listener(mapped);
    }
  }
}
