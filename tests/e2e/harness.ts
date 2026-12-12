/*
 * Filename: tests/e2e/harness.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

/**
 * WebDriver harness: a real Firefox with a throwaway profile, the test build of the extension
 * installed temporarily, and a local server for the test pages. It never touches a real profile.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Builder, type WebDriver } from 'selenium-webdriver';
import { Command, Name } from 'selenium-webdriver/lib/command.js';
import firefox from 'selenium-webdriver/firefox.js';

const root = resolve(import.meta.dirname, '..', '..');

export type PointerKind = 'pen' | 'touch' | 'mouse';

export interface PointerStep {
  type: 'pointerMove' | 'pointerDown' | 'pointerUp' | 'pause';
  x?: number;
  y?: number;
  button?: number;
  duration?: number;
  origin?: 'viewport';
}

export interface Harness {
  driver: WebDriver;
  baseUrl: string;
  /** Where Firefox saves downloads (a throwaway folder, removed on close). */
  downloadDir: string;
  /** Runs a pointer action sequence with the given pointer type. */
  perform(kind: PointerKind, steps: PointerStep[]): Promise<void>;
  /** Draws a straight segment with the given pointer (down, a few moves, up). */
  drag(
    kind: PointerKind,
    from: [number, number],
    to: [number, number],
    button?: number,
  ): Promise<void>;
  /** Asks the test hook to toggle the extension and waits for the UI to match. */
  toggle(): Promise<void>;
  /** Asks the test hook to turn the extension on (idempotent: a reload may have done it already). */
  activate(): Promise<void>;
  /** Applies a partial settings object through the test hook. */
  settings(partial: Record<string, unknown>): Promise<void>;
  /** Writes values into storage.local through the test hook. */
  storage(values: Record<string, unknown>): Promise<void>;
  /** Number of items in the scene, as published by the host element. */
  items(): Promise<number>;
  /** Non-transparent pixels in the live and fixed canvases (-1 when there is no canvas). */
  ink(): Promise<number>;
  close(): Promise<void>;
}

/** The Ubuntu snap build of Firefox, where `/usr/bin/firefox` is only a launcher script. */
const SNAP_FIREFOX = '/snap/firefox/current/usr/lib/firefox/firefox';

/**
 * A new empty profile directory. The snap Firefox cannot read the system temp directory, so it
 * goes in the snap's own shared folder when that exists. It is never the user's real profile.
 */
function makeThrowawayProfileDir(): string {
  const snapCommon = join(homedir(), 'snap', 'firefox', 'common');
  if (existsSync(snapCommon)) {
    const base = join(snapCommon, 'rabiscador-test-profiles');
    mkdirSync(base, { recursive: true });
    return mkdtempSync(join(base, 'profile-'));
  }
  return mkdtempSync(join(tmpdir(), 'rabiscador-profile-'));
}

/** Dispatches a pen stroke as PointerEvents: down, eight moves, up. `button` > 0 sets `buttons`. */
const SYNTHETIC_PEN = `
  const [from, to, button] = arguments;
  const buttons = button === 2 ? 2 : button === 5 ? 32 : 0;
  const fire = (type, x, y, down) => {
    const target = document.elementFromPoint(x, y) || document.body;
    target.dispatchEvent(new PointerEvent(type, {
      pointerId: 77, pointerType: 'pen', isPrimary: true, bubbles: true, cancelable: true,
      composed: true, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0,
      buttons: down ? (buttons || 1) : 0, pressure: down ? 0.5 : 0,
    }));
  };
  fire('pointerdown', from[0], from[1], true);
  for (let i = 1; i <= 8; i++) {
    fire('pointermove', Math.round(from[0] + (to[0] - from[0]) * i / 8),
         Math.round(from[1] + (to[1] - from[1]) * i / 8), true);
  }
  fire('pointerup', to[0], to[1], false);
`;

function serve(): Promise<{ server: Server; baseUrl: string }> {
  const pagesDir = resolve(root, 'tests/e2e/pages');
  const server = createServer((request, response) => {
    const name = (request.url ?? '/').split('?')[0] ?? '/';
    const file = name === '/' ? 'index.html' : name.slice(1).replace(/\.\.+/g, '');
    try {
      const body = readFileSync(join(pagesDir, file));
      const headers: Record<string, string> = { 'content-type': 'text/html; charset=utf-8' };
      // A page that forbids inline styles and any non-self script, to exercise the strictest case.
      if (file === 'csp.html') {
        headers['content-security-policy'] =
          "default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self' data: blob:";
      }
      response.writeHead(200, headers);
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end('not found');
    }
  });
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolvePromise({ server, baseUrl: `http://127.0.0.1:${String(port)}` });
    });
  });
}

