# Tap Finger — Hand Skeleton Overlay & Pinch-to-Talk Voice FX

Real-time webcam hand tracking with a customizable multi-color neon skeleton overlay and **Pinch-to-Talk** English (`en-US`) voice commands.

## Quick Start

```bash
cd tap-finger
npm install
npm run setup:assets
npm run dev
```

Open **http://localhost:5173** in **Google Chrome** or **Microsoft Edge**, click **Enable Camera & Start**, and allow camera & microphone permissions.

## How to Use

1. **Show your palm** to the camera — a glowing multi-color hand skeleton tracks up to 2 hands in real time.
2. **Pinch Thumb + Index finger together** (or hold **Spacebar**) to start listening.
3. **Speak an English command** while holding the pinch, then release to execute it:
   - **Themes & Colors**: `rainbow`, `cyberpunk`, `neon`, `fire`, `ice`, `matrix`, `gold`, `red`, `blue`, `green`, `purple`, `pink`, `cyan`, `white`
   - **Visual FX**: `fireworks`, `shockwave`, `lightning`, `stop lightning`, `trail` / `draw`, `stop trail`, `clear`
   - **Style & Controls**: `glow`, `max glow`, `soft glow`, `thick`, `thin`, `landmarks` / `numbers`, `dark`, `bright`, `mirror`, `mute`, `sound on`, `reset`

## Scripts

- `npm run dev` — Start Vite dev server
- `npm run build` — Type-check & build for production
- `npm test -- --run` — Run Vitest unit tests
- `npm run setup:assets` — Copy MediaPipe WASM runtime & download `hand_landmarker.task` locally
