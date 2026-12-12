/*
 * Filename: tests/unit/keep-on.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  onTabClosed,
  onTabLoaded,
  originOf,
  recordActive,
  type KeepOnApi,
} from '../../src/background/keep-on';

let tabs: Map<number, string>;
let permission: boolean;
let api: KeepOnApi;
const activate = vi.fn(() => Promise.resolve());

beforeEach(() => {
  tabs = new Map();
  permission = true;
  activate.mockClear();
  api = {
    getOrigin: (id) => Promise.resolve(tabs.get(id)),
    setOrigin: (id, origin) => {
      tabs.set(id, origin);
      return Promise.resolve();
    },
    removeOrigin: (id) => {
      tabs.delete(id);
      return Promise.resolve();
    },
    hasHostPermission: () => Promise.resolve(permission),
    activate,
  };
});

describe('originOf', () => {
  it('gives the origin of web pages only', () => {
    expect(originOf('https://example.com/a/b?c#d')).toBe('https://example.com');
    expect(originOf('http://localhost:8080/x')).toBe('http://localhost:8080');
    expect(originOf('about:blank')).toBeUndefined();
    expect(originOf('file:///tmp/a.html')).toBeUndefined();
    expect(originOf(undefined)).toBeUndefined();
    expect(originOf('not a url')).toBeUndefined();
  });
});

describe('keeping Rabiscador on', () => {
  it('remembers the site when turned on and forgets the tab when turned off', async () => {
    await recordActive(api, 1, 'https://example.com/page', true);
    expect(tabs.get(1)).toBe('https://example.com');
    await recordActive(api, 1, 'https://example.com/page', false);
    expect(tabs.has(1)).toBe(false);
  });

  it('does not remember pages that are not on the web', async () => {
    await recordActive(api, 1, 'about:reader', true);
    expect(tabs.has(1)).toBe(false);
  });

  it('turns it on again after a reload of a remembered tab', async () => {
    await recordActive(api, 1, 'https://example.com/page', true);
    expect(await onTabLoaded(api, 1, 'https://example.com/page')).toBe('reactivated');
    expect(activate).toHaveBeenCalledWith(1);
  });

  it('also follows links inside the same site', async () => {
    await recordActive(api, 1, 'https://example.com/a', true);
    expect(await onTabLoaded(api, 1, 'https://example.com/b/c')).toBe('reactivated');
  });

  it('forgets the tab on another site, and does not come back when returning', async () => {
    await recordActive(api, 1, 'https://example.com/a', true);
    expect(await onTabLoaded(api, 1, 'https://other.org/')).toBe('forgotten');
    expect(await onTabLoaded(api, 1, 'https://example.com/a')).toBe('skipped');
    expect(activate).not.toHaveBeenCalled();
  });

  it('does nothing for a tab that was never on', async () => {
    expect(await onTabLoaded(api, 9, 'https://example.com/')).toBe('skipped');
    expect(activate).not.toHaveBeenCalled();
  });

  it('does nothing without the all-sites permission, and keeps the memory', async () => {
    await recordActive(api, 1, 'https://example.com/a', true);
    permission = false;
    expect(await onTabLoaded(api, 1, 'https://example.com/a')).toBe('skipped');
    expect(activate).not.toHaveBeenCalled();
    expect(tabs.has(1)).toBe(true);
  });

  it('keeps the memory when the address is hidden (no host access)', async () => {
    await recordActive(api, 1, 'https://example.com/a', true);
    expect(await onTabLoaded(api, 1, undefined)).toBe('skipped');
    expect(tabs.has(1)).toBe(true);
  });

  it('forgets a tab when it is closed', async () => {
    await recordActive(api, 1, 'https://example.com/a', true);
    await onTabClosed(api, 1);
    expect(tabs.size).toBe(0);
  });
});
