/*
 * Filename: src/background/restore.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Setting kept in `storage.local`: the user asked for drawings to come back by themselves. */
export const AUTO_RESTORE_KEY = 'autoRestore';
export const RESTORE_SCRIPT_ID = 'rabiscador-restore';

/** The browser calls the restore logic needs; injected so it can be tested without a browser. */
export interface RestoreApi {
  hasHostPermission(): Promise<boolean>;
  autoRestoreWanted(): Promise<boolean>;
  isRegistered(): Promise<boolean>;
  register(): Promise<void>;
  unregister(): Promise<void>;
  /** Injects the content script of the tab in "restore" mode (drawings visible, bar closed). */
  injectRestore(tabId: number): Promise<void>;
}

export type SyncResult = 'registered' | 'unregistered' | 'unchanged';

/**
 * Makes the registered `restore.js` script match what the user wants: present only while the
 * optional host permission is granted and automatic restore is on (FR-13). Runs at startup and
 * whenever the permission or the setting changes, so a revoked permission removes the script.
 */
export async function syncRestoreRegistration(api: RestoreApi): Promise<SyncResult> {
  const wanted = (await api.autoRestoreWanted()) && (await api.hasHostPermission());
  const registered = await api.isRegistered();
  if (wanted && !registered) {
    await api.register();
    return 'registered';
  }
  if (!wanted && registered) {
    await api.unregister();
    return 'unregistered';
  }
  return 'unchanged';
}

/** Shows the saved drawings in a tab, when restoring is still wanted and allowed. */
export async function restoreInTab(api: RestoreApi, tabId: number): Promise<boolean> {
  if (!(await api.autoRestoreWanted()) || !(await api.hasHostPermission())) return false;
  await api.injectRestore(tabId);
  return true;
}
