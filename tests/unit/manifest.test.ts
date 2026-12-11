/*
 * Filename: tests/unit/manifest.test.ts
 * Created on: December 11, 2026
 * Author: Lucas Araújo <araujolucas@dcc.ufmg.br>
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Manifest {
  manifest_version: number;
  permissions: string[];
  optional_host_permissions: string[];
  host_permissions?: string[];
  content_scripts?: unknown;
  options_ui?: { page: string; open_in_tab?: boolean };
  browser_specific_settings: { gecko: { id: string; strict_min_version: string } };
}

const manifest = JSON.parse(readFileSync('src/manifest.json', 'utf8')) as Manifest;

describe('manifest template (NFR-1)', () => {
  it('is Manifest V3 for Firefox 140 or newer (first with data_collection_permissions)', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(Number.parseInt(manifest.browser_specific_settings.gecko.strict_min_version)).toBe(140);
    expect(manifest.browser_specific_settings.gecko.id).toBe('rabiscador@luk3rr.com');
  });

  it('declares only the minimal permissions and no host access at install', () => {
    expect([...manifest.permissions].sort()).toEqual(['activeTab', 'scripting', 'storage']);
    expect(manifest.optional_host_permissions).toEqual(['<all_urls>']);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.content_scripts).toBeUndefined();
  });

  it('has an options page that opens in a tab', () => {
    expect(manifest.options_ui).toEqual({ page: 'options.html', open_in_tab: true });
  });
});
