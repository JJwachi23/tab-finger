import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundSynth } from './audio/soundSynth';
import { parseVoiceCommand, type ParsedCommand } from './commands/commandParser';
import { SKELETON_THEMES, type ThemeId } from './commands/themes';
import {
  HudOverlay,
  type AppMode,
  type CommandHistoryEntry,
  type TtsConfig,
  type VisualConfig,
} from './components/HudOverlay';
import { StartScreen } from './components/StartScreen';
import { EffectsEngine } from './render/effectsEngine';
import { computeCoverMapping, projectPoint } from './render/projection';
import { renderHandSkeleton } from './render/skeletonRenderer';
import {
  MultiFingerTapDetector,
  type FingerSlotId,
} from './vision/fingerTapDetector';
import { PinchDetector } from './vision/gestureDetector';
import { HandTracker } from './vision/handTracker';
import type { Point2D, TrackedHand } from './vision/types';
import {
  getHandFingerLabels,
  loadFingerWordMap,
  saveFingerWordMap,
  type FingerWordMap,
} from './voice/fingerWordMappings';
import { SpeechController, type SpeechStatus } from './voice/speechController';
import { SpeechSpeaker, type VoiceOption } from './voice/speechSpeaker';

const DEFAULT_CONFIG: VisualConfig = {
  themeId: 'rainbow',
  glowLevel: 'medium',
  thickness: 'normal',
  showLandmarkNumbers: false,
  showFingerLabels: true,
  lightningEnabled: false,
  trailEnabled: false,
  dimming: 0.28,
  mirrored: true,
};

const DEFAULT_TTS_CONFIG: TtsConfig = {
  voiceURI: '',
  rate: 1.05,
  pitch: 1.0,
  interrupt: true,
};

