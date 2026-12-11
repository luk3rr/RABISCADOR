/*
 * Filename: tests/unit/no-network.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..', '..');

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path, ext);
    return ext.test(path) ? [path] : [];
  });
}

// The test hook only exists in the test build and is never published.
const published = files(join(root, 'src'), /\.(ts|html|json)$/).filter(
  (f) => !f.endsWith('test-hook.ts'),
);

describe('no network, no remote code (NFR-2, NFR-3)', () => {
  const sources = published.map((file) => [file, readFileSync(file, 'utf8')] as const);

  it.each([
    ['fetch(', /\bfetch\s*\(/],
    ['XMLHttpRequest', /XMLHttpRequest/],
    ['WebSocket', /\bWebSocket\b/],
    ['sendBeacon', /sendBeacon/],
    ['EventSource', /\bEventSource\b/],
    ['eval(', /\beval\s*\(/],
    ['new Function', /new\s+Function\s*\(/],
    ['importScripts', /importScripts/],
  ])('has no %s in the published sources', (_name, pattern) => {
    const offenders = sources.filter(([, text]) => pattern.test(text)).map(([file]) => file);
    expect(offenders).toEqual([]);
  });

  it('never loads a script or a style from an http(s) address', () => {
    const offenders = sources
      .filter(
        ([file, text]) => /\.(html|json|ts)$/.test(file) && /(src|href)=["']https?:/.test(text),
      )
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });

  it('keeps the options page free of inline scripts and remote links', () => {
    const html = readFileSync(join(root, 'src/options/options.html'), 'utf8');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/);
    expect(html).not.toMatch(/https?:\/\//);
  });
});
