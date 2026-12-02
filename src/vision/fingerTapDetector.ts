import { LANDMARK, computePalmCenter, computePalmSize, dist2D } from './gestureDetector';
import type { Point2D, TapFinger, TrackedHand } from './types';

export type HandSide = 'left' | 'right';
export type FingerSlotId = `${HandSide}-${TapFinger}`;

export const TAP_FINGERS: TapFinger[] = ['index', 'middle', 'ring', 'pinky'];

export const FINGER_TIP_LANDMARK: Record<TapFinger, number> = {
  index: LANDMARK.INDEX_TIP,
  middle: LANDMARK.MIDDLE_TIP,
  ring: LANDMARK.RING_TIP,
  pinky: LANDMARK.PINKY_TIP,
};

export interface FingerTapEvent {
  slotId: FingerSlotId;
  hand: HandSide;
  finger: TapFinger;
  midpoint: Point2D;
}

export interface FingerTapFrameUpdate {
  handSides: HandSide[];
  activeFingerPerHand: Array<TapFinger | null>;
  activeSlots: FingerSlotId[];
  triggeredEvents: FingerTapEvent[];
}

export interface FingerTapDetectorConfig {
  enterRatio: number;
  exitRatio: number;
  cooldownMs: number;
}

const DEFAULT_CONFIG: FingerTapDetectorConfig = {
  enterRatio: 0.31,
  exitRatio: 0.44,
  cooldownMs: 260,
};

export function resolveHandSides(hands: TrackedHand[], mirrored: boolean): HandSide[] {
  const rawSides: HandSide[] = hands.map((hand) => {
    if (hand.handedness === 'Left') {
      return mirrored ? 'right' : 'left';
    }
    if (hand.handedness === 'Right') {
      return mirrored ? 'left' : 'right';
    }
    const center = computePalmCenter(hand.landmarks);
    const screenX = mirrored ? 1 - center.x : center.x;
    return screenX < 0.5 ? 'left' : 'right';
  });

  // If 2 hands are detected and both resolve to the same side, disambiguate by screen X
  if (hands.length === 2 && rawSides[0] === rawSides[1]) {
    const x0 = computePalmCenter(hands[0].landmarks).x;
    const x1 = computePalmCenter(hands[1].landmarks).x;
    const screenX0 = mirrored ? 1 - x0 : x0;
    const screenX1 = mirrored ? 1 - x1 : x1;
    if (screenX0 <= screenX1) {
      return ['left', 'right'];
    }
    return ['right', 'left'];
  }

  return rawSides;
}

export class MultiFingerTapDetector {
  private readonly config: FingerTapDetectorConfig;
  private activeBySide: Record<HandSide, TapFinger | null> = {
    left: null,
    right: null,
  };
  private lastTriggeredMs: Partial<Record<FingerSlotId, number>> = {};

  constructor(config: Partial<FingerTapDetectorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  public reset(): void {
    this.activeBySide = { left: null, right: null };
    this.lastTriggeredMs = {};
  }

  public update(
    hands: TrackedHand[],
    nowMs: number,
    mirrored = true
  ): FingerTapFrameUpdate {
    const handSides = resolveHandSides(hands, mirrored);
    const presentSides = new Set<HandSide>(handSides);

    // Clear active state for hands no longer visible
    for (const side of ['left', 'right'] as HandSide[]) {
      if (!presentSides.has(side)) {
        this.activeBySide[side] = null;
      }
    }

    const activeFingerPerHand: Array<TapFinger | null> = [];
    const activeSlots: FingerSlotId[] = [];
    const triggeredEvents: FingerTapEvent[] = [];

    hands.forEach((hand, idx) => {
      const lm = hand.landmarks;
      if (lm.length < 21) {
        activeFingerPerHand.push(null);
        return;
      }

      const side = handSides[idx];
      const palmSize = computePalmSize(lm);
      const thumbTip = lm[LANDMARK.THUMB_TIP];

      const ratios: Record<TapFinger, number> = {
        index: dist2D(thumbTip, lm[FINGER_TIP_LANDMARK.index]) / palmSize,
        middle: dist2D(thumbTip, lm[FINGER_TIP_LANDMARK.middle]) / palmSize,
        ring: dist2D(thumbTip, lm[FINGER_TIP_LANDMARK.ring]) / palmSize,
        pinky: dist2D(thumbTip, lm[FINGER_TIP_LANDMARK.pinky]) / palmSize,
      };

      let currentActive = this.activeBySide[side];

      // Release held finger only when it opens past exitRatio (hysteresis)
      if (currentActive !== null) {
        if (ratios[currentActive] > this.config.exitRatio) {
          currentActive = null;
          this.activeBySide[side] = null;
        }
      }

      // If no finger is currently latched on this hand, pick the closest finger within enterRatio
      if (currentActive === null) {
        let bestFinger: TapFinger | null = null;
        let bestRatio = Infinity;

        for (const finger of TAP_FINGERS) {
          if (ratios[finger] < bestRatio) {
            bestRatio = ratios[finger];
            bestFinger = finger;
          }
        }

        if (bestFinger !== null && bestRatio <= this.config.enterRatio) {
          currentActive = bestFinger;
          this.activeBySide[side] = bestFinger;

          const slotId: FingerSlotId = `${side}-${bestFinger}`;
          const lastAt = this.lastTriggeredMs[slotId] ?? -Infinity;
          if (nowMs - lastAt >= this.config.cooldownMs) {
            this.lastTriggeredMs[slotId] = nowMs;
            const tip = lm[FINGER_TIP_LANDMARK[bestFinger]];
            triggeredEvents.push({
              slotId,
              hand: side,
              finger: bestFinger,
              midpoint: {
                x: (thumbTip.x + tip.x) / 2,
                y: (thumbTip.y + tip.y) / 2,
              },
            });
          }
        }
      }

      activeFingerPerHand.push(currentActive);
      if (currentActive !== null) {
        activeSlots.push(`${side}-${currentActive}`);
      }
    });

    return {
      handSides,
      activeFingerPerHand,
      activeSlots,
      triggeredEvents,
    };
  }
}
