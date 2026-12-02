# Tap-to-Speak (8-Finger TTS) & Mode Switch Implementation Plan

## Goal Description

Add a **Tap-to-Speak** mode to `tap-finger/` where tapping your **Thumb** against any of the **4 fingers (Index, Middle, Ring, Pinky)** on either your **Left or Right hand** (8 customizable slots total) immediately speaks that finger's assigned word aloud using the browser's built-in **Web Speech Synthesis (TTS)** API — e.g., tapping **Thumb + Index** says **"I"**.

Paired with a top-bar **Mode Switch** cleanly toggling between:
- **Tap-to-Speak Mode**: All 8 finger taps speak customizable words via TTS, trigger floating word popups + sparkles, and build a live sentence bar.
- **Voice FX Mode**: Existing Pinch-to-Talk voice recognition commands (`"cyberpunk"`, `"fireworks"`, `"lightning"`, `"trail"`, etc.) with zero mic/speaker interference.

## Key Modules
1. `src/vision/fingerTapDetector.ts` — 8-slot multi-finger tap detector with anatomical mirror handedness mapping, winner-takes-all finger selection, hysteresis, and cooldown.
2. `src/voice/speechSpeaker.ts` — Browser `window.speechSynthesis` TTS engine with voice picker, rate/pitch sliders, interrupt vs queue mode, and sentence replay.
3. `src/voice/fingerWordMappings.ts` — Default 8-slot mappings (Right Index = `"I"`), built-in preset packs, and `localStorage` persistence.
4. `src/render/skeletonRenderer.ts` & `src/render/effectsEngine.ts` — Palm `L`/`R` badges, live fingertip word tags, tap highlight rings, and floating word pop animations.
5. `src/components/HudOverlay.tsx` & `src/App.tsx` — Top-bar Mode Switch, 8-slot inline editor + test buttons, TTS controls, and live bottom Sentence Bar.
6. `src/__tests__/fingerTapDetector.test.ts` — Unit tests covering all 8 slots, mirror handedness, winner-takes-all, hysteresis, and cooldown.
