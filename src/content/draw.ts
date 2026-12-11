/*
 * Filename: src/content/draw.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { shapeVertices } from '../core/shapes';
import type { Item, Point } from '../core/types';
import type { Frame } from './anchor';

/**
 * Paints one item on a 2D context whose transform already maps CSS pixels to canvas pixels.
 * `factor` scales the opacity (used by the fade of temporary ink); `ratio` is the device pixel
 * ratio, needed because shadow blur is not affected by the transform.
 */
export function drawItem(
  ctx: CanvasRenderingContext2D,
  item: Item,
  frame: Frame,
  factor: number,
  ratio: number,
): void {
  const [ox, oy] = frame.origin;
  ctx.save();
  if (frame.clip) {
    ctx.beginPath();
    ctx.rect(frame.clip.x, frame.clip.y, frame.clip.w, frame.clip.h);
    ctx.clip();
  }
  ctx.globalAlpha = item.style.alpha * factor;
  ctx.strokeStyle = item.style.color;
  ctx.lineWidth = item.style.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (item.style.glow > 0) {
    ctx.shadowColor = item.style.color;
    ctx.shadowBlur = item.style.glow * ratio;
  }
  ctx.beginPath();
  if (item.kind === 'freehand') {
    traceFreehand(ctx, item.points, ox, oy);
  } else {
    const vertices = shapeVertices(item.shape, item.box);
    vertices.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x + ox, y + oy);
      else ctx.lineTo(x + ox, y + oy);
    });
    ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();
}

function traceFreehand(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  ox: number,
  oy: number,
): void {
  const first = points[0];
  if (!first) return;
  ctx.moveTo(first[0] + ox, first[1] + oy);
  if (points.length === 1) {
    // A single point is drawn as a dot.
    ctx.lineTo(first[0] + ox + 0.1, first[1] + oy);
    return;
  }
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p) ctx.lineTo(p[0] + ox, p[1] + oy);
  }
}
