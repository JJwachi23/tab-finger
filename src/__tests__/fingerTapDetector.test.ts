import { describe, expect, it } from 'vitest';
import {
  FINGER_TIP_LANDMARK,
  MultiFingerTapDetector,
  TAP_FINGERS,
  resolveHandSides,
} from '../vision/fingerTapDetector';
import { LANDMARK } from '../vision/gestureDetector';
import type { HandednessLabel, Point3D, TapFinger, TrackedHand } from '../vision/types';

function makeHandWithTap(options: {
  handedness?: HandednessLabel;
  tappedFinger?: TapFinger | null;
  tapGapRatio?: number;
  secondaryFinger?: { finger: TapFinger; gapRatio: number };
  centerX?: number;
} = {}): TrackedHand {
  const scale = 0.2;
  const cx = options.centerX ?? 0.5;
  const landmarks: Point3D[] = Array.from({ length: 21 }, () => ({ x: cx, y: 0.5, z: 0 }));

  landmarks[LANDMARK.WRIST] = { x: cx, y: 0.7, z: 0 };
  landmarks[LANDMARK.INDEX_MCP] = { x: cx - scale * 0.3, y: 0.7 - scale * 0.95, z: 0 };
  landmarks[LANDMARK.MIDDLE_MCP] = { x: cx, y: 0.7 - scale, z: 0 };
  landmarks[LANDMARK.RING_MCP] = { x: cx + scale * 0.3, y: 0.7 - scale * 0.95, z: 0 };
  landmarks[LANDMARK.PINKY_MCP] = { x: cx + scale * 0.55, y: 0.7 - scale * 0.85, z: 0 };

  // Spread thumb & four fingertips far apart by default
  landmarks[LANDMARK.THUMB_TIP] = { x: cx - scale * 0.9, y: 0.7 - scale * 1.1, z: 0 };
  landmarks[LANDMARK.INDEX_TIP] = { x: cx - scale * 0.3, y: 0.7 - scale * 1.95, z: 0 };
  landmarks[LANDMARK.MIDDLE_TIP] = { x: cx, y: 0.7 - scale * 2.05, z: 0 };
  landmarks[LANDMARK.RING_TIP] = { x: cx + scale * 0.3, y: 0.7 - scale * 1.95, z: 0 };
  landmarks[LANDMARK.PINKY_TIP] = { x: cx + scale * 0.6, y: 0.7 - scale * 1.8, z: 0 };

  const thumb = landmarks[LANDMARK.THUMB_TIP];

  if (options.tappedFinger) {
    const gap = (options.tapGapRatio ?? 0.18) * scale;
    const tipIdx = FINGER_TIP_LANDMARK[options.tappedFinger];
    landmarks[tipIdx] = { x: thumb.x + gap, y: thumb.y, z: 0 };
  }

  if (options.secondaryFinger) {
    const gap = options.secondaryFinger.gapRatio * scale;
    const tipIdx = FINGER_TIP_LANDMARK[options.secondaryFinger.finger];
    landmarks[tipIdx] = { x: thumb.x, y: thumb.y - gap, z: 0 };
  }

  return {
    landmarks,
    handedness: options.handedness ?? 'Left',
    score: 0.99,
  };
}

