import { useCallback, useEffect, useRef, useState } from 'react';
import { SoundSynth } from './audio/soundSynth';
import { parseVoiceCommand, type ParsedCommand } from './commands/commandParser';
import { SKELETON_THEMES, type ThemeId } from './commands/themes';
import {
  HudOverlay,
  type CommandHistoryEntry,
  type VisualConfig,
} from './components/HudOverlay';
import { StartScreen } from './components/StartScreen';
import { EffectsEngine } from './render/effectsEngine';
import { computeCoverMapping, projectPoint } from './render/projection';
import { renderHandSkeleton } from './render/skeletonRenderer';
import { PinchDetector } from './vision/gestureDetector';
import { HandTracker } from './vision/handTracker';
import type { Point2D, TrackedHand } from './vision/types';
import { SpeechController, type SpeechStatus } from './voice/speechController';

const DEFAULT_CONFIG: VisualConfig = {
  themeId: 'rainbow',
  glowLevel: 'medium',
  thickness: 'normal',
  showLandmarkNumbers: false,
  lightningEnabled: false,
  trailEnabled: false,
  dimming: 0.28,
  mirrored: true,
};

export function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const trackerRef = useRef<HandTracker | null>(null);
  const pinchDetectorRef = useRef<PinchDetector>(new PinchDetector());
  const effectsRef = useRef<EffectsEngine>(new EffectsEngine());
  const soundRef = useRef<SoundSynth>(new SoundSynth());
  const speechRef = useRef<SpeechController | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [config, setConfig] = useState<VisualConfig>(DEFAULT_CONFIG);
  const configRef = useRef<VisualConfig>(DEFAULT_CONFIG);

  const [muted, setMuted] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [fps, setFps] = useState(0);
  const [handCount, setHandCount] = useState(0);
  const [isPalmOpen, setIsPalmOpen] = useState(false);
  const [isPinching, setIsPinching] = useState(false);

  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>('idle');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [toast, setToast] = useState<{ text: string; matched: boolean } | null>(null);
  const [history, setHistory] = useState<CommandHistoryEntry[]>([]);

  const toastTimerRef = useRef<number | null>(null);
  const historySeqRef = useRef(1);
  const lastActionPointRef = useRef<Point2D | null>(null);
  const lastHandsRef = useRef<TrackedHand[]>([]);
  const spaceHeldRef = useRef(false);
  const pinchVoiceGateRef = useRef(false);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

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
            if (!next) soundRef.current.playCommandSuccess();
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

  // Initialize SpeechController once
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
          showToast('Microphone permission denied — allow mic for voice commands', false);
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
    const shouldListen = pinchVoiceGateRef.current || spaceHeldRef.current;
    if (shouldListen) {
      speechRef.current?.startListening();
    } else {
      speechRef.current?.stopListening();
    }
  }, []);

  // Keyboard fallback: Hold Spacebar for Push-to-Talk
  useEffect(() => {
    if (!started) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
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

      const pinchUpdate = pinchDetectorRef.current.update(hands, nowMs);

      // Update React status badges only when values change
      setHandCount((prev) => (prev === hands.length ? prev : hands.length));
      const anyPalmOpen = pinchUpdate.poses.some((p) => p.isPalmOpen);
      setIsPalmOpen((prev) => (prev === anyPalmOpen ? prev : anyPalmOpen));
      setIsPinching((prev) =>
        prev === pinchUpdate.isPhysicallyPinching ? prev : pinchUpdate.isPhysicallyPinching
      );

      // Pinch-to-Talk triggers
      if (pinchUpdate.voiceGateStarted) {
        pinchVoiceGateRef.current = true;
        soundRef.current.playPinchStart();
        syncSpeechGate();
      } else if (pinchUpdate.voiceGateEnded) {
        pinchVoiceGateRef.current = false;
        soundRef.current.playPinchRelease();
        syncSpeechGate();
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        const viewW = window.innerWidth;
        const viewH = window.innerHeight;
        ctx.clearRect(0, 0, viewW, viewH);

        const cfg = configRef.current;
        const theme = SKELETON_THEMES[cfg.themeId];
        const mapping = computeCoverMapping(
          video.videoWidth || 1280,
          video.videoHeight || 720,
          viewW,
          viewH
        );

        const projectedHands: Point2D[][] = hands.map((hand) =>
          hand.landmarks.map((lm) => projectPoint(lm, mapping, cfg.mirrored))
        );

        // Save primary hand anchor in canvas coordinates for voice FX origin
        const anchorNorm = pinchUpdate.primaryPinchPoint ?? pinchUpdate.primaryPalmCenter;
        if (anchorNorm) {
          lastActionPointRef.current = projectPoint(anchorNorm, mapping, cfg.mirrored);
        }

        // Draw trails, lightning, shockwaves, and particles
        effectsRef.current.updateAndRender(ctx, projectedHands, theme, {
          lightningEnabled: cfg.lightningEnabled,
          trailEnabled: cfg.trailEnabled,
          dtSeconds,
        });

        // Draw glowing colored hand skeletons
        projectedHands.forEach((pts, idx) => {
          const pose = pinchUpdate.poses[idx];
          if (!pose) return;
          renderHandSkeleton(ctx, pts, pose, {
            theme,
            glowLevel: cfg.glowLevel,
            thickness: cfg.thickness,
            showLandmarkNumbers: cfg.showLandmarkNumbers,
            isVoiceActive: pinchUpdate.isVoiceGateActive || spaceHeldRef.current,
            nowMs,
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
  }, [started, syncSpeechGate]);

  // Cleanup hardware & tracker on unmount
  useEffect(() => {
    return () => {
      trackerRef.current?.dispose();
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current.setMuted(next);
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
          fps={fps}
          handCount={handCount}
          isPalmOpen={isPalmOpen}
          isPinching={isPinching}
          speechStatus={speechStatus}
          speechSupported={speechSupported}
          interimTranscript={interimTranscript}
          toast={toast}
          muted={muted}
          drawerOpen={drawerOpen}
          config={config}
          history={history}
          onToggleMute={handleToggleMute}
          onToggleDrawer={() => setDrawerOpen((v) => !v)}
          onSelectTheme={handleSelectTheme}
          onRunPhrase={handleRunPhrase}
          onUpdateConfig={handleUpdateConfig}
        />
      )}
    </div>
  );
}
