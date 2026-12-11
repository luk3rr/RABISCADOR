/*
 * Filename: tests/unit/core/settings.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import { fadeFactor, isExpired } from '../../../src/core/fade';
import { createIdGenerator } from '../../../src/core/ids';
import { pageKey } from '../../../src/core/pagekey';
import {
  DEFAULT_SETTINGS,
  PALETTE,
  sanitizeSettings,
  styleGroup,
} from '../../../src/core/settings';

describe('sanitizeSettings', () => {
  it('returns the defaults for anything that is not an object', () => {
    for (const raw of [null, undefined, 3, 'x', [], true]) {
      expect(sanitizeSettings(raw)).toEqual(DEFAULT_SETTINGS);
    }
  });

  it('keeps valid values and normalizes colors', () => {
    const s = sanitizeSettings({
      tool: 'rect',
      colors: { pen: '#ABCDEF', shape: '#000000' },
      widths: { pen: 7.5 },
      alphas: { highlighter: 0.5 },
      glow: 12,
      temporary: true,
      seconds: 5,
      inputMode: 'penOnly',
      saveEnabled: true,
      forcePen: true,
    });
    expect(s.tool).toBe('rect');
    expect(s.colors.pen).toBe('#abcdef');
    expect(s.colors.highlighter).toBe(DEFAULT_SETTINGS.colors.highlighter);
    expect(s.widths.pen).toBe(7.5);
    expect(s.alphas.highlighter).toBe(0.5);
    expect(s.glow).toBe(12);
    expect(s.temporary).toBe(true);
    expect(s.seconds).toBe(5);
    expect(s.inputMode).toBe('penOnly');
    expect(s.saveEnabled).toBe(true);
    expect(s.forcePen).toBe(true);
  });

  it('clamps numbers and drops invalid fields one by one', () => {
    const s = sanitizeSettings({
      tool: 'laser',
      colors: { pen: 'red', highlighter: 5 },
      widths: { pen: 1000, shape: -4, highlighter: NaN },
      alphas: { pen: 5, shape: 0 },
      glow: 99,
      seconds: 99.4,
      inputMode: 'x',
      temporary: 'yes',
      saveEnabled: 1,
      forcePen: null,
    });
    expect(s.tool).toBe('pen');
    expect(s.colors.pen).toBe(DEFAULT_SETTINGS.colors.pen);
    expect(s.widths.pen).toBe(40);
    expect(s.widths.shape).toBe(1);
    expect(s.widths.highlighter).toBe(DEFAULT_SETTINGS.widths.highlighter);
    expect(s.alphas.pen).toBe(1);
    expect(s.alphas.shape).toBe(0.1);
    expect(s.glow).toBe(30);
    expect(s.seconds).toBe(15);
    expect(s.inputMode).toBe('auto');
    expect(s.temporary).toBe(false);
    expect(s.saveEnabled).toBe(false);
    expect(s.forcePen).toBe(false);
  });

  it('ignores data from a newer format', () => {
    expect(sanitizeSettings({ v: 2, tool: 'rect' })).toEqual(DEFAULT_SETTINGS);
  });

  it('maps tools to style groups', () => {
    expect(styleGroup('pen')).toBe('pen');
    expect(styleGroup('highlighter')).toBe('highlighter');
    expect(styleGroup('ellipse')).toBe('shape');
    expect(styleGroup('eraser')).toBe('pen');
    expect(styleGroup('select')).toBe('pen');
    expect(PALETTE.every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
  });
});

describe('fade', () => {
  it('stays opaque, fades over the last 800 ms, then is gone', () => {
    expect(fadeFactor(0, 10_000)).toBe(1);
    expect(fadeFactor(9_600, 10_000)).toBeCloseTo(0.5);
    expect(fadeFactor(10_000, 10_000)).toBe(0);
    expect(fadeFactor(11_000, 10_000)).toBe(0);
    expect(isExpired(10_000, 10_000)).toBe(true);
    expect(isExpired(9_999, 10_000)).toBe(false);
    expect(isExpired(10_000, undefined)).toBe(false);
  });
});

describe('pageKey', () => {
  it('keeps origin, path and query and drops the fragment', () => {
    expect(pageKey('https://Example.COM/a/b?id=3#top')).toBe('https://example.com/a/b?id=3');
    expect(pageKey('https://example.com:443/x')).toBe('https://example.com/x');
    expect(pageKey('http://example.com:8080/')).toBe('http://example.com:8080/');
  });
  it('refuses what is not an http(s) page', () => {
    for (const url of [
      'about:blank',
      'file:///tmp/a.html',
      'moz-extension://x/y',
      'nonsense',
      '',
    ]) {
      expect(pageKey(url)).toBeNull();
    }
  });
});

describe('createIdGenerator', () => {
  it('makes unique, increasing ids from a seedable source', () => {
    const next = createIdGenerator(() => 0.5);
    const seen = new Set([next(), next(), next()]);
    expect(seen.size).toBe(3);
    expect([...seen][0]).toMatch(/^[0-9a-z]{5}-1$/);
    expect(createIdGenerator()()).toMatch(/^[0-9a-z]{5}-1$/);
  });
});
