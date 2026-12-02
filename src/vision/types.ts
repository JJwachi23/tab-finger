export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export type HandednessLabel = 'Left' | 'Right' | 'Unknown';

export interface TrackedHand {
  landmarks: Point3D[];
  handedness: HandednessLabel;
  score: number;
}

export type TapFinger = 'index' | 'middle' | 'ring' | 'pinky';

export interface HandPoseState {
  isPalmOpen: boolean;
  extendedFingers: number;
  pinchRatio: number;
  pinchProgress: number; // 0 (open) -> 1 (pinched)
  isPinching: boolean;
  pinchMidpoint: Point2D;
  palmCenter: Point2D;
  palmSize: number;
  activeTapFinger: TapFinger | null;
}

export interface PinchFrameUpdate {
  poses: HandPoseState[];
  isPhysicallyPinching: boolean;
  isVoiceGateActive: boolean;
  voiceGateStarted: boolean;
  voiceGateEnded: boolean;
  primaryPinchPoint: Point2D | null;
  primaryPalmCenter: Point2D | null;
}