describe('MultiFingerTapDetector', () => {
  it('flips MediaPipe handedness in mirrored selfie view and keeps raw handedness when unmirrored', () => {
    const mpLeft = makeHandWithTap({ handedness: 'Left', centerX: 0.3 });
    const mpRight = makeHandWithTap({ handedness: 'Right', centerX: 0.7 });

    expect(resolveHandSides([mpLeft, mpRight], true)).toEqual(['right', 'left']);
    expect(resolveHandSides([mpLeft, mpRight], false)).toEqual(['left', 'right']);
  });

  it('detects all 8 distinct Left & Right finger tap slots', () => {
    const detector = new MultiFingerTapDetector({ enterRatio: 0.31, exitRatio: 0.44, cooldownMs: 100 });
    let now = 1000;

    // MediaPipe 'Left' = user's anatomical 'right' in mirrored mode; MediaPipe 'Right' = 'left'
    const cases: Array<{ mpHand: HandednessLabel; expectedSide: 'left' | 'right' }> = [
      { mpHand: 'Left', expectedSide: 'right' },
      { mpHand: 'Right', expectedSide: 'left' },
    ];

    const triggeredSlots: string[] = [];

    for (const { mpHand, expectedSide } of cases) {
      for (const finger of TAP_FINGERS) {
        // Open hand first
        detector.update([makeHandWithTap({ handedness: mpHand, tappedFinger: null })], now, true);
        now += 200;

        // Tap finger
        const res = detector.update(
          [makeHandWithTap({ handedness: mpHand, tappedFinger: finger, tapGapRatio: 0.18 })],
          now,
          true
        );
        expect(res.triggeredEvents).toHaveLength(1);
        expect(res.triggeredEvents[0].slotId).toBe(`${expectedSide}-${finger}`);
        triggeredSlots.push(res.triggeredEvents[0].slotId);
        now += 200;
      }
    }

    expect(new Set(triggeredSlots).size).toBe(8);
  });

  it('uses winner-takes-all when two fingers are both within enter threshold', () => {
    const detector = new MultiFingerTapDetector({ enterRatio: 0.31, exitRatio: 0.44, cooldownMs: 200 });

    const hand = makeHandWithTap({
      handedness: 'Left', // resolves to 'right' when mirrored
      tappedFinger: 'middle',
      tapGapRatio: 0.16,
      secondaryFinger: { finger: 'index', gapRatio: 0.28 },
    });

    const res = detector.update([hand], 1000, true);
    expect(res.triggeredEvents).toHaveLength(1);
    expect(res.triggeredEvents[0].slotId).toBe('right-middle');
  });

  it('enforces hysteresis and cooldown so holding a tap speaks only once until released', () => {
    const detector = new MultiFingerTapDetector({ enterRatio: 0.31, exitRatio: 0.44, cooldownMs: 260 });

    // Frame 1: Tap right-index -> triggers once
    const f1 = detector.update(
      [makeHandWithTap({ handedness: 'Left', tappedFinger: 'index', tapGapRatio: 0.2 })],
      1000,
      true
    );
    expect(f1.triggeredEvents).toHaveLength(1);
    expect(f1.activeSlots).toEqual(['right-index']);

    // Frame 2: Still held (jittering at 0.38 < exit 0.44) -> stays active, no duplicate trigger
    const f2 = detector.update(
      [makeHandWithTap({ handedness: 'Left', tappedFinger: 'index', tapGapRatio: 0.38 })],
      1100,
      true
    );
    expect(f2.triggeredEvents).toHaveLength(0);
    expect(f2.activeSlots).toEqual(['right-index']);

    // Frame 3: Quick release (> 0.44)
    const f3 = detector.update(
      [makeHandWithTap({ handedness: 'Left', tappedFinger: null })],
      1150,
      true
    );
    expect(f3.activeSlots).toEqual([]);

    // Frame 4: Re-tap too soon (180ms < 260ms cooldown) -> latches active, blocked by cooldown
    const f4 = detector.update(
      [makeHandWithTap({ handedness: 'Left', tappedFinger: 'index', tapGapRatio: 0.2 })],
      1180,
      true
    );
    expect(f4.triggeredEvents).toHaveLength(0);

    // Frame 5: Release again & re-tap after cooldown (1350 - 1000 = 350ms >= 260ms) -> triggers!
    detector.update([makeHandWithTap({ handedness: 'Left', tappedFinger: null })], 1250, true);
    const f6 = detector.update(
      [makeHandWithTap({ handedness: 'Left', tappedFinger: 'index', tapGapRatio: 0.2 })],
      1350,
      true
    );
    expect(f6.triggeredEvents).toHaveLength(1);
    expect(f6.triggeredEvents[0].slotId).toBe('right-index');
  });
});
