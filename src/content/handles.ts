/*
 * Filename: src/content/handles.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { HANDLES, centerOf, handlePositions } from '../core/geometry';
import type { Rect } from '../core/types';
import type { Frame } from './anchor';

const ACCENT = '#1e63d6';
export const HANDLE_DRAW_RADIUS = 7;
export const GRIP_DRAW_RADIUS = 13;

/** Draws the selection outline and its eight handles for a box given in the frame's coordinates. */
export function drawSelection(ctx: CanvasRenderingContext2D, frame: Frame, box: Rect): void {
  const [ox, oy] = frame.origin;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = ACCENT;
  ctx.strokeRect(box.x + ox, box.y + oy, box.w, box.h);
  ctx.setLineDash([]);
  const positions = handlePositions(box);
  for (const handle of HANDLES) {
    const [x, y] = positions[handle];
    ctx.beginPath();
    ctx.arc(x + ox, y + oy, HANDLE_DRAW_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = ACCENT;
    ctx.stroke();
  }
  drawGrip(ctx, ox + centerOf(box)[0], oy + centerOf(box)[1]);
  ctx.restore();
}

/** The move grip: a filled dot with four small arrows, at the center of the selected shape. */
function drawGrip(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const r = GRIP_DRAW_RADIUS;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = ACCENT;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.8;
  const reach = 7;
  const head = 2.6;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * reach, y + dy * reach);
    // The two sides of the arrow head.
    ctx.moveTo(x + dx * reach - (dx + dy) * head, y + dy * reach - (dy - dx) * head);
    ctx.lineTo(x + dx * reach, y + dy * reach);
    ctx.lineTo(x + dx * reach - (dx - dy) * head, y + dy * reach - (dy + dx) * head);
    ctx.stroke();
  }
}

/** The selection rectangle being dragged with the Select tool, in viewport coordinates. */
export function drawMarquee(
  ctx: CanvasRenderingContext2D,
  from: readonly [number, number],
  to: readonly [number, number],
): void {
  const x = Math.min(from[0], to[0]);
  const y = Math.min(from[1], to[1]);
  const w = Math.abs(from[0] - to[0]);
  const h = Math.abs(from[1] - to[1]);
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(30, 99, 214, 0.10)';
  ctx.fillRect(x, y, w, h);
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = ACCENT;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/** A group selection: a dashed box around each item, one around all of them, and the move grip. */
export function drawGroup(
  ctx: CanvasRenderingContext2D,
  rects: readonly Rect[],
  union: Rect,
): void {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = ACCENT;
  for (const r of rects) ctx.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(union.x - 4, union.y - 4, union.w + 8, union.h + 8);
  ctx.setLineDash([]);
  drawGrip(ctx, union.x + union.w / 2, union.y + union.h / 2);
  ctx.restore();
}
