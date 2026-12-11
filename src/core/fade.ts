/*
 * Filename: src/core/fade.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Length of the fade-out at the end of a temporary stroke's life. */
export const FADE_MS = 800;

/** Opacity factor (0 to 1) of a temporary item at `now`: full, then fading over the last FADE_MS. */
export function fadeFactor(now: number, expiresAt: number, fadeMs = FADE_MS): number {
  if (now >= expiresAt) return 0;
  return Math.min(1, (expiresAt - now) / fadeMs);
}

export function isExpired(now: number, expiresAt: number | undefined): boolean {
  return expiresAt !== undefined && now >= expiresAt;
}
