/*
 * Filename: src/core/diagnostics.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** One observation of the pen diagnostics (an input event, or a decision the engine took). */
export interface DiagEvent {
  /** Milliseconds since the diagnostics started. */
  readonly at: number;
  readonly type: string;
  readonly pointerType?: string;
  readonly button?: number;
  readonly buttons?: number;
  readonly pressure?: number;
  readonly pointerId?: number;
  readonly isPrimary?: boolean;
  /** Free text: what the engine decided, how many moves were folded, a touch count... */
  readonly note?: string;
}

/** One compact line per event, short enough to read on a tablet screen. */
export function formatDiagEvent(e: DiagEvent): string {
  const parts = [String(Math.round(e.at)).padStart(6), e.type];
  if (e.pointerType !== undefined) parts.push(e.pointerType);
  if (e.button !== undefined) parts.push(`button=${String(e.button)}`);
  if (e.buttons !== undefined) parts.push(`buttons=${String(e.buttons)}`);
  if (e.pressure !== undefined) parts.push(`p=${e.pressure.toFixed(2)}`);
  if (e.pointerId !== undefined) parts.push(`#${String(e.pointerId)}`);
  if (e.isPrimary === false) parts.push('secondary');
  if (e.note) parts.push(`-> ${e.note}`);
  return parts.join(' ');
}

/**
 * The last `capacity` lines, with pointer moves folded: a run of moves with the same pointer type
 * and buttons is one line with a count, so a long stroke does not flood the view.
 */
export class DiagLog {
  private readonly lines: string[] = [];
  private moveKey = '';
  private moves = 0;

  constructor(private readonly capacity = 34) {}

  add(e: DiagEvent): void {
    if (e.type === 'pointermove') {
      const key = `${e.pointerType ?? ''}|${String(e.buttons ?? '')}`;
      if (key === this.moveKey && this.moves > 0) {
        this.moves++;
        this.replaceLast(`${formatDiagEvent(e)} (x${String(this.moves)})`);
        return;
      }
      this.moveKey = key;
      this.moves = 1;
    } else {
      this.moves = 0;
      this.moveKey = '';
    }
    this.lines.push(formatDiagEvent(e));
    if (this.lines.length > this.capacity) this.lines.shift();
  }

  private replaceLast(line: string): void {
    this.lines[this.lines.length - 1] = line;
  }

  /** The visible lines, oldest first. */
  text(): string {
    return this.lines.join('\n');
  }

  clear(): void {
    this.lines.length = 0;
    this.moves = 0;
    this.moveKey = '';
  }
}
