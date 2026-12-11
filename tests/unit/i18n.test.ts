/*
 * Filename: tests/unit/i18n.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '../../src/shared/i18n';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('t', () => {
  it('returns the localized message', () => {
    vi.stubGlobal('browser', { i18n: { getMessage: () => 'Olá' } });
    expect(t('greeting')).toBe('Olá');
  });

  it('falls back to the key when the message is missing', () => {
    vi.stubGlobal('browser', { i18n: { getMessage: () => '' } });
    expect(t('missing_key')).toBe('missing_key');
  });
});
