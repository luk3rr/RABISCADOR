/*
 * Filename: tests/unit/messages.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it } from 'vitest';
import { isToggleMessage } from '../../src/shared/messages';

describe('isToggleMessage', () => {
  it('accepts a toggle message', () => {
    expect(isToggleMessage({ type: 'toggle' })).toBe(true);
  });

  it.each([null, undefined, 'toggle', 42, {}, { type: 'other' }])('rejects %j', (value) => {
    expect(isToggleMessage(value)).toBe(false);
  });
});

describe('active-changed and activate messages', () => {
  it('recognizes them and nothing else', async () => {
    const { isActivateMessage, isActiveChangedMessage } = await import('../../src/shared/messages');
    expect(isActiveChangedMessage({ type: 'active-changed', active: true })).toBe(true);
    expect(isActiveChangedMessage({ type: 'active-changed', active: 'yes' })).toBe(false);
    expect(isActiveChangedMessage({ type: 'toggle' })).toBe(false);
    expect(isActivateMessage({ type: 'activate' })).toBe(true);
    expect(isActivateMessage(null)).toBe(false);
  });
});
