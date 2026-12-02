export type SpeechStatus = 'unsupported' | 'idle' | 'listening' | 'error';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface SpeechControllerCallbacks {
  onStatusChange: (status: SpeechStatus) => void;
  onInterim: (transcript: string) => void;
  onFinalResult: (transcript: string) => void;
  onError?: (errorCode: string) => void;
}

export class SpeechController {
  public readonly isSupported: boolean;
  private recognition: SpeechRecognitionLike | null = null;
  private callbacks: SpeechControllerCallbacks;

  private internalState: 'idle' | 'starting' | 'listening' | 'stopping' = 'idle';
  private wantListening = false;
  private sessionFinal = '';
  private sessionInterim = '';
  private sessionEmitted = false;

  constructor(callbacks: SpeechControllerCallbacks) {
    this.callbacks = callbacks;
    const Ctor = getSpeechRecognitionCtor();
    this.isSupported = Ctor !== null;

    if (!Ctor) {
      this.callbacks.onStatusChange('unsupported');
      return;
    }

    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      this.internalState = 'listening';
      this.callbacks.onStatusChange('listening');
      if (!this.wantListening) {
        this.requestStop();
      }
    };

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalChunk += `${text} `;
        } else {
          interimChunk += `${text} `;
        }
      }
      this.sessionFinal = finalChunk.trim();
      this.sessionInterim = interimChunk.trim();
      const combined = `${this.sessionFinal} ${this.sessionInterim}`.trim();
      if (combined) {
        this.callbacks.onInterim(combined);
      }
    };

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      // 'no-speech' and 'aborted' are normal during quick pinches
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        this.callbacks.onError?.(event.error);
        this.callbacks.onStatusChange('error');
      }
    };

    rec.onend = () => {
      this.internalState = 'idle';
      this.flushSessionTranscript();

      if (this.wantListening) {
        // User is still pinching or immediately started another pinch
        this.beginRecognition();
      } else {
        this.callbacks.onStatusChange('idle');
      }
    };

    this.recognition = rec;
    this.callbacks.onStatusChange('idle');
  }

  public startListening(): void {
    if (!this.recognition) return;
    this.wantListening = true;

    if (this.internalState === 'idle') {
      this.beginRecognition();
    }
  }

  public stopListening(): void {
    if (!this.recognition) return;
    this.wantListening = false;

    if (this.internalState === 'listening') {
      this.requestStop();
    }
  }

  public dispose(): void {
    this.wantListening = false;
    if (this.recognition) {
      try {
        this.recognition.abort();
      } catch {
        // Ignore abort errors on cleanup
      }
      this.recognition.onstart = null;
      this.recognition.onend = null;
      this.recognition.onerror = null;
      this.recognition.onresult = null;
    }
  }

  private beginRecognition(): void {
    if (!this.recognition) return;
    this.sessionFinal = '';
    this.sessionInterim = '';
    this.sessionEmitted = false;
    this.internalState = 'starting';
    try {
      this.recognition.start();
    } catch {
      this.internalState = 'idle';
    }
  }

  private requestStop(): void {
    if (!this.recognition) return;
    this.internalState = 'stopping';
    try {
      this.recognition.stop();
    } catch {
      this.internalState = 'idle';
      this.flushSessionTranscript();
      this.callbacks.onStatusChange('idle');
    }
  }

  private flushSessionTranscript(): void {
    if (this.sessionEmitted) return;
    const text = (this.sessionFinal || this.sessionInterim).trim();
    this.sessionFinal = '';
    this.sessionInterim = '';
    if (text) {
      this.sessionEmitted = true;
      this.callbacks.onFinalResult(text);
    }
  }
}
