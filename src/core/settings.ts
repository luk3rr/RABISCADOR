/*
 * Filename: src/core/settings.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import type { InputModeSetting } from './input';
import type { Tool } from './types';

/** Tool groups share their color, width and opacity, as in the original userscript. */
export type StyleGroup = 'pen' | 'highlighter' | 'shape';

export interface Settings {
  readonly v: 1;
  readonly tool: Tool;
  readonly colors: Readonly<Record<StyleGroup, string>>;
  readonly widths: Readonly<Record<StyleGroup, number>>;
  readonly alphas: Readonly<Record<StyleGroup, number>>;
  readonly glow: number;
  readonly temporary: boolean;
  readonly seconds: number;
  readonly inputMode: InputModeSetting;
  readonly saveEnabled: boolean;
  readonly forcePen: boolean;
  /** Shows a panel with the raw pen events (to find out what a pen really sends). */
  readonly diagnostics: boolean;
}

export const PALETTE: readonly string[] = [
  '#111111',
  '#e53935',
  '#1e63d6',
  '#2e7d32',
  '#ffe600',
  '#ff9800',
  '#8e24aa',
  '#ff4fa3',
  '#00bcd4',
];

export const LIMITS = {
  width: { min: 1, max: 40 },
  alpha: { min: 0.1, max: 1 },
  glow: { min: 0, max: 30 },
  seconds: { min: 1, max: 15 },
} as const;

export const DEFAULT_SETTINGS: Settings = {
  v: 1,
  tool: 'pen',
  colors: { pen: '#1e63d6', highlighter: '#ffe600', shape: '#e53935' },
  widths: { pen: 3, highlighter: 18, shape: 3 },
  alphas: { pen: 1, highlighter: 0.4, shape: 1 },
  glow: 0,
  temporary: false,
  seconds: 3,
  inputMode: 'auto',
  saveEnabled: false,
  forcePen: false,
  diagnostics: false,
};

const TOOLS: readonly Tool[] = [
  'pen',
  'highlighter',
  'rect',
  'ellipse',
  'triangle',
  'eraser',
  'select',
];
const INPUT_MODES: readonly InputModeSetting[] = ['auto', 'penOnly', 'penAndFinger'];
const GROUPS: readonly StyleGroup[] = ['pen', 'highlighter', 'shape'];
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

/** The style group a tool belongs to; the eraser and the selection fall back to the pen group. */
export function styleGroup(tool: Tool): StyleGroup {
  if (tool === 'pen' || tool === 'highlighter') return tool;
  if (tool === 'rect' || tool === 'ellipse' || tool === 'triangle') return 'shape';
  return 'pen';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.find((candidate) => candidate === value) ?? fallback;
}

function perGroup<T>(
  raw: unknown,
  read: (value: unknown, fallback: T) => T,
  base: Record<StyleGroup, T>,
) {
  const source = isRecord(raw) ? raw : {};
  const result = { ...base };
  for (const group of GROUPS) result[group] = read(source[group], base[group]);
  return result;
}

/**
 * Turns whatever was stored into valid settings: unknown or invalid fields fall back to their
 * defaults, numbers are clamped, and data from a newer format is ignored entirely.
 */
export function sanitizeSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return DEFAULT_SETTINGS;
  if (typeof raw['v'] === 'number' && raw['v'] > DEFAULT_SETTINGS.v) return DEFAULT_SETTINGS;
  const d = DEFAULT_SETTINGS;
  return {
    v: 1,
    tool: pick(raw['tool'], TOOLS, d.tool),
    colors: perGroup(
      raw['colors'],
      (value, fallback: string) =>
        typeof value === 'string' && COLOR_PATTERN.test(value) ? value.toLowerCase() : fallback,
      { ...d.colors },
    ),
    widths: perGroup(
      raw['widths'],
      (value, fallback: number) => clamp(value, LIMITS.width.min, LIMITS.width.max, fallback),
      { ...d.widths },
    ),
    alphas: perGroup(
      raw['alphas'],
      (value, fallback: number) => clamp(value, LIMITS.alpha.min, LIMITS.alpha.max, fallback),
      { ...d.alphas },
    ),
    glow: clamp(raw['glow'], LIMITS.glow.min, LIMITS.glow.max, d.glow),
    temporary: typeof raw['temporary'] === 'boolean' ? raw['temporary'] : d.temporary,
    seconds: Math.round(clamp(raw['seconds'], LIMITS.seconds.min, LIMITS.seconds.max, d.seconds)),
    inputMode: pick(raw['inputMode'], INPUT_MODES, d.inputMode),
    saveEnabled: typeof raw['saveEnabled'] === 'boolean' ? raw['saveEnabled'] : d.saveEnabled,
    forcePen: typeof raw['forcePen'] === 'boolean' ? raw['forcePen'] : d.forcePen,
    diagnostics: typeof raw['diagnostics'] === 'boolean' ? raw['diagnostics'] : d.diagnostics,
  };
}
