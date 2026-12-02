# Hand Skeleton Overlay & Pinch-to-Talk Voice Command App

## Goal Description

Build an interactive, real-time web application in `tap-finger/` that opens the user's webcam, detects hands (up to 2 hands) in real time using MediaPipe's `HandLandmarker`, renders a vibrant, customizable **colored hand skeleton overlay** on an HTML5 Canvas, and lets the user **pinch/tap their fingers (Thumb + Index)** to activate **English (`en-US`) voice commands** ("Pinch-to-Talk") that trigger visual themes, particle bursts, lightning arcs, shockwaves, fingertip drawing trails, and synthesized sound effects.

---

## Key Requirements & Notes

> [!IMPORTANT]
> **Browser Compatibility for Web Speech API**: Native `SpeechRecognition` (`webkitSpeechRecognition`) works best in **Google Chrome** and **Microsoft Edge** (and Safari on macOS with Dictation enabled). Firefox does not natively support Web Speech API. We will include a graceful fallback banner and clickable demo command buttons + Spacebar push-to-talk so the visual playground remains testable in any browser.

> [!NOTE]
> **Camera & Microphone Permissions**: Running on `http://localhost:5173` is treated as a secure context by browsers, allowing webcam and microphone access without HTTPS setup. The MediaPipe WASM runtime will be served locally from `public/wasm/`, and the lightweight `hand_landmarker.task` model (~7.5 MB) will be downloaded once into `public/models/` (with automatic fallback to Google's official MediaPipe CDN if unavailable).

---

## Architecture Overview

```mermaid
flowchart LR
    Cam["Webcam Stream (getUserMedia)"] --> MP["MediaPipe HandLandmarker (WASM/GPU)"]
    MP --> Landmarks["21 Hand Landmarks (per hand)"]
    Landmarks --> Gesture["Pinch & Palm Detector (Normalized + Hysteresis)"]
    Landmarks --> Skeleton["Colored Skeleton Renderer (Canvas 2D)"]
    Gesture -- "Pinch Start / Release" --> Voice["Web Speech API (en-US, Pinch-to-Talk)"]
    Gesture -- "Pinch Ring & Halo" --> Effects["Visual Effects Engine (Particles, Lightning, Trails, Shockwaves)"]
    Voice -- "Interim & Final Transcript" --> Parser["Voice Command Parser"]
    Parser --> State["App Visual State (Theme, Glow, Effects)"]
    Parser --> Audio["Web Audio Synth (Chimes & Effect SFX)"]
    State --> Skeleton
    State --> Effects
    Skeleton --> Canvas["Full-Viewport Interactive Canvas + Sci-Fi HUD"]
    Effects --> Canvas
```

---

## Proposed Structure & Changes

### 1. Project Scaffold & Configuration

Initialize a fast Vite + React + TypeScript application in `tap-finger/`.

- **`package.json`**:
  - Dependencies: `react`, `react-dom`, `@mediapipe/tasks-vision`, `lucide-react`
  - Dev dependencies: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@types/react`, `@types/react-dom`
  - Scripts: `dev`, `build`, `preview`, `test`, `setup:assets` (copies MediaPipe WASM files from `node_modules/@mediapipe/tasks-vision/wasm` into `public/wasm/` so WASM loads reliably offline/locally).
- **`vite.config.ts`**: Standard React Vite config + Vitest configuration.
- **`tsconfig.json`**: Strict TypeScript config targeting ES2022 / DOM.
- **`index.html`**: Clean dark-mode entry page with `Inter` & `JetBrains Mono` fonts for crisp HUD typography.

---

### 2. Hand Tracking & Gesture Detection Engine (`src/vision/`)

- **`src/vision/handTracker.ts`**:
  - Wraps MediaPipe `FilesetResolver` and `HandLandmarker` (`runningMode: "VIDEO"`, `numHands: 2`, GPU delegate with CPU fallback).
  - Loads WASM from `/wasm` and `hand_landmarker.task` from `/models/hand_landmarker.task` (falling back to MediaPipe's official Storage URL if local file is missing).
  - Exposes `initHandTracker()`, `detectHands(video, timestampMs)`, and `dispose()`.
- **`src/vision/gestureDetector.ts`**:
  - Computes scale-invariant distances by normalizing fingertip distances against **palm size** (`distance(wrist #0, middle_mcp #9)`), ensuring reliable detection whether the user's hand is close to or far from the camera.
  - **Palm Open Detection**: Checks finger extension ratios (tip-to-wrist distance vs PIP-to-wrist distance for index, middle, ring, pinky) to recognize an open palm pose.
  - **Pinch-to-Talk State Machine (`PinchDetector`)**:
    - Measures normalized distance between Thumb Tip (`#4`) and Index Tip (`#8`) (with optional tracking for Middle `#12`, Ring `#16`, Pinky `#20` taps for visual feedback).
    - Applies **hysteresis** (`enterThreshold = 0.28`, `exitThreshold = 0.42` relative to palm size) plus a **350ms release grace window** so micro-jitter never drops a voice command mid-sentence and final syllables aren't clipped.
    - Outputs continuous `pinchProgress` (`0..1`), `isPinching` boolean, `pinchMidpoint` `(x, y)`, `activeFinger`, and transition events (`onPinchStart`, `onPinchEnd`).

---

### 3. Voice Recognition & Command Engine (`src/voice/` & `src/commands/`)

- **`src/voice/speechController.ts`**:
  - Wraps `window.SpeechRecognition || window.webkitSpeechRecognition` configured for `lang = 'en-US'`, `interimResults = true`, `continuous = true`.
  - Exposes `startListening()`, `stopListening()` (with graceful flush of final transcript), `isSupported`, and callbacks for `onInterim(text)`, `onFinal(text)`, `onStateChange(status)`, and `onError(err)`.
  - Prevents rapid start/stop race conditions by managing an internal state machine (`idle` -> `starting` -> `listening` -> `stopping`).
- **`src/commands/themes.ts`**:
  - **`rainbow` (Default Multi-Color)**: Distinct vibrant color per finger — Thumb (Coral/Orange), Index (Electric Cyan), Middle (Neon Green), Ring (Vivid Violet), Pinky (Hot Pink), Palm (Sky Blue) + glowing white joints.
  - **`cyberpunk`**: Magenta bones, electric cyan joints, neon yellow pinch aura.
  - **`fire`**: Ember red-to-gold gradient across finger segments.
  - **`ice`**: Frost cyan, glacial white, deep cobalt palm.
  - **`matrix`**: Phosphor emerald green with bright lime landmarks.
  - **`gold`**: Warm metallic amber & sunlit gold.
  - Solid color overrides: **`red`**, **`blue`**, **`green`**, **`purple`**, **`pink`**, **`cyan`**, **`white`**.
- **`src/commands/commandParser.ts`**:
  - Clean, extensible command registry matching natural spoken English phrases (case-insensitive, keyword/synonym matching so both `"fireworks"` and `"launch fireworks"` or `"change to cyberpunk"` work seamlessly):
    - **Theme / Color Commands**: `"rainbow"`, `"cyberpunk"`, `"neon"`, `"fire"`, `"ice"`, `"matrix"`, `"gold"`, `"red"`, `"blue"`, `"green"`, `"purple"`, `"pink"`, `"cyan"`, `"white"`.
    - **Visual Effect Commands**:
      - `"fireworks"` / `"burst"` / `"spark"` / `"boom"` — spawns colorful particle explosion from the hand/pinch point.
      - `"lightning"` / `"electric"` / `"zap"` — toggles/fires crackling electric arcs jumping across all 5 fingertips.
      - `"shockwave"` / `"pulse"` / `"wave"` — emits expanding neon rings from the palm center.
      - `"trail"` / `"paint"` / `"draw"` — toggles persistent glowing fingertip trails in the air.
      - `"clear"` — clears active trails and particles.
    - **Skeleton Style & App Controls**:
      - `"glow"` / `"max glow"` / `"soft glow"` — cycles or sets neon bloom intensity.
      - `"thick"` / `"thin"` — adjusts skeleton bone thickness.
      - `"points"` / `"landmarks"` — toggles landmark index numbers (`0–20`) overlay.
      - `"dark"` / `"dim"` / `"bright"` — adjusts background camera dimming so the skeleton pops.
      - `"mute"` / `"sound on"` — toggles synthesized sound effects.
      - `"reset"` — restores default rainbow skeleton & clears effects.

---

### 4. Canvas Rendering, Effects & Audio (`src/render/` & `src/audio/`)

- **`src/render/skeletonRenderer.ts`**:
  - Renders the 21 MediaPipe hand landmarks and 21 anatomical bone connections on the HTML5 Canvas synced to the video aspect ratio (mirrored by default).
  - Draws translucent **palm mesh fill**, **per-finger colored bones** with layered neon glow, **joint nodes** (larger halos at fingertips), **Pinch-to-Talk Visual Indicator** (tension tether + concentric pulsing "LISTENING" ring), and optional landmark IDs (`0..20`).
- **`src/render/effectsEngine.ts`**:
  - Lightweight 60fps Canvas particle & FX system with delta-time physics: Particle Bursts (`fireworks`), Shockwave Rings (`shockwave`), Fingertip Lightning (`lightning`), and Air Drawing Trails (`trail`).
- **`src/audio/soundSynth.ts`**:
  - Pure Web Audio API synthesizer (no external audio assets): `playPinchStart()`, `playCommandSuccess()`, `playCommandUnknown()`, and `playEffectSfx(effectType)`.

---

### 5. UI & HUD Components (`src/components/` & `src/App.tsx`)

- **`src/App.tsx`**: Coordinates camera lifecycle (`getUserMedia`), `requestAnimationFrame` tracking & render loop, pinch-to-talk speech bridge, keyboard `Space` fallback, and HUD state.
- **`src/components/HudOverlay.tsx`**:
  - **Top Status Bar**: App title, live FPS counter, Hand Status badge (`Palm Open` / `Pinch Active` / `No Hand`), Mic Status badge (`Ready` / `Listening...` / `Unsupported`), Sound mute toggle, and Camera Dimming slider.
  - **Center-Bottom Live Voice Pill**: Appears dynamically when pinching (or holding Space) — shows listening pulse, live interim spoken words, and celebratory command execution toast.
  - **Collapsible Side Drawer (Commands & Style)**: Quick theme swatches, clickable command chips, Pinch-to-Talk instructions, recent command history feed, and visual toggles.
- **`src/components/StartScreen.tsx`**: Launch overlay explaining camera & microphone permissions with "Enable Camera & Start" CTA and error recovery.
- **`src/styles.css`**: Modern dark glassmorphic styling, crisp typography, smooth micro-animations, responsive full-bleed viewport layout.

---

### 6. Automated Unit Tests (`src/__tests__/`)

- **`src/__tests__/gestureDetector.test.ts`**: Palm-size normalization, pinch enter/exit hysteresis & release grace window, open-palm vs closed-fist detection.
- **`src/__tests__/commandParser.test.ts`**: Exact & natural-phrase voice commands + graceful handling of unknown utterances.

---

## Verification Plan

### Automated Tests
```bash
cd /Users/jj/Desktop/for-fun/tap-finger
npm test -- --run
npx tsc --noEmit && npm run build
```

### Manual Verification
1. Run `npm run dev` in `tap-finger/` and open `http://localhost:5173` in **Google Chrome** (or Edge).
2. Click **Enable Camera & Start** and allow camera & microphone permissions.
3. **Skeleton Overlay Check**: Hold up an open palm — verify smooth 60fps multi-color skeleton tracks all 21 joints & bones (and both hands simultaneously).
4. **Pinch-to-Talk Check**: Pinch Thumb + Index finger together — verify glowing listening ring & chime, live interim English text on HUD, and command triggers on release (`"cyberpunk"`, `"fire"`, `"ice"`, `"matrix"`, `"rainbow"`, `"fireworks"`, `"lightning"`, `"shockwave"`, `"trail"`, `"clear"`, `"reset"`).
5. **HUD & Fallback Check**: Test camera dimming slider, landmark IDs toggle, clickable command chips, and Spacebar push-to-talk fallback.