export function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const trackerRef = useRef<HandTracker | null>(null);
  const pinchDetectorRef = useRef<PinchDetector>(new PinchDetector());
  const tapDetectorRef = useRef<MultiFingerTapDetector>(new MultiFingerTapDetector());
  const effectsRef = useRef<EffectsEngine>(new EffectsEngine());
  const soundRef = useRef<SoundSynth>(new SoundSynth());
  const speakerRef = useRef<SpeechSpeaker>(new SpeechSpeaker());
  const speechRef = useRef<SpeechController | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [mode, setMode] = useState<AppMode>('tap-speak');
  const modeRef = useRef<AppMode>('tap-speak');

  const [config, setConfig] = useState<VisualConfig>(DEFAULT_CONFIG);
  const configRef = useRef<VisualConfig>(DEFAULT_CONFIG);

  const [wordMap, setWordMap] = useState<FingerWordMap>(() => loadFingerWordMap());
  const wordMapRef = useRef<FingerWordMap>(wordMap);

  const [ttsConfig, setTtsConfig] = useState<TtsConfig>(DEFAULT_TTS_CONFIG);
  const ttsConfigRef = useRef<TtsConfig>(DEFAULT_TTS_CONFIG);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [sentenceWords, setSentenceWords] = useState<string[]>([]);

  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [fps, setFps] = useState(0);
  const [handCount, setHandCount] = useState(0);
  const [isPalmOpen, setIsPalmOpen] = useState(false);
  const [isPinching, setIsPinching] = useState(false);
  const [activeSlots, setActiveSlots] = useState<FingerSlotId[]>([]);
  const [lastTappedSlot, setLastTappedSlot] = useState<FingerSlotId | null>(null);

  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>('idle');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [toast, setToast] = useState<{ text: string; matched: boolean } | null>(null);
  const [history, setHistory] = useState<CommandHistoryEntry[]>([]);

  const toastTimerRef = useRef<number | null>(null);
  const tapHighlightTimerRef = useRef<number | null>(null);
  const historySeqRef = useRef(1);
  const lastActionPointRef = useRef<Point2D | null>(null);
  const lastHandsRef = useRef<TrackedHand[]>([]);
  const spaceHeldRef = useRef(false);
  const pinchVoiceGateRef = useRef(false);
  const activeSlotsKeyRef = useRef('');

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    wordMapRef.current = wordMap;
    saveFingerWordMap(wordMap);
  }, [wordMap]);

  useEffect(() => {
    ttsConfigRef.current = ttsConfig;
  }, [ttsConfig]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    const speaker = speakerRef.current;
    const unsub = speaker.subscribeVoices(setVoices);
    return () => {
      unsub();
      speaker.dispose();
    };
  }, []);

  const showToast = useCallback((text: string, matched: boolean) => {
    setToast({ text, matched });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  const getEffectOrigin = useCallback((): Point2D => {
    if (lastActionPointRef.current) {
      return lastActionPointRef.current;
    }
    const canvas = canvasRef.current;
    return {
      x: (canvas?.clientWidth ?? window.innerWidth) / 2,
      y: (canvas?.clientHeight ?? window.innerHeight) / 2,
    };
  }, []);

  const triggerSlotSpeech = useCallback(
    (slotId: FingerSlotId, origin: Point2D) => {
      const word = (wordMapRef.current[slotId] ?? '').trim();
      if (!word) return;

      const finger = slotId.split('-')[1] as 'index' | 'middle' | 'ring' | 'pinky';
      const theme = SKELETON_THEMES[configRef.current.themeId];
      const color = theme.fingers[finger] ?? theme.pinchColor;

      if (!mutedRef.current) {
        speakerRef.current.speak(word, ttsConfigRef.current);
      }

      effectsRef.current.spawnFloatingWord(origin, word, color);
      effectsRef.current.spawnSparkle(origin, [color, '#ffffff'], 22);

      setSentenceWords((prev) => [...prev.slice(-13), word]);
      setLastTappedSlot(slotId);
      if (tapHighlightTimerRef.current !== null) {
        window.clearTimeout(tapHighlightTimerRef.current);
      }
      tapHighlightTimerRef.current = window.setTimeout(() => {
        setLastTappedSlot(null);
      }, 420);
    },
    []
  );

  const executeParsedCommand = useCallback(
    (cmd: ParsedCommand) => {
      const origin = getEffectOrigin();
      const currentTheme = SKELETON_THEMES[configRef.current.themeId];
      const action = cmd.action;

      switch (action.type) {
        case 'SET_THEME': {
          const nextTheme = SKELETON_THEMES[action.theme];
          setConfig((prev) => ({ ...prev, themeId: action.theme }));
          effectsRef.current.spawnSparkle(origin, nextTheme.particleColors, 26);
          soundRef.current.playCommandSuccess();
          break;
        }
        case 'TRIGGER_EFFECT': {
          if (action.effect === 'fireworks') {
            effectsRef.current.spawnFireworks(origin, currentTheme.particleColors, 95);
            soundRef.current.playFireworks();
          } else if (action.effect === 'shockwave') {
            effectsRef.current.spawnShockwave(origin, currentTheme.particleColors);
            soundRef.current.playShockwave();
          }
          break;
        }
        case 'TOGGLE_EFFECT': {
          if (action.effect === 'lightning') {
            setConfig((prev) => {
              const next = action.value ?? !prev.lightningEnabled;
              if (next) soundRef.current.playLightning();
              else soundRef.current.playCommandSuccess();
              return { ...prev, lightningEnabled: next };
            });
          } else if (action.effect === 'trail') {
            setConfig((prev) => {
              const next = action.value ?? !prev.trailEnabled;
              soundRef.current.playCommandSuccess();
              return { ...prev, trailEnabled: next };
            });
          }
          break;
        }
        case 'CLEAR_EFFECTS': {
          effectsRef.current.clear();
          soundRef.current.playCommandSuccess();
          break;
        }
        case 'SET_GLOW': {
          setConfig((prev) => {
            if (action.level !== 'cycle') {
              return { ...prev, glowLevel: action.level };
            }
            const order: Array<VisualConfig['glowLevel']> = ['low', 'medium', 'high'];
            const next = order[(order.indexOf(prev.glowLevel) + 1) % order.length];
            return { ...prev, glowLevel: next };
          });
          soundRef.current.playCommandSuccess();
          break;
        }
        case 'SET_THICKNESS': {
          setConfig((prev) => ({ ...prev, thickness: action.mode }));
          soundRef.current.playCommandSuccess();
          break;
        }
        case 'TOGGLE_LANDMARKS': {
          setConfig((prev) => ({
            ...prev,
            showLandmarkNumbers: action.value ?? !prev.showLandmarkNumbers,
          }));
          soundRef.current.playCommandSuccess();
          break;
        }
        case 'SET_DIMMING': {
          setConfig((prev) => ({ ...prev, dimming: action.amount }));
          soundRef.current.playCommandSuccess();
          break;
        }
        case 'TOGGLE_MUTE': {
          setMuted((prev) => {
            const next = action.muted ?? !prev;
            soundRef.current.setMuted(next);
            if (next) speakerRef.current.stop();
            else soundRef.current.playCommandSuccess();
            return next;
          });
          break;
        }
        case 'TOGGLE_MIRROR': {
          setConfig((prev) => ({ ...prev, mirrored: !prev.mirrored }));
          soundRef.current.playCommandSuccess();
          break;
        }
        case 'RESET': {
          setConfig(DEFAULT_CONFIG);
          effectsRef.current.clear();
          soundRef.current.playCommandSuccess();
          break;
        }
      }

      showToast(`✓ ${cmd.label}`, true);
      setHistory((prev) => [
        {
          id: historySeqRef.current++,
          label: cmd.label,
          rawTranscript: cmd.rawTranscript,
          matched: true,
        },
        ...prev.slice(0, 5),
      ]);
    },
    [getEffectOrigin, showToast]
  );

  const handleTranscript = useCallback(
    (transcript: string) => {
      setInterimTranscript('');
      const parsed = parseVoiceCommand(transcript);
      if (parsed) {
        executeParsedCommand(parsed);
      } else {
        soundRef.current.playCommandUnknown();
        showToast(`? "${transcript}" — try "fireworks", "cyberpunk", or "lightning"`, false);
      }
    },
    [executeParsedCommand, showToast]
  );

  // Initialize SpeechController once (used in Voice FX mode)
  useEffect(() => {
    const controller = new SpeechController({
      onStatusChange: (status) => {
        setSpeechStatus(status);
        if (status !== 'listening') {
          setInterimTranscript('');
        }
      },
      onInterim: (text) => {
        setInterimTranscript(text);
      },
      onFinalResult: (text) => {
        handleTranscript(text);
      },
      onError: (err) => {
        if (err === 'not-allowed') {
          showToast('Microphone permission denied — allow mic for Voice FX commands', false);
        }
      },
    });

    speechRef.current = controller;
    setSpeechSupported(controller.isSupported);

    return () => {
      controller.dispose();
      speechRef.current = null;
    };
  }, [handleTranscript, showToast]);

  const syncSpeechGate = useCallback(() => {
    if (modeRef.current !== 'voice-fx') {
      speechRef.current?.stopListening();
      return;
    }
    const shouldListen = pinchVoiceGateRef.current || spaceHeldRef.current;
    if (shouldListen) {
      speechRef.current?.startListening();
    } else {
      speechRef.current?.stopListening();
    }
  }, []);

  const handleChangeMode = useCallback(
    (nextMode: AppMode) => {
      if (nextMode === modeRef.current) return;
      setMode(nextMode);
      modeRef.current = nextMode;

      // Cleanly isolate mic vs TTS when switching modes
      if (nextMode === 'tap-speak') {
        pinchVoiceGateRef.current = false;
        spaceHeldRef.current = false;
        pinchDetectorRef.current.reset();
        speechRef.current?.stopListening();
        setIsPinching(false);
        showToast('Switched to Tap-to-Speak mode', true);
      } else {
        speakerRef.current.stop();
        tapDetectorRef.current.reset();
        setActiveSlots([]);
        activeSlotsKeyRef.current = '';
        showToast('Switched to Voice FX mode', true);
      }
    },
    [showToast]
  );

  // Keyboard fallback: Hold Spacebar for Push-to-Talk in Voice FX mode
  useEffect(() => {
    if (!started) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || modeRef.current !== 'voice-fx') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return;
      e.preventDefault();
      if (!spaceHeldRef.current) {
        spaceHeldRef.current = true;
        soundRef.current.playPinchStart();
        syncSpeechGate();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (spaceHeldRef.current) {
        spaceHeldRef.current = false;
        soundRef.current.playPinchRelease();
        syncSpeechGate();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [started, syncSpeechGate]);

  const handleStart = async () => {
    setLoading(true);
    setStartError(null);
    soundRef.current.unlock();

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access (getUserMedia) is not supported in this browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
        audio: false,
      });
      streamRef.current = stream;

      const tracker = new HandTracker();
      await tracker.init();
      trackerRef.current = tracker;

      setStarted(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not start camera or hand tracker. Check browser permissions.';
      setStartError(msg);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    } finally {
      setLoading(false);
    }
  };

  // Bind MediaStream to <video> and run the 60fps tracking + rendering loop
  useEffect(() => {
    if (!started) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const stream = streamRef.current;
    if (!video || !canvas || !stream) return;

    video.srcObject = stream;
    void video.play();

    let rafId = 0;
    let lastFrameTime = performance.now();
    let fpsFrames = 0;
    let fpsSampleStart = lastFrameTime;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const loop = (nowMs: number) => {
      const dtSeconds = Math.max(0.001, (nowMs - lastFrameTime) / 1000);
      lastFrameTime = nowMs;

      fpsFrames++;
      if (nowMs - fpsSampleStart >= 500) {
        setFps(Math.round((fpsFrames * 1000) / (nowMs - fpsSampleStart)));
        fpsFrames = 0;
        fpsSampleStart = nowMs;
      }

      const detected = trackerRef.current?.detect(video, nowMs);
      if (detected !== null && detected !== undefined) {
        lastHandsRef.current = detected;
      }
      const hands = lastHandsRef.current;
      const cfg = configRef.current;
      const activeMode = modeRef.current;

      const pinchUpdate = pinchDetectorRef.current.update(hands, nowMs);
      const tapUpdate =
        activeMode === 'tap-speak'
          ? tapDetectorRef.current.update(hands, nowMs, cfg.mirrored)
          : null;

      // Update React status badges only when values change
      setHandCount((prev) => (prev === hands.length ? prev : hands.length));
      const anyPalmOpen = pinchUpdate.poses.some((p) => p.isPalmOpen);
      setIsPalmOpen((prev) => (prev === anyPalmOpen ? prev : anyPalmOpen));

      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      const mapping = computeCoverMapping(
        video.videoWidth || 1280,
        video.videoHeight || 720,
        viewW,
        viewH
      );

      if (activeMode === 'voice-fx') {
        setIsPinching((prev) =>
          prev === pinchUpdate.isPhysicallyPinching ? prev : pinchUpdate.isPhysicallyPinching
        );

        if (pinchUpdate.voiceGateStarted) {
          pinchVoiceGateRef.current = true;
          soundRef.current.playPinchStart();
          syncSpeechGate();
        } else if (pinchUpdate.voiceGateEnded) {
          pinchVoiceGateRef.current = false;
          soundRef.current.playPinchRelease();
          syncSpeechGate();
        }
      } else if (tapUpdate) {
        const nextKey = tapUpdate.activeSlots.join(',');
        if (nextKey !== activeSlotsKeyRef.current) {
          activeSlotsKeyRef.current = nextKey;
          setActiveSlots(tapUpdate.activeSlots);
        }

        for (const ev of tapUpdate.triggeredEvents) {
          const canvasOrigin = projectPoint(ev.midpoint, mapping, cfg.mirrored);
          triggerSlotSpeech(ev.slotId, canvasOrigin);
        }
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, viewW, viewH);

        const theme = SKELETON_THEMES[cfg.themeId];
        const projectedHands: Point2D[][] = hands.map((hand) =>
          hand.landmarks.map((lm) => projectPoint(lm, mapping, cfg.mirrored))
        );

        const anchorNorm = pinchUpdate.primaryPinchPoint ?? pinchUpdate.primaryPalmCenter;
        if (anchorNorm) {
          lastActionPointRef.current = projectPoint(anchorNorm, mapping, cfg.mirrored);
        }

        // Draw trails, lightning, shockwaves, particles, and floating spoken words
        effectsRef.current.updateAndRender(ctx, projectedHands, theme, {
          lightningEnabled: cfg.lightningEnabled,
          trailEnabled: cfg.trailEnabled,
          dtSeconds,
        });

        // Draw glowing colored hand skeletons
        projectedHands.forEach((pts, idx) => {
          const pose = pinchUpdate.poses[idx];
          if (!pose) return;
          const handSide = tapUpdate?.handSides[idx];
          const fingerLabels =
            activeMode === 'tap-speak' && handSide
              ? getHandFingerLabels(wordMapRef.current, handSide)
              : undefined;

          renderHandSkeleton(ctx, pts, pose, {
            theme,
            glowLevel: cfg.glowLevel,
            thickness: cfg.thickness,
            showLandmarkNumbers: cfg.showLandmarkNumbers,
            isVoiceActive: pinchUpdate.isVoiceGateActive || spaceHeldRef.current,
            nowMs,
            mode: activeMode,
            handSide,
            fingerLabels,
            activeTapFinger: tapUpdate?.activeFingerPerHand[idx] ?? null,
            showFingerLabels: cfg.showFingerLabels,
          });
        });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [started, syncSpeechGate, triggerSlotSpeech]);

  // Cleanup hardware & timers on unmount
  useEffect(() => {
    return () => {
      trackerRef.current?.dispose();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      speakerRef.current.stop();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (tapHighlightTimerRef.current !== null) {
        window.clearTimeout(tapHighlightTimerRef.current);
      }
    };
  }, []);

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current.setMuted(next);
      if (next) speakerRef.current.stop();
      return next;
    });
  };

  const handleSelectTheme = (themeId: ThemeId) => {
    soundRef.current.unlock();
    const parsed = parseVoiceCommand(themeId);
    if (parsed) {
      executeParsedCommand(parsed);
    }
  };

  const handleRunPhrase = (phrase: string) => {
    soundRef.current.unlock();
    const parsed = parseVoiceCommand(phrase);
    if (parsed) {
      executeParsedCommand(parsed);
    }
  };

  const handleUpdateConfig = (patch: Partial<VisualConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateWord = (slotId: FingerSlotId, word: string) => {
    setWordMap((prev) => ({ ...prev, [slotId]: word }));
  };

  const handleApplyPreset = (words: FingerWordMap) => {
    setWordMap({ ...words });
    showToast('Applied word preset', true);
  };

  const handleTestSlot = (slotId: FingerSlotId) => {
    soundRef.current.unlock();
    triggerSlotSpeech(slotId, getEffectOrigin());
  };

  const handleUpdateTts = (patch: Partial<TtsConfig>) => {
    setTtsConfig((prev) => ({ ...prev, ...patch }));
  };

  const handleSpeakSentence = () => {
    soundRef.current.unlock();
    if (!mutedRef.current) {
      speakerRef.current.speakSentence(sentenceWords, ttsConfigRef.current);
    }
  };

  const handleClearSentence = () => {
    speakerRef.current.stop();
    setSentenceWords([]);
  };

  return (
    <div className="app-root">
      {!started && (
        <StartScreen
          loading={loading}
          error={startError}
          speechSupported={speechSupported}
          onStart={handleStart}
        />
      )}

      <video
        ref={videoRef}
        className={`camera-video ${config.mirrored ? 'mirrored' : ''}`}
        playsInline
        muted
      />

      <div className="backdrop-dimmer" style={{ opacity: started ? config.dimming : 0 }} />

      <canvas ref={canvasRef} className="overlay-canvas" />

      {started && (
        <HudOverlay
          mode={mode}
          fps={fps}
          handCount={handCount}
          isPalmOpen={isPalmOpen}
          isPinching={isPinching}
          activeSlots={activeSlots}
          lastTappedSlot={lastTappedSlot}
          speechStatus={speechStatus}
          speechSupported={speechSupported}
          ttsSupported={speakerRef.current.isSupported}
          interimTranscript={interimTranscript}
          toast={toast}
          muted={muted}
          drawerOpen={drawerOpen}
          config={config}
          wordMap={wordMap}
          ttsConfig={ttsConfig}
          voices={voices}
          sentenceWords={sentenceWords}
          history={history}
          onChangeMode={handleChangeMode}
          onToggleMute={handleToggleMute}
          onToggleDrawer={() => setDrawerOpen((v) => !v)}
          onSelectTheme={handleSelectTheme}
          onRunPhrase={handleRunPhrase}
          onUpdateConfig={handleUpdateConfig}
          onUpdateWord={handleUpdateWord}
          onApplyPreset={handleApplyPreset}
          onTestSlot={handleTestSlot}
          onUpdateTts={handleUpdateTts}
          onSpeakSentence={handleSpeakSentence}
          onClearSentence={handleClearSentence}
        />
      )}
    </div>
  );
}
