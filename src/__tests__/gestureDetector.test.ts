import { describe, expect, it } from 'vitest';
import {
  LANDMARK,
  PinchDetector,
  computePalmSize,
  countExtendedFingers,
} from '../vision/gestureDetector';
import type { Point3D, TrackedHand } from '../vision/types';

function makeHand(options: {
  scale?: number;
  pinchGapRatio?: number;
  fist?: boolean;
} = {}): TrackedHand {
  const scale = options.scale ?? 0.2; // wrist -> middle MCP distance
  const fist = options.fist ?? false;
  const pinchGapRatio = options.pinchGapRatio ?? 0.85;

  const base: Point3D[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));

  // Wrist at bottom, palm extending upward (smaller y)
  base[LANDMARK.WRIST] = { x: 0.5, y: 0.7, z: 0 };
  base[LANDMARK.THUMB_CMC] = { x: 0.5 - scale * 0.35, y: 0.7 - scale * 0.25, z: 0 };
  base[LANDMARK.THUMB_MCP] = { x: 0.5 - scale * 0.55, y: 0.7 - scale * 0.55, z: 0 };
  base[LANDMARK.THUMB_IP] = { x: 0.5 - scale * 0.7, y: 0.7 - scale * 0.8, z: 0 };
  base[LANDMARK.THUMB_TIP] = { x: 0.5 - scale * 0.9, y: 0.7 - scale * 1.0, z: 0 };

  base[LANDMARK.INDEX_MCP] = { x: 0.5 - scale * 0.3, y: 0.7 - scale * 0.95, z: 0 };
  base[LANDMARK.MIDDLE_MCP] = { x: 0.5, y: 0.7 - scale, z: 0 };
  base[LANDMARK.RING_MCP] = { x: 0.5 + scale * 0.3, y: 0.7 - scale * 0.95, z: 0 };
  base[LANDMARK.PINKY_MCP] = { x: 0.5 + scale * 0.55, y: 0.7 - scale * 0.85, z: 0 };

  const fingerDefs: Array<[number, number, number, number, number]> = [
    [LANDMARK.INDEX_MCP, LANDMARK.INDEX_PIP, LANDMARK.INDEX_DIP, LANDMARK.INDEX_TIP, -0.3],
    [LANDMARK.MIDDLE_MCP, LANDMARK.MIDDLE_PIP, LANDMARK.MIDDLE_DIP, LANDMARK.MIDDLE_TIP, 0],
    [LANDMARK.RING_MCP, LANDMARK.RING_PIP, LANDMARK.RING_DIP, LANDMARK.RING_TIP, 0.3],
    [LANDMARK.PINKY_MCP, LANDMARK.PINKY_PIP, LANDMARK.PINKY_DIP, LANDMARK.PINKY_TIP, 0.55],
  ];

  for (const [, pip, dip, tip, xOff] of fingerDefs) {
    if (fist) {
      base[pip] = { x: 0.5 + scale * xOff, y: 0.7 - scale * 1.15, z: 0 };
      base[dip] = { x: 0.5 + scale * xOff, y: 0.7 - scale * 0.95, z: 0 };
      base[tip] = { x: 0.5 + scale * xOff, y: 0.7 - scale * 0.75, z: 0 };
    } else {
      base[pip] = { x: 0.5 + scale * xOff, y: 0.7 - scale * 1.35, z: 0 };
      base[dip] = { x: 0.5 + scale * xOff, y: 0.7 - scale * 1.65, z: 0 };
      base[tip] = { x: 0.5 + scale * xOff, y: 0.7 - scale * 1.95, z: 0 };
    }
  }

  if (fist) {
    base[LANDMARK.THUMB_TIP] = { x: 0.5, y: 0.7 - scale * 0.85, z: 0 };
  } else {
    // Position thumb tip relative to index tip according to pinchGapRatio * scale
    const indexTip = base[LANDMARK.INDEX_TIP];
    base[LANDMARK.THUMB_TIP] = {
      x: indexTip.x - pinchGapRatio * scale,
      y: indexTip.y,
      z: 0,
    };
  }

  return {
    landmarks: base,
    handedness: 'Right',
    score: 0.98,
  };
}

describe('gestureDetector', () => {
  it('detects open palm vs closed fist accurately', () => {
    const openHand = makeHand({ fist: false, pinchGapRatio: 0.9 });
    const fistHand = makeHand({ fist: true });

    expect(countExtendedFingers(openHand.landmarks)).toBeGreaterThanOrEqual(4);
    expect(countExtendedFingers(fistHand.landmarks)).toBeLessThanOrEqual(1);
  });

  it('normalizes pinch detection consistently across hand scales (near vs far)', () => {
    const detectorNear = new PinchDetector({ enterRatio: 0.3, exitRatio: 0.44, releaseGraceMs: 300 });
    const detectorFar = new PinchDetector({ enterRatio: 0.3, exitRatio: 0.44, releaseGraceMs: 300 });

    const nearPinch = makeHand({ scale: 0.35, pinchGapRatio: 0.22 });
    const farPinch = makeHand({ scale: 0.08, pinchGapRatio: 0.22 });

    expect(computePalmSize(nearPinch.landmarks)).toBeGreaterThan(computePalmSize(farPinch.landmarks));

    const resNear = detectorNear.update([nearPinch], 100);
    const resFar = detectorFar.update([farPinch], 100);

    expect(resNear.isPhysicallyPinching).toBe(true);
    expect(resFar.isPhysicallyPinching).toBe(true);
    expect(resNear.voiceGateStarted).toBe(true);
    expect(resFar.voiceGateStarted).toBe(true);
  });

  it('applies hysteresis and release grace window before closing voice gate', () => {
    const detector = new PinchDetector({ enterRatio: 0.3, exitRatio: 0.44, releaseGraceMs: 350 });

    // Open hand -> not pinching
    const f1 = detector.update([makeHand({ pinchGapRatio: 0.7 })], 1000);
    expect(f1.isPhysicallyPinching).toBe(false);
    expect(f1.isVoiceGateActive).toBe(false);

    // Enter pinch (< 0.30)
    const f2 = detector.update([makeHand({ pinchGapRatio: 0.22 })], 1100);
    expect(f2.isPhysicallyPinching).toBe(true);
    expect(f2.isVoiceGateActive).toBe(true);
    expect(f2.voiceGateStarted).toBe(true);

    // Slight jitter (0.38 is between enter 0.30 and exit 0.44) -> stays physically pinched!
    const f3 = detector.update([makeHand({ pinchGapRatio: 0.38 })], 1200);
    expect(f3.isPhysicallyPinching).toBe(true);
    expect(f3.isVoiceGateActive).toBe(true);
    expect(f3.voiceGateStarted).toBe(false);

    // Release pinch (> 0.44) -> physical pinch ends, voice gate stays open during grace window
    const f4 = detector.update([makeHand({ pinchGapRatio: 0.75 })], 1300);
    expect(f4.isPhysicallyPinching).toBe(false);
    expect(f4.isVoiceGateActive).toBe(true);
    expect(f4.voiceGateEnded).toBe(false);

    // Still inside grace window (200ms elapsed < 350ms)
    const f5 = detector.update([makeHand({ pinchGapRatio: 0.75 })], 1500);
    expect(f5.isVoiceGateActive).toBe(true);

    // After grace window (>= 350ms elapsed) -> voice gate closes
    const f6 = detector.update([makeHand({ pinchGapRatio: 0.75 })], 1660);
    expect(f6.isVoiceGateActive).toBe(false);
    expect(f6.voiceGateEnded).toBe(true);
  });
});
