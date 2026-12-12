/*
 * Filename: src/content/icons.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/**
 * The one icon set of the bar: simple 24x24 outlines drawn with `currentColor`, so they follow the
 * theme, work inside the shadow root and need no font, image or inline style (strict page CSP).
 * Each icon is a list of SVG elements given as `[tag, attributes]`.
 */
type Part = readonly [tag: 'path' | 'rect' | 'circle' | 'ellipse', attrs: Record<string, string>];

const path = (d: string): Part => ['path', { d }];

export const ICONS = {
  pen: [path('M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z'), path('M14.5 6.5l3 3')],
  highlighter: [path('M14 4l6 6-8 8-6-6z'), path('M6 12l-2 6 4 .5L12 15'), path('M4 21h8')],
  rect: [['rect', { x: '4', y: '6', width: '16', height: '12', rx: '1.5' }]],
  ellipse: [['circle', { cx: '12', cy: '12', r: '8' }]],
  triangle: [path('M12 4l9 15H3z')],
  eraser: [
    path('M4 15l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L11.5 19H7z'),
    path('M9 10l6 6'),
    path('M11.5 19H20'),
  ],
  select: [
    ['rect', { x: '4', y: '4', width: '16', height: '16', rx: '1.5', 'stroke-dasharray': '3 3' }],
  ],
  undo: [path('M9 14L4 9l5-5'), path('M4 9h10a6 6 0 0 1 0 12h-3')],
  redo: [path('M15 14l5-5-5-5'), path('M20 9H10a6 6 0 0 0 0 12h3')],
  /** Delete the selected shape: a small bin inside the dashed selection box. */
  deleteSelected: [
    ['rect', { x: '3', y: '3', width: '18', height: '18', rx: '2', 'stroke-dasharray': '3 3' }],
    path('M8 9h8'),
    path('M10 9V7.5h4V9'),
    path('M9 9l.6 7h4.8l.6-7'),
  ],
  /** Clear everything: a bin with a cross. */
  clear: [
    path('M4 7h16'),
    path('M9 7V4h6v3'),
    path('M6 7l1 13h10l1-13'),
    path('M10 11l4 5'),
    path('M14 11l-4 5'),
  ],
  pause: [
    path('M8 13V6.5a1.5 1.5 0 0 1 3 0V11'),
    path('M11 11V4.5a1.5 1.5 0 0 1 3 0V11'),
    path('M14 11V6.5a1.5 1.5 0 0 1 3 0V12'),
    path(
      'M17 12.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.5a6 6 0 0 1-4.6-2.1L4 14.5a1.6 1.6 0 0 1 2.4-2L8 14',
    ),
  ],
  camera: [path('M4 8h3l2-3h6l2 3h3v11H4z'), ['circle', { cx: '12', cy: '13', r: '3.5' }]],
  settings: [
    path('M4 7h9'),
    path('M17 7h3'),
    path('M4 17h3'),
    path('M11 17h9'),
    ['circle', { cx: '15', cy: '7', r: '2' }],
    ['circle', { cx: '9', cy: '17', r: '2' }],
  ],
  /** Minimizing sends the bar to the left corner, so the arrow points left. */
  collapse: [path('M15 6l-6 6 6 6')],
  expand: [path('M9 6l6 6-6 6')],
  close: [path('M6 6l12 12'), path('M18 6L6 18')],
} as const satisfies Record<string, readonly Part[]>;

export type IconName = keyof typeof ICONS;

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Builds the SVG element of an icon; it inherits the text color and ignores pointer events. */
export function icon(doc: Document, name: IconName): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, 'svg');
  const attrs: Record<string, string> = {
    viewBox: '0 0 24 24',
    width: '22',
    height: '22',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  };
  for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value);
  for (const [tag, partAttrs] of ICONS[name] as readonly Part[]) {
    const part = doc.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(partAttrs)) part.setAttribute(key, value);
    svg.append(part);
  }
  return svg;
}
