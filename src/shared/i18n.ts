/*
 * Filename: src/shared/i18n.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/** Thin wrapper over `browser.i18n` so UI code never holds a literal string. */

/** Returns the localized message for `key`, or the key itself when it is missing. */
export function t(key: string, substitutions?: string | string[]): string {
  const message = browser.i18n.getMessage(key, substitutions);
  return message === '' ? key : message;
}
