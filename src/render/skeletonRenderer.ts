import type { SkeletonTheme } from '../commands/themes';
import { FINGER_TIP_LANDMARK, type HandSide } from '../vision/fingerTapDetector';
import { LANDMARK } from '../vision/gestureDetector';
import type { HandPoseState, Point2D, TapFinger } from '../vision/types';

export interface SkeletonRenderOptions {
  theme: SkeletonTheme;
  glowLevel: 'low' | 'medium' | 'high';
  thickness: 'thin' | 'normal' | 'thick';
  showLandmarkNumbers: boolean;
  isVoiceActive: boolean;
  nowMs: number;
  mode: 'tap-speak' | 'voice-fx';
  handSide?: HandSide;
  fingerLabels?: Record<TapFinger, string>;
  activeTapFinger?: TapFinger | null;
  showFingerLabels?: boolean;
}

const PALM_CONNECTIONS: Array<[number, number]> = [
  [0, 1],
  [0, 5],
  [5, 9],
  [9, 13],
  [13, 17],
  [0, 17],
];

const FINGER_GROUPS: Array<{
  key: keyof SkeletonTheme['fingers'];
  segments: Array<[number, number]>;
  joints: number[];
  tip: number;
}> = [
  { key: 'thumb', segments: [[1, 2], [2, 3], [3, 4]], joints: [1, 2, 3, 4], tip: 4 },
  { key: 'index', segments: [[5, 6], [6, 7], [7, 8]], joints: [5, 6, 7, 8], tip: 8 },
  { key: 'middle', segments: [[9, 10], [10, 11], [11, 12]], joints: [9, 10, 11, 12], tip: 12 },
  { key: 'ring', segments: [[13, 14], [14, 15], [15, 16]], joints: [13, 14, 15, 16], tip: 16 },
  { key: 'pinky', segments: [[17, 18], [18, 19], [19, 20]], joints: [17, 18, 19, 20], tip: 20 },
];

const PALM_POLYGON = [0, 1, 5, 9, 13, 17];

function getGlowBlur(level: SkeletonRenderOptions['glowLevel']): number {
  switch (level) {
    case 'low':
      return 6;
    case 'medium':
      return 16;
    case 'high':
      return 28;
  }
}

function getBoneWidth(mode: SkeletonRenderOptions['thickness']): number {
  switch (mode) {
    case 'thin':
      return 2.5;
    case 'normal':
      return 4.5;
    case 'thick':
      return 7.5;
  }
}

