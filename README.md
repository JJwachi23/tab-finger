# Tap Finger — Hand Skeleton, Tap-to-Speak & Voice FX

Real-time webcam hand tracking with a customizable multi-color neon skeleton overlay, **8-finger Tap-to-Speak (TTS)** across Left & Right hands, and **Pinch-to-Talk Voice FX** commands.

## Quick Start

```bash
cd tap-finger
npm install
npm run setup:assets
npm run dev
```

Open **http://localhost:5173** in **Google Chrome** or **Microsoft Edge**, click **Enable Camera & Start**, and allow camera & microphone permissions.

## Modes

Switch anytime using the **Mode Switch** in the top HUD bar:

### 1. Tap-to-Speak Mode (Default)
- Tracks both **Right (R)** and **Left (L)** hands with floating word labels above each fingertip.
- Tap your **Thumb** to **Index, Middle, Ring, or Pinky** to speak that slot's word aloud via Web Speech Synthesis (TTS):
  - Default **Right Hand**: Index = `"I"`, Middle = `"love"`, Ring = `"this"`, Pinky = `"project"`
  - Default **Left Hand**: Index = `"Hello"`, Middle = `"we"`, Ring = `"can"`, Pinky = `"build"`
- Edit all 8 slots directly in the Controls drawer (saved automatically in `localStorage`), switch between built-in **Word Presets** (*Sentence*, *Quick Replies*, *1 to 8*, *Do Re Mi*), customize **Voice / Speed / Pitch**, and replay your tapped words from the bottom **Sentence Bar**.

### 2. Voice FX Mode
- Pinch **Thumb + Index** (or hold **Spacebar**) and speak an English command, then release:
  - **Themes & Colors**: `rainbow`, `cyberpunk`, `neon`, `fire`, `ice`, `matrix`, `gold`, `red`, `blue`, `green`, `purple`, `pink`, `cyan`, `white`
  - **Visual FX**: `fireworks`, `shockwave`, `lightning`, `stop lightning`, `trail` / `draw`, `stop trail`, `clear`
  - **Style & Controls**: `glow`, `max glow`, `soft glow`, `thick`, `thin`, `landmarks` / `numbers`, `dark`, `bright`, `mirror`, `mute`, `sound on`, `reset`

## Scripts

- `npm run dev` — Start Vite dev server
- `npm run build` — Type-check & build for production
- `npm test -- --run` — Run Vitest unit tests
- `npm run setup:assets` — Copy MediaPipe WASM runtime & download `hand_landmarker.task` locally
