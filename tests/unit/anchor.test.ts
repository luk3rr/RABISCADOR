/*
 * Filename: tests/unit/anchor.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  anchorForElement,
  cssEscape,
  frameOf,
  resolveAnchorElement,
  selectorFor,
  toLocal,
} from '../../src/content/anchor';

beforeEach(() => {
  document.documentElement.innerHTML = `<head></head><body>
    <div id="box"><p>one</p><p>two</p></div>
    <section><span></span><span></span></section>
  </body>`;
});

describe('selectorFor', () => {
  it('uses the id when it is unique', () => {
    const box = document.getElementById('box');
    expect(box && selectorFor(window, box)).toBe('#box');
  });

  it('builds an nth-of-type path from the nearest id, and finds the element again', () => {
    const second = document.querySelectorAll('#box p')[1];
    expect(second).toBeDefined();
    if (!second) return;
    const selector = selectorFor(window, second);
    expect(selector).toBe('#box > p:nth-of-type(2)');
    expect(document.querySelector(selector)).toBe(second);
  });

  it('falls back to a path from the body when there is no id', () => {
    const span = document.querySelectorAll('section span')[1];
    if (!span) throw new Error('fixture');
    const selector = selectorFor(window, span);
    expect(selector.startsWith('body')).toBe(true);
    expect(document.querySelector(selector)).toBe(span);
  });

  it('ignores a duplicated id', () => {
    document.body.insertAdjacentHTML('beforeend', '<div id="dup"></div><div id="dup"></div>');
    const dup = document.querySelectorAll('#dup')[0];
    if (!dup) throw new Error('fixture');
    expect(selectorFor(window, dup)).not.toBe('#dup');
  });
});

describe('cssEscape', () => {
  it('escapes punctuation and a leading digit', () => {
    expect(cssEscape('a.b:c')).toBe('a\\.b\\:c');
    expect(cssEscape('1x')).toBe('\\31 x');
  });
});

describe('anchors', () => {
  it('is the page when there is no scroll box', () => {
    expect(anchorForElement(window, null)).toEqual({ kind: 'page' });
  });

  it('resolves a box anchor and hides one that no longer exists', () => {
    const box = document.getElementById('box');
    if (!box) throw new Error('fixture');
    const anchor = anchorForElement(window, box);
    expect(anchor).toEqual({ kind: 'box', selector: '#box' });
    expect(resolveAnchorElement(document, anchor)).toBe(box);
    expect(frameOf(window, document, anchor)).not.toBeNull();
    box.remove();
    expect(resolveAnchorElement(document, anchor)).toBeNull();
    expect(frameOf(window, document, anchor)).toBeNull();
  });

  it('survives an invalid selector', () => {
    expect(resolveAnchorElement(document, { kind: 'box', selector: ':::' })).toBeNull();
  });

  it('puts the page origin at minus the scroll offset and converts points', () => {
    const frame = frameOf(window, document, { kind: 'page' });
    expect(frame?.origin).toEqual([-window.scrollX, -window.scrollY]);
    expect(frame && toLocal({ ...frame, origin: [-10, -200] }, 30, 50)).toEqual([40, 250]);
  });
});
