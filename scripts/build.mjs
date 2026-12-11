/*
 * Filename: build.mjs
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 *
 * Bundles the extension into a folder. `node scripts/build.mjs` writes dist/ (the published
 * package); `--test` writes dist-test/, which adds a content script that WebDriver tests use
 * to turn the extension on (ADR-8). The published package never contains the test hook.
 */
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isTest = process.argv.includes('--test');
const out = resolve(root, isTest ? 'dist-test' : 'dist');

const entries = {
  background: 'src/background/main.ts',
  content: 'src/content/main.ts',
  restore: 'src/content/restore.ts',
  options: 'src/options/main.ts',
};
if (isTest) entries['test-hook'] = 'src/content/test-hook.ts';

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

await build({
  entryPoints: Object.fromEntries(
    Object.entries(entries).map(([name, file]) => [name, resolve(root, file)]),
  ),
  outdir: out,
  bundle: true,
  format: 'iife',
  target: 'firefox128',
  platform: 'browser',
  minify: false,
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'warning',
});

const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
const manifest = JSON.parse(await readFile(resolve(root, 'src/manifest.json'), 'utf8'));
manifest.version = pkg.version;
if (isTest) {
  // WebDriver cannot click the toolbar button, so the test build holds the access that
  // `activeTab` gives the published one after a click (needed by tabs.capture*).
  manifest.host_permissions = ['<all_urls>'];
  manifest.content_scripts = [
    {
      matches: ['http://127.0.0.1/*'],
      js: ['content.js', 'test-hook.js'],
      run_at: 'document_idle',
    },
  ];
}
await writeFile(resolve(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

await cp(resolve(root, 'src/options/options.html'), resolve(out, 'options.html'));
await cp(resolve(root, 'src/_locales'), resolve(out, '_locales'), { recursive: true });
await cp(resolve(root, 'src/icons'), resolve(out, 'icons'), { recursive: true });
console.log(`Built ${isTest ? 'test ' : ''}extension ${pkg.version} into ${out}`);
