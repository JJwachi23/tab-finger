import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const wasmSrcDir = path.join(rootDir, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const wasmDestDir = path.join(rootDir, 'public', 'wasm');
const modelsDir = path.join(rootDir, 'public', 'models');
const modelFile = path.join(modelsDir, 'hand_landmarker.task');
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

function copyWasmFiles() {
  if (!fs.existsSync(wasmSrcDir)) {
    console.warn('[setup:assets] MediaPipe WASM source directory not found yet. Run npm install first.');
    return;
  }
  fs.mkdirSync(wasmDestDir, { recursive: true });
  const entries = fs.readdirSync(wasmSrcDir);
  let count = 0;
  for (const entry of entries) {
    const src = path.join(wasmSrcDir, entry);
    const dest = path.join(wasmDestDir, entry);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, dest);
      count++;
    }
  }
  console.log(`[setup:assets] Copied ${count} MediaPipe WASM files to public/wasm/`);
}

async function downloadHandModel() {
  fs.mkdirSync(modelsDir, { recursive: true });
  if (fs.existsSync(modelFile) && fs.statSync(modelFile).size > 1_000_000) {
    console.log('[setup:assets] hand_landmarker.task already exists in public/models/');
    return;
  }
  try {
    console.log('[setup:assets] Downloading hand_landmarker.task...');
    const res = await fetch(MODEL_URL);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(modelFile, buf);
    console.log(`[setup:assets] Downloaded hand_landmarker.task (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
  } catch (err) {
    console.warn(
      `[setup:assets] Could not download hand_landmarker.task locally (${err instanceof Error ? err.message : String(err)}). Runtime will fall back to official CDN.`
    );
  }
}

copyWasmFiles();
await downloadHandModel();
