/*
 * Filename: src/content/force-style.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/**
 * Sets inline styles with `!important`, so that a page rule such as `* { display: none !important }`
 * cannot hide or move the extension's own elements. The CSSOM is used (not a `style` attribute
 * string), so a strict page CSP does not block it.
 */
export function forceStyle(element: HTMLElement, styles: Readonly<Record<string, string>>): void {
  for (const [property, value] of Object.entries(styles)) {
    element.style.setProperty(property, value, 'important');
  }
}
