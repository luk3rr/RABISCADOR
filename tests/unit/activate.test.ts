/*
 * Filename: tests/unit/activate.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it, vi } from 'vitest';
import { toggleInTab, type ActivationApi } from '../../src/background/activate';

function makeApi(sendToggle = vi.fn().mockResolvedValue({ active: true })) {
  const inject = vi.fn().mockResolvedValue(undefined);
  const api: ActivationApi = { sendToggle, inject };
  return { api, sendToggle, inject };
}

describe('toggleInTab', () => {
  it('toggles without injecting when the content script is already there', async () => {
    const { api, inject, sendToggle } = makeApi();
    await expect(toggleInTab(api, 7)).resolves.toBe(true);
    expect(inject).not.toHaveBeenCalled();
    expect(sendToggle).toHaveBeenCalledWith(7, { type: 'toggle' });
  });

  it('injects the script and toggles again when nobody is listening', async () => {
    const sendToggle = vi
      .fn()
      .mockRejectedValueOnce(new Error('Could not establish connection'))
      .mockResolvedValueOnce({ active: true });
    const { api, inject } = makeApi(sendToggle);
    await expect(toggleInTab(api, 3)).resolves.toBe(true);
    expect(inject).toHaveBeenCalledWith(3);
    expect(sendToggle).toHaveBeenCalledTimes(2);
  });

  it('reports inactive when the toggle gets no answer after injecting', async () => {
    const { api, inject } = makeApi(vi.fn().mockResolvedValue(undefined));
    await expect(toggleInTab(api, 1)).resolves.toBe(false);
    expect(inject).toHaveBeenCalledTimes(1);
  });

  it('reports the state the content script answers', async () => {
    const { api } = makeApi(vi.fn().mockResolvedValue({ active: false }));
    await expect(toggleInTab(api, 1)).resolves.toBe(false);
  });
});
