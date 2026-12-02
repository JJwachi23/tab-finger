import type { Point2D } from '../vision/types';

export interface ViewportMapping {
  offsetX: number;
  offsetY: number;
  drawWidth: number;
  drawHeight: number;
}

export function computeCoverMapping(
  videoWidth: number,
  videoHeight: number,
  canvasWidth: number,
  canvasHeight: number
): ViewportMapping {
  if (videoWidth <= 0 || videoHeight <= 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return { offsetX: 0, offsetY: 0, drawWidth: canvasWidth, drawHeight: canvasHeight };
  }

  const videoAspect = videoWidth / videoHeight;
  const canvasAspect = canvasWidth / canvasHeight;

  if (canvasAspect > videoAspect) {
    const drawWidth = canvasWidth;
    const drawHeight = canvasWidth / videoAspect;
    return {
      offsetX: 0,
      offsetY: (canvasHeight - drawHeight) / 2,
      drawWidth,
      drawHeight,
    };
  } else {
    const drawHeight = canvasHeight;
    const drawWidth = canvasHeight * videoAspect;
    return {
      offsetX: (canvasWidth - drawWidth) / 2,
      offsetY: 0,
      drawWidth,
      drawHeight,
    };
  }
}

export function projectPoint(
  pt: Point2D,
  mapping: ViewportMapping,
  mirrored: boolean
): Point2D {
  const nx = mirrored ? 1 - pt.x : pt.x;
  return {
    x: mapping.offsetX + nx * mapping.drawWidth,
    y: mapping.offsetY + pt.y * mapping.drawHeight,
  };
}
