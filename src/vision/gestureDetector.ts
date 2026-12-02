import type { HandPoseState, PinchFrameUpdate, Point2D, Point3D, TapFinger, TrackedHand } from './types';

export const LANDMARK = {
  WRIST: 0,
  THUMB_CMC: 1,
  THUMB_MCP: 2,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_DIP: 7,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_DIP: 11,
  MIDDLE_TIP: 12,
  RING_MCP: 13,
  RING_PIP: 14,
  RING_DIP: 15,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_DIP: 19,
  PINKY_TIP: 20,
} as const;

export function dist2D(a: Point2D, b: Point2D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function computePalmSize(landmarks: Point3D[]): number {
  if (landmarks.length <= LANDMARK.MIDDLE_MCP) return 0.1;
  const wristToMiddle = dist2D(landmarks[LANDMARK.WRIST], landmarks[LANDMARK.MIDDLE_MCP]);
  const indexToPinky = dist2D(landmarks[LANDMARK.INDEX_MCP], landmarks[LANDMARK.PINKY_MCP]);
  return Math.max(wristToMiddle, indexToPinky, 0.01);
}

export function computePalmCenter(landmarks: Point3D[]): Point2D {
  const indices = [
    LANDMARK.WRIST,
    LANDMARK.INDEX_MCP,
    LANDMARK.MIDDLE_MCP,
    LANDMARK.RING_MCP,
    LANDMARK.PINKY_MCP,
  ];
  let sumX = 0;
  let sumY = 0;
  for (const idx of indices) {
    sumX += landmarks[idx].x;
    sumY += landmarks[idx].y;
  }
  return {
    x: sumX / indices.length,
    y: sumY / indices.length,
  };
}

export function countExtendedFingers(landmarks: Point3D[]): number {
  if (landmarks.length < 21) return 0;
  const wrist = landmarks[LANDMARK.WRIST];
  let count = 0;

  // Thumb: compare tip vs IP distance to pinky MCP
  const pinkyMcp = landmarks[LANDMARK.PINKY_MCP];
  if (
    dist2D(landmarks[LANDMARK.THUMB_TIP], pinkyMcp) >
    dist2D(landmarks[LANDMARK.THUMB_IP], pinkyMcp) * 1.06
  ) {
    count++;
  }

  // Four fingers: compare tip-to-wrist vs PIP-to-wrist
  const fingers: Array<[number, number]> = [
    [LANDMARK.INDEX_TIP, LANDMARK.INDEX_PIP],
    [LANDMARK.MIDDLE_TIP, LANDMARK.MIDDLE_PIP],
    [LANDMARK.RING_TIP, LANDMARK.RING_PIP],
    [LANDMARK.PINKY_TIP, LANDMARK.PINKY_PIP],
  ];

  for (const [tipIdx, pipIdx] of fingers) {
    if (dist2D(landmarks[tipIdx], wrist) > dist2D(landmarks[pipIdx], wrist) * 1.1) {
      count++;
    }
  }

  return count;
}

export interface PinchDetectorConfig {
  enterRatio: number;
  exitRatio: number;
  releaseGraceMs: number;
}

const DEFAULT_CONFIG: PinchDetectorConfig = {
  enterRatio: 0.30,
  exitRatio: 0.44,
  releaseGraceMs: 380,
};

export class PinchDetector {
  private readonly config: PinchDetectorConfig;
  private physicalPinch = false;
  private voiceGateActive = false;
  private releasedAtMs: number | null = null;

  constructor(config: Partial<PinchDetectorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  public reset(): void {
    this.physicalPinch = false;
    this.voiceGateActive = false;
    this.releasedAtMs = null;
  }

  public update(hands: TrackedHand[], nowMs: number): PinchFrameUpdate {
    const poses: HandPoseState[] = [];
    let anyPinching = false;
    let primaryPinchPoint: Point2D | null = null;
    let primaryPalmCenter: Point2D | null = null;

    const threshold = this.physicalPinch ? this.config.exitRatio : this.config.enterRatio;

    for (const hand of hands) {
      const lm = hand.landmarks;
      if (lm.length < 21) continue;

      const palmSize = computePalmSize(lm);
      const palmCenter = computePalmCenter(lm);
      if (!primaryPalmCenter) {
        primaryPalmCenter = palmCenter;
      }

      const extendedFingers = countExtendedFingers(lm);
      const isPalmOpen = extendedFingers >= 4;

      const thumbTip = lm[LANDMARK.THUMB_TIP];
      const indexTip = lm[LANDMARK.INDEX_TIP];
      const pinchDist = dist2D(thumbTip, indexTip);
      const pinchRatio = pinchDist / palmSize;

      // Map ratio from [enterRatio .. 1.0] to progress [1 .. 0]
      const clamped = Math.min(Math.max((pinchRatio - this.config.enterRatio) / (0.95 - this.config.enterRatio), 0), 1);
      const pinchProgress = 1 - clamped;

      const handPinching = pinchRatio <= threshold;

      // Check which finger is closest to thumb if tapping
      let activeTapFinger: TapFinger | null = null;
      if (handPinching) {
        activeTapFinger = 'index';
      } else {
        const candidates: Array<{ finger: TapFinger; idx: number }> = [
          { finger: 'middle', idx: LANDMARK.MIDDLE_TIP },
          { finger: 'ring', idx: LANDMARK.RING_TIP },
          { finger: 'pinky', idx: LANDMARK.PINKY_TIP },
        ];
        for (const c of candidates) {
          if (dist2D(thumbTip, lm[c.idx]) / palmSize <= this.config.enterRatio) {
            activeTapFinger = c.finger;
            break;
          }
        }
      }

      const pinchMidpoint: Point2D = {
        x: (thumbTip.x + indexTip.x) / 2,
        y: (thumbTip.y + indexTip.y) / 2,
      };

      if (handPinching) {
        anyPinching = true;
        if (!primaryPinchPoint) {
          primaryPinchPoint = pinchMidpoint;
        }
      }

      poses.push({
        isPalmOpen,
        extendedFingers,
        pinchRatio,
        pinchProgress,
        isPinching: handPinching,
        pinchMidpoint,
        palmCenter,
        palmSize,
        activeTapFinger,
      });
    }

    const prevVoiceGate = this.voiceGateActive;
    this.physicalPinch = anyPinching;

    if (anyPinching) {
      this.voiceGateActive = true;
      this.releasedAtMs = null;
    } else if (this.voiceGateActive) {
      if (this.releasedAtMs === null) {
        this.releasedAtMs = nowMs;
      }
      if (nowMs - this.releasedAtMs >= this.config.releaseGraceMs) {
        this.voiceGateActive = false;
        this.releasedAtMs = null;
      }
    }

    return {
      poses,
      isPhysicallyPinching: this.physicalPinch,
      isVoiceGateActive: this.voiceGateActive,
      voiceGateStarted: !prevVoiceGate && this.voiceGateActive,
      voiceGateEnded: prevVoiceGate && !this.voiceGateActive,
      primaryPinchPoint,
      primaryPalmCenter,
    };
  }
}
