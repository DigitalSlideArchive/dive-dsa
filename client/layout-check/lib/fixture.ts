import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test as base, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import { knownIssues } from '../known-issues';
import { auditLayout } from './audit';
import { installMockApi } from './mockApi';
import type { MockApiHandle, MockRoutes } from './mockApi';
import { resultsDir, screenshotsDir, stateKey } from './paths';
import { RULES } from './rules';
import type { LayoutIssue } from './rules';
import { stabilizePage, waitForSettled } from './stabilize';

export interface Layout {
  /** Install API fixtures for this scenario. Call before `page.goto`. */
  mock(routes: MockRoutes): Promise<MockApiHandle>;
  /** Audit the current page state. */
  check(state: string): Promise<void>;
}

export interface StateResult {
  key: string;
  issues: LayoutIssue[];
  known: LayoutIssue[];
  screenshot?: string;
}

function writeJson(file: string, data: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

/** Messages that come from the mocked environment rather than the app. */
const IGNORED_CONSOLE = [
  /WebGL|GL Driver Message/,
  /Failed to load resource/,
  /net::ERR_BLOCKED_BY_CLIENT/,
];

export const test = base.extend<{ layout: Layout }>({
  layout: async ({ page, baseURL }, use, testInfo) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      const text = msg.text();
      if (IGNORED_CONSOLE.some((re) => re.test(text))) return;
      if (msg.type() === 'error' || text.startsWith('[Vue warn]')) errors.push(text.slice(0, 300));
    });
    page.on('pageerror', (err) => errors.push(String(err).slice(0, 300)));

    await stabilizePage(page, baseURL ?? 'http://localhost');
    let api = null as MockApiHandle | null;

    const layout: Layout = {
      async mock(routes) {
        api = await installMockApi(page, routes);
        return api;
      },
      async check(state) {
        const key = stateKey(testInfo.project.name, testInfo.title, state);
        await waitForSettled(page);
        const found = await page.evaluate(auditLayout);
        [...new Set(errors.splice(0))].forEach((text) => {
          found.push({ rule: 'console-error', target: text.split('\n')[0].slice(0, 120), detail: text });
        });

        const isKnown = (i: LayoutIssue) => knownIssues.some((k) => k.rule === i.rule && k.target.test(i.target));
        const issues = found.filter((i) => !isKnown(i));
        const known = found.filter(isKnown);
        const result: StateResult = { key, issues, known };

        if (issues.length || process.env.LAYOUT_SCREENSHOTS === 'all') {
          const file = resolve(screenshotsDir, `${key}.png`);
          mkdirSync(dirname(file), { recursive: true });
          await page.evaluate((boxes) => {
            boxes.forEach((b, n) => {
              if (!b) return;
              const mark = document.createElement('div');
              mark.className = '__layout-mark';
              mark.textContent = String(n + 1);
              Object.assign(mark.style, {
                position: 'fixed', left: `${b.x}px`, top: `${b.y}px`, width: `${b.width}px`, height: `${b.height}px`,
                outline: '2px solid #ff1744', zIndex: '2147483647', pointerEvents: 'none',
                color: '#fff', font: 'bold 11px sans-serif',
              });
              document.body.appendChild(mark);
            });
          }, issues.map((i) => i.box ?? null));
          await page.screenshot({ path: file });
          await page.evaluate(() => document.querySelectorAll('.__layout-mark').forEach((m) => m.remove()));
          result.screenshot = `screenshots/${key}.png`;
        }
        writeJson(resolve(resultsDir, `${key}.json`), result);

        if (process.env.LAYOUT_REPORT_ONLY !== '1') {
          const summary = issues.map((i) => `[${i.rule}] ${i.target}: ${i.detail}`
            + `${i.component ? ` (${i.component})` : ''}\n    fix: ${RULES[i.rule].fix}`);
          expect.soft(summary, `${key} has layout issues`).toEqual([]);
        }
      },
    };
    await use(layout);

    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach('layout-diagnostics', {
        body: JSON.stringify({
          url: page.url(),
          unmockedRequests: [...new Set(api?.unmocked ?? [])],
          console: errors,
        }, null, 2),
        contentType: 'application/json',
      });
    }
  },
});

export { expect };
export type { Page };