export function renderHandSkeleton(
  ctx: CanvasRenderingContext2D,
  points: Point2D[],
  pose: HandPoseState,
  options: SkeletonRenderOptions
): void {
  if (points.length < 21) return;

  const {
    theme,
    glowLevel,
    thickness,
    showLandmarkNumbers,
    isVoiceActive,
    nowMs,
    mode,
    handSide,
    fingerLabels,
    activeTapFinger,
    showFingerLabels,
  } = options;
  const blur = getGlowBlur(glowLevel);
  const boneWidth = getBoneWidth(thickness);
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.006);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Translucent Palm Polygon Fill
  ctx.beginPath();
  ctx.moveTo(points[PALM_POLYGON[0]].x, points[PALM_POLYGON[0]].y);
  for (let i = 1; i < PALM_POLYGON.length; i++) {
    const p = points[PALM_POLYGON[i]];
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = theme.palmFill;
  ctx.fill();

  // Subtle radial core glow in center of open palm
  if (pose.isPalmOpen) {
    const palmX =
      (points[0].x + points[5].x + points[9].x + points[13].x + points[17].x) / 5;
    const palmY =
      (points[0].y + points[5].y + points[9].y + points[13].y + points[17].y) / 5;
    const palmRadius = Math.hypot(points[0].x - points[9].x, points[0].y - points[9].y) * 0.55;
    const grad = ctx.createRadialGradient(palmX, palmY, 2, palmX, palmY, palmRadius);
    grad.addColorStop(0, `${theme.palmStroke}44`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(palmX, palmY, palmRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Palm Frame Bones
  drawBoneGroup(ctx, points, PALM_CONNECTIONS, theme.palmStroke, boneWidth * 0.9, blur);

  // 3. Per-Finger Colored Bones
  for (const group of FINGER_GROUPS) {
    const color = theme.fingers[group.key];
    drawBoneGroup(ctx, points, group.segments, color, boneWidth, blur);
  }

  // 4. Wrist & Joint Nodes
  drawJoint(ctx, points[LANDMARK.WRIST], theme.palmStroke, theme.jointCore, boneWidth * 1.15, blur);

  for (const group of FINGER_GROUPS) {
    const color = theme.fingers[group.key];
    for (const idx of group.joints) {
      const isTip = idx === group.tip;
      const radius = isTip ? boneWidth * (1.45 + pulse * 0.25) : boneWidth * 0.85;
      drawJoint(ctx, points[idx], color, theme.jointCore, radius, blur);

      if (isTip) {
        // Outer halo ring on fingertips
        ctx.save();
        ctx.beginPath();
        ctx.arc(points[idx].x, points[idx].y, radius + 4 + pulse * 2, 0, Math.PI * 2);
        ctx.strokeStyle = `${color}88`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 5. Mode-specific Tap / Pinch Indicators
  const thumbTip = points[LANDMARK.THUMB_TIP];

  if (mode === 'voice-fx') {
    const indexTip = points[LANDMARK.INDEX_TIP];
    const midX = (thumbTip.x + indexTip.x) / 2;
    const midY = (thumbTip.y + indexTip.y) / 2;

    if (pose.pinchProgress > 0.35 && !pose.isPinching) {
      // Energy tether as fingers approach pinch
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(thumbTip.x, thumbTip.y);
      ctx.lineTo(indexTip.x, indexTip.y);
      ctx.strokeStyle = theme.pinchColor;
      ctx.globalAlpha = Math.min(1, (pose.pinchProgress - 0.35) * 1.4);
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.shadowColor = theme.pinchColor;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
    }

    if (pose.isPinching) {
      const fastPulse = 0.5 + 0.5 * Math.sin(nowMs * 0.015);
      const outerRadius = 26 + fastPulse * 14;

      ctx.save();
      const grad = ctx.createRadialGradient(midX, midY, 2, midX, midY, outerRadius);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, `${theme.pinchColor}cc`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(midX, midY, outerRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = theme.pinchColor;
      ctx.shadowColor = theme.pinchColor;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(midX, midY, 18 + fastPulse * 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(midX, midY, 32 + fastPulse * 16, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 6;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(isVoiceActive ? 'LISTENING' : 'PINCH', midX, midY - outerRadius - 8);
      ctx.restore();
    }
  } else {
    // Tap-to-Speak mode: Palm L/R badge, fingertip word tags, and active tap ring
    if (handSide) {
      const palmX =
        (points[0].x + points[5].x + points[9].x + points[13].x + points[17].x) / 5;
      const palmY =
        (points[0].y + points[5].y + points[9].y + points[13].y + points[17].y) / 5;
      ctx.save();
      ctx.fillStyle = 'rgba(7, 11, 20, 0.78)';
      ctx.strokeStyle = `${theme.palmStroke}aa`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(palmX, palmY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(handSide === 'left' ? 'L' : 'R', palmX, palmY + 0.5);
      ctx.restore();
    }

    if (showFingerLabels && fingerLabels) {
      const tagFingers: TapFinger[] = ['index', 'middle', 'ring', 'pinky'];
      ctx.save();
      ctx.font = '600 11.5px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const finger of tagFingers) {
        const rawLabel = (fingerLabels[finger] ?? '').trim();
        if (!rawLabel) continue;
        const label = rawLabel.length > 14 ? `${rawLabel.slice(0, 13)}…` : rawLabel;
        const tip = points[FINGER_TIP_LANDMARK[finger]];
        const color = theme.fingers[finger];
        const isTapped = activeTapFinger === finger;

        const textWidth = ctx.measureText(label).width;
        const pillW = Math.max(28, textWidth + 14);
        const pillH = 22;
        const pillX = tip.x - pillW / 2;
        const pillY = tip.y - 34;

        ctx.fillStyle = isTapped ? color : 'rgba(9, 14, 26, 0.84)';
        ctx.strokeStyle = isTapped ? '#ffffff' : `${color}cc`;
        ctx.lineWidth = isTapped ? 2 : 1.25;
        ctx.shadowColor = color;
        ctx.shadowBlur = isTapped ? 18 : 8;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 999);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = isTapped ? '#040711' : '#f8fafc';
        ctx.fillText(label, tip.x, pillY + pillH / 2 + 0.5);
      }
      ctx.restore();
    }

    if (activeTapFinger) {
      const tip = points[FINGER_TIP_LANDMARK[activeTapFinger]];
      const midX = (thumbTip.x + tip.x) / 2;
      const midY = (thumbTip.y + tip.y) / 2;
      const tapColor = theme.fingers[activeTapFinger];
      const fastPulse = 0.5 + 0.5 * Math.sin(nowMs * 0.018);

      ctx.save();
      const grad = ctx.createRadialGradient(midX, midY, 2, midX, midY, 28 + fastPulse * 10);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, `${tapColor}cc`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(midX, midY, 28 + fastPulse * 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = tapColor;
      ctx.shadowColor = tapColor;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(midX, midY, 17 + fastPulse * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 6. Optional Landmark Numbers (0..20)
  if (showLandmarkNumbers) {
    ctx.save();
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      ctx.fillStyle = 'rgba(10, 14, 24, 0.8)';
      ctx.beginPath();
      ctx.roundRect(p.x + 8, p.y - 14, 18, 14, 4);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(String(i), p.x + 17, p.y - 7);
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawBoneGroup(
  ctx: CanvasRenderingContext2D,
  points: Point2D[],
  segments: Array<[number, number]>,
  color: string,
  width: number,
  blur: number
): void {
  // Outer colored neon stroke
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.beginPath();
  for (const [a, b] of segments) {
    ctx.moveTo(points[a].x, points[a].y);
    ctx.lineTo(points[b].x, points[b].y);
  }
  ctx.stroke();

  // Inner bright holographic core
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = Math.max(1, width * 0.32);
  ctx.stroke();
  ctx.restore();
}

function drawJoint(
  ctx: CanvasRenderingContext2D,
  pt: Point2D,
  color: string,
  coreColor: string,
  radius: number,
  blur: number
): void {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * 0.8;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, radius * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
