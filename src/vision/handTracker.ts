import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { HandednessLabel, TrackedHand } from './types';

const LOCAL_WASM_PATH = '/wasm';
const CDN_WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm';

const LOCAL_MODEL_PATH = '/models/hand_landmarker.task';
const CDN_MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

async function resolveModelPath(): Promise<string> {
  try {
    const res = await fetch(LOCAL_MODEL_PATH, { method: 'HEAD' });
    if (res.ok) {
      return LOCAL_MODEL_PATH;
    }
  } catch {
    // Fall back to CDN
  }
  return CDN_MODEL_PATH;
}

export class HandTracker {
  private landmarker: HandLandmarker | null = null;
  private lastVideoTime = -1;

  public async init(): Promise<void> {
    let vision;
    try {
      vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_PATH);
    } catch {
      vision = await FilesetResolver.forVisionTasks(CDN_WASM_PATH);
    }

    const modelAssetPath = await resolveModelPath();

    try {
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    } catch {
      // Fallback to CPU delegate if WebGL/GPU delegate is unavailable
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    }
  }

  public detect(video: HTMLVideoElement, timestampMs: number): TrackedHand[] | null {
    if (!this.landmarker || video.readyState < 2) {
      return null;
    }
    if (video.currentTime === this.lastVideoTime) {
      return null;
    }
    this.lastVideoTime = video.currentTime;

    const result = this.landmarker.detectForVideo(video, timestampMs);
    if (!result.landmarks || result.landmarks.length === 0) {
      return [];
    }

    return result.landmarks.map((landmarks, idx) => {
      const cat = result.handednesses?.[idx]?.[0];
      const rawName = cat?.categoryName ?? 'Unknown';
      const handedness: HandednessLabel =
        rawName === 'Left' || rawName === 'Right' ? rawName : 'Unknown';

      return {
        landmarks: landmarks.map((p) => ({ x: p.x, y: p.y, z: p.z })),
        handedness,
        score: cat?.score ?? 0,
      };
    });
  }

  public dispose(): void {
    this.landmarker?.close();
    this.landmarker = null;
    this.lastVideoTime = -1;
  }
}
