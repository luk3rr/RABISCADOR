/*
 * Filename: src/options/options.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { STORAGE_LIMIT_BYTES } from '../core/serialize';
import { AUTO_RESTORE_KEY } from '../background/restore';
import { PageRepository } from '../storage/repository';

/** What the options page needs from the browser; a fake in tests. */
export interface OptionsApi {
  readonly repo: PageRepository;
  getAutoRestore(): Promise<boolean>;
  setAutoRestore(value: boolean): Promise<void>;
  requestPermission(): Promise<boolean>;
  hasPermission(): Promise<boolean>;
  removePermission(): Promise<void>;
  confirm(text: string): boolean;
  t(key: string, substitutions?: string | string[]): string;
}

const megabytes = (bytes: number): string => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

function element(doc: Document, id: string): HTMLElement {
  const el = doc.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

/** Fills the static texts and wires the controls of the options page (FR-13, FR-14). */
export async function initOptions(doc: Document, api: OptionsApi): Promise<void> {
  for (const el of Array.from(doc.querySelectorAll<HTMLElement>('[data-i18n]'))) {
    el.textContent = api.t(el.dataset['i18n'] ?? '');
  }
  const autoButton = element(doc, 'auto') as HTMLButtonElement;
  const autoNote = element(doc, 'auto-note');
  const list = element(doc, 'pages');
  const empty = element(doc, 'empty');
  const usage = element(doc, 'usage');
  const forgetAll = element(doc, 'forget-all') as HTMLButtonElement;

  const renderAuto = async (): Promise<boolean> => {
    // Automatic restore is on only while the setting AND the permission are both there.
    const on = (await api.getAutoRestore()) && (await api.hasPermission());
    autoButton.textContent = api.t(on ? 'opt_auto_off' : 'opt_auto_on');
    autoNote.textContent = on ? api.t('opt_auto_active') : '';
    return on;
  };

  const renderPages = async (): Promise<void> => {
    const index = await api.repo.index();
    const pages = Object.entries(index.pages).sort(([, a], [, b]) => b.updatedAt - a.updatedAt);
    list.replaceChildren();
    for (const [key, info] of pages) {
      const item = doc.createElement('li');
      const url = doc.createElement('span');
      url.className = 'url';
      url.textContent = `${key} (${megabytes(info.bytes)})`;
      const button = doc.createElement('button');
      button.type = 'button';
      button.textContent = api.t('opt_forget');
      button.addEventListener('click', () => {
        if (!api.confirm(api.t('opt_forget_one_confirm'))) return;
        void api.repo.forget(key).then(renderPages);
      });
      item.append(url, button);
      list.append(item);
    }
    empty.hidden = pages.length > 0;
    forgetAll.hidden = pages.length === 0;
    usage.textContent = api.t('opt_usage', [
      megabytes(index.totalBytes),
      megabytes(STORAGE_LIMIT_BYTES),
    ]);
  };

  autoButton.addEventListener('click', () => {
    void (async () => {
      if (await renderAuto()) {
        await api.setAutoRestore(false);
        await api.removePermission();
      } else if (await api.requestPermission()) {
        await api.setAutoRestore(true);
      } else {
        autoNote.textContent = api.t('opt_auto_denied');
        return;
      }
      await renderAuto();
    })();
  });

  forgetAll.addEventListener('click', () => {
    if (!api.confirm(api.t('opt_forget_all_confirm'))) return;
    void api.repo.forgetAll().then(renderPages);
  });

  await Promise.all([renderAuto(), renderPages()]);
}

/** The real browser behind the page; only the bundle entry point uses it. */
export function browserOptionsApi(): OptionsApi {
  const origins = { origins: ['<all_urls>'] };
  return {
    repo: new PageRepository(browser.storage.local),
    getAutoRestore: async () => {
      const stored = await browser.storage.local.get(AUTO_RESTORE_KEY);
      return stored[AUTO_RESTORE_KEY] === true;
    },
    setAutoRestore: (value) => browser.storage.local.set({ [AUTO_RESTORE_KEY]: value }),
    // The request must run straight from the click, so the caller awaits nothing before it.
    requestPermission: () => browser.permissions.request(origins),
    hasPermission: () => browser.permissions.contains(origins),
    removePermission: async () => {
      await browser.permissions.remove(origins);
    },
    confirm: (text) => window.confirm(text),
    t: (key, substitutions) => browser.i18n.getMessage(key, substitutions) || key,
  };
}
