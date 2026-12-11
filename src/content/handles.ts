/*
 * Filename: src/content/handles.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { HANDLES, handlePositions } from '../core/geometry';
import type { Rect } from '../core/types';
import type { Frame } from './anchor';

const ACCENT = '#1e63d6';
export const HANDLE_DRAW_RADIUS = 7;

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
  ctx.restore();
}
