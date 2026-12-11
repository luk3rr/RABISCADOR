/*
 * Filename: tests/unit/locales.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..', '..');
const load = (locale: string): Record<string, { message: string }> =>
  JSON.parse(readFileSync(join(root, 'src/_locales', locale, 'messages.json'), 'utf8')) as Record<
    string,
    { message: string }
  >;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith('.ts') ? [path] : [];
  });
}

describe('locales (NFR-9)', () => {
  const en = load('en');
  const pt = load('pt_BR');

  it('have exactly the same keys', () => {
    expect(Object.keys(pt).sort()).toEqual(Object.keys(en).sort());
  });

  it('have a non-empty message for every key', () => {
    for (const messages of [en, pt]) {
      for (const [key, value] of Object.entries(messages)) {
        expect(value.message.trim(), key).not.toBe('');
      }
    }
  });

  it('define every key the code asks for', () => {
    const used = new Set<string>();
    for (const file of sources(join(root, 'src'))) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\bt\(\s*['`]([a-z_]+?)(?:['`]|\$\{)/g)) {
        if (match[1]) used.add(match[1]);
      }
    }
    // Keys built from a prefix, such as `tool_${tool}` and `mode_${mode}`.
    const prefixes = [...used].filter((key) => key.endsWith('_'));
    const concrete = [...used].filter((key) => !key.endsWith('_'));
    for (const key of concrete) expect(en, key).toHaveProperty(key);
    for (const prefix of prefixes) {
      expect(
        Object.keys(en).some((key) => key.startsWith(prefix)),
        prefix,
      ).toBe(true);
    }
  });

  it('keep the browser locale codes the manifest expects', () => {
    const manifest = readFileSync(join(root, 'src/manifest.json'), 'utf8');
    expect(manifest).toContain('__MSG_ext_name__');
  });
});
