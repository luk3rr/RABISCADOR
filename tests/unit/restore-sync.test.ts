/*
 * Filename: tests/unit/restore-sync.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { describe, expect, it, vi } from 'vitest';
import {
  restoreInTab,
  syncRestoreRegistration,
  type RestoreApi,
} from '../../src/background/restore';

function api(over: { wanted?: boolean; permission?: boolean; registered?: boolean } = {}) {
  const fake = {
    hasHostPermission: vi.fn(() => Promise.resolve(over.permission ?? true)),
    autoRestoreWanted: vi.fn(() => Promise.resolve(over.wanted ?? true)),
    isRegistered: vi.fn(() => Promise.resolve(over.registered ?? false)),
    register: vi.fn(() => Promise.resolve()),
    unregister: vi.fn(() => Promise.resolve()),
    injectRestore: vi.fn(() => Promise.resolve()),
  };
  return fake satisfies RestoreApi;
}

describe('syncRestoreRegistration (FR-13, R4)', () => {
  it('registers the script when it is wanted, allowed and not registered yet', async () => {
    const fake = api();
    expect(await syncRestoreRegistration(fake)).toBe('registered');
    expect(fake.register).toHaveBeenCalled();
  });

  it('leaves a correct registration alone', async () => {
    const fake = api({ registered: true });
    expect(await syncRestoreRegistration(fake)).toBe('unchanged');
    expect(fake.register).not.toHaveBeenCalled();
    const idle = api();
    idle.autoRestoreWanted.mockResolvedValue(false);
    expect(await syncRestoreRegistration(idle)).toBe('unchanged');
  });

  it('removes the script when the permission is revoked', async () => {
    const fake = api({ registered: true, permission: false });
    expect(await syncRestoreRegistration(fake)).toBe('unregistered');
    expect(fake.unregister).toHaveBeenCalled();
  });

  it('removes the script when the user turns the setting off', async () => {
    const fake = api({ registered: true, wanted: false });
    expect(await syncRestoreRegistration(fake)).toBe('unregistered');
  });

  it('does not register without the permission', async () => {
    const fake = api({ permission: false });
    expect(await syncRestoreRegistration(fake)).toBe('unchanged');
    expect(fake.register).not.toHaveBeenCalled();
  });
});

describe('restoreInTab', () => {
  it('injects the content script when restoring is wanted and allowed', async () => {
    const fake = api();
    expect(await restoreInTab(fake, 7)).toBe(true);
    expect(fake.injectRestore).toHaveBeenCalledWith(7);
  });

  it('does nothing when the setting or the permission is gone', async () => {
    expect(await restoreInTab(api({ wanted: false }), 7)).toBe(false);
    const noPermission = api({ permission: false });
    expect(await restoreInTab(noPermission, 7)).toBe(false);
    expect(noPermission.injectRestore).not.toHaveBeenCalled();
  });
});