export async function startHarness(): Promise<Harness> {
  const { server, baseUrl } = await serve();
  // Chrome-privileged scripts send real pen events, which WebDriver actions cannot (see docs).
  process.env['MOZ_REMOTE_ALLOW_SYSTEM_ACCESS'] = '1';
  const profileDir = makeThrowawayProfileDir();
  const downloadDir = join(profileDir, 'downloads');
  mkdirSync(downloadDir, { recursive: true });
  const ffOptions = new firefox.Options();
  // Touch events are off on desktop builds without a touch screen; the tests need them.
  ffOptions.setPreference('dom.w3c_touch_events.enabled', 1);
  ffOptions.setPreference('browser.download.folderList', 2);
  ffOptions.setPreference('browser.download.dir', downloadDir);
  ffOptions.setPreference('browser.download.useDownloadDir', true);
  ffOptions.setPreference('browser.helperApps.neverAsk.saveToDisk', 'image/png');
  ffOptions.addArguments('-headless', '-profile', profileDir);
  const binary = process.env['FIREFOX_BIN'] ?? SNAP_FIREFOX;
  if (existsSync(binary)) ffOptions.setBinary(binary);
  const builder = new Builder().forBrowser('firefox').setFirefoxOptions(ffOptions);
  const geckodriver = process.env['GECKODRIVER_PATH'];
  if (geckodriver) builder.setFirefoxService(new firefox.ServiceBuilder(geckodriver));
  const driver = await builder.build();
  // Newer than the bundled type definitions, hence the local signature.
  const installable = driver as unknown as {
    installWebExtension(path: string, options: { permanent: boolean }): Promise<unknown>;
  };
  await installable.installWebExtension(resolve(root, 'dist-test'), { permanent: false });

  const perform = async (kind: PointerKind, steps: PointerStep[]): Promise<void> => {
    const command = new Command(Name.ACTIONS).setParameter('actions', [
      {
        type: 'pointer',
        id: `${kind}-1`,
        parameters: { pointerType: kind },
        actions: steps.map((step) => ({ origin: 'viewport', ...step })),
      },
    ]);
    await driver.execute(command);
    await driver.execute(new Command(Name.CLEAR_ACTIONS));
  };

  return {
    driver,
    baseUrl,
    downloadDir,
    perform,
    async drag(kind, from, to, button = 0) {
      if (kind === 'pen') {
        // Firefox WebDriver has no pen pointers (Marionette: "Unimplemented pointerMove for
        // pointerType pen") and native pen injection crashes it on Linux, so pen events are
        // synthesized as PointerEvents. The real pen pipeline is checked on Android (adb stylus).
        await driver.executeScript(SYNTHETIC_PEN, from, to, button === 0 ? 0 : button);
        return;
      }
      const steps: PointerStep[] = [
        { type: 'pointerMove', x: from[0], y: from[1], duration: 0 },
        { type: 'pointerDown', button },
      ];
      for (let i = 1; i <= 8; i++) {
        steps.push({
          type: 'pointerMove',
          x: Math.round(from[0] + ((to[0] - from[0]) * i) / 8),
          y: Math.round(from[1] + ((to[1] - from[1]) * i) / 8),
          duration: 10,
        });
      }
      steps.push({ type: 'pointerUp', button });
      await perform(kind, steps);
    },
    async toggle() {
      await driver.wait(
        async () =>
          await driver.executeScript<boolean>(
            "return document.documentElement.dataset.rabiscadorHook === '1'",
          ),
        10000,
      );
      await driver.executeScript(
        "document.dispatchEvent(new CustomEvent('rabiscador-test-toggle'))",
      );
    },
    async activate() {
      await driver.wait(
        async () =>
          await driver.executeScript<boolean>(
            "return document.documentElement.dataset.rabiscadorHook === '1'",
          ),
        10000,
      );
      await driver.executeScript("document.dispatchEvent(new CustomEvent('rabiscador-test-on'))");
    },
    async settings(partial) {
      await driver.executeScript(
        "document.dispatchEvent(new CustomEvent('rabiscador-test-settings', { detail: arguments[0] }))",
        JSON.stringify(partial),
      );
    },
    async storage(values) {
      await driver.executeScript(
        "document.dispatchEvent(new CustomEvent('rabiscador-test-storage', { detail: arguments[0] }))",
        JSON.stringify(values),
      );
    },
    async items() {
      return driver.executeScript<number>(
        "const h = document.getElementById('rabiscador-host'); return h ? Number(h.dataset.items || 0) : -1",
      );
    },
    async ink() {
      return driver.executeScript<number>(`
        const cs = document.querySelectorAll('canvas');
        if (!cs.length) return -1;
        let n = 0;
        for (const c of cs) {
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
        }
        return n;
      `);
    },
    async close() {
      await driver.quit();
      server.close();
      rmSync(profileDir, { recursive: true, force: true });
    },
  };
}
