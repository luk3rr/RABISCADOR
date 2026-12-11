/*
 * Filename: tests/unit/options.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initOptions, type OptionsApi } from '../../src/options/options';
import { PageRepository, type StorageArea } from '../../src/storage/repository';
import type { Item } from '../../src/core/types';

const store: Record<string, unknown> = {};
const area: StorageArea = {
  get: (keys) =>
    Promise.resolve(
      Object.fromEntries(
        (Array.isArray(keys) ? keys : [keys]).filter((k) => k in store).map((k) => [k, store[k]]),
      ),
    ),
  set: (items) => {
    Object.assign(store, items);
    return Promise.resolve();
  },
  remove: (keys) => {
    for (const k of Array.isArray(keys) ? keys : [keys]) Reflect.deleteProperty(store, k);
    return Promise.resolve();
  },
};

const stroke = (id: string): Item => ({
  id,
  kind: 'freehand',
  anchor: { kind: 'page' },
  style: { color: '#000000', width: 3, alpha: 1, glow: 0 },
  points: [
    [0, 0],
    [5, 5],
  ],
});

let auto = false;
let permission = false;
let askResult = true;
let confirmResult = true;
let api: OptionsApi;
const flush = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};

beforeEach(async () => {
  for (const k of Object.keys(store)) Reflect.deleteProperty(store, k);
  auto = false;
  permission = false;
  askResult = true;
  confirmResult = true;
  const repo = new PageRepository(area, () => 1);
  await repo.save('https://a.test/one', [stroke('a')]);
  await repo.save('https://b.test/two', [stroke('b')]);
  api = {
    repo,
    getAutoRestore: () => Promise.resolve(auto),
    setAutoRestore: (v) => {
      auto = v;
      return Promise.resolve();
    },
    requestPermission: () => {
      permission = askResult;
      return Promise.resolve(askResult);
    },
    hasPermission: () => Promise.resolve(permission),
    removePermission: () => {
      permission = false;
      return Promise.resolve();
    },
    confirm: () => confirmResult,
    t: (key, subs) => (subs ? `${key}:${Array.isArray(subs) ? subs.join('/') : subs}` : key),
  };
  const html = readFileSync('src/options/options.html', 'utf8');
  document.documentElement.innerHTML = html
    .replace(/^[\s\S]*?<html[^>]*>/i, '')
    .replace(/<\/html>/i, '');
  await initOptions(document, api);
});

describe('options page (FR-13, FR-14)', () => {
  it('fills the texts from the locale and lists the saved pages', () => {
    expect(document.querySelector('h1')?.textContent).toBe('opt_title');
    expect(document.querySelectorAll('#pages li')).toHaveLength(2);
    expect(document.getElementById('empty')?.hidden).toBe(true);
    expect(document.getElementById('usage')?.textContent).toMatch(/^opt_usage:/);
  });

  it('asks for the permission and turns automatic restore on', async () => {
    const button = document.getElementById('auto') as HTMLButtonElement;
    expect(button.textContent).toBe('opt_auto_on');
    button.click();
    await flush();
    expect(auto).toBe(true);
    expect(permission).toBe(true);
    expect(button.textContent).toBe('opt_auto_off');
    expect(document.getElementById('auto-note')?.textContent).toBe('opt_auto_active');
  });

  it('changes nothing when the permission is refused', async () => {
    askResult = false;
    (document.getElementById('auto') as HTMLButtonElement).click();
    await flush();
    expect(auto).toBe(false);
    expect(document.getElementById('auto-note')?.textContent).toBe('opt_auto_denied');
  });

  it('turns it off and gives the permission back', async () => {
    auto = true;
    permission = true;
    const button = document.getElementById('auto') as HTMLButtonElement;
    await initOptions(document, api);
    button.click();
    await flush();
    expect(auto).toBe(false);
    expect(permission).toBe(false);
  });

  it('forgets one page after a confirmation', async () => {
    const forget = document.querySelector<HTMLButtonElement>('#pages li button');
    confirmResult = false;
    forget?.click();
    await flush();
    expect(document.querySelectorAll('#pages li')).toHaveLength(2);
    confirmResult = true;
    forget?.click();
    await flush();
    expect(document.querySelectorAll('#pages li')).toHaveLength(1);
  });

  it('forgets everything after a confirmation and shows the empty message', async () => {
    const all = document.getElementById('forget-all') as HTMLButtonElement;
    const spy = vi.spyOn(api.repo, 'forgetAll');
    confirmResult = false;
    all.click();
    await flush();
    expect(spy).not.toHaveBeenCalled();
    confirmResult = true;
    all.click();
    await flush();
    expect(spy).toHaveBeenCalled();
    expect(document.querySelectorAll('#pages li')).toHaveLength(0);
    expect(document.getElementById('empty')?.hidden).toBe(false);
    expect(all.hidden).toBe(true);
  });
});
