import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';

import { clientRoot } from './paths';

/** Turns off motion so measurements are taken on the final layout. */
const STILL_CSS = `
*, *::before, *::after {
  transition: none !important;
  animation: none !important;
  scroll-behavior: auto !important;
}
.v-ripple__container { display: none !important; }
`;

const ROBOTO_WEIGHTS = [100, 300, 400, 500, 700, 900];

function robotoFile(weight: number) {
  return resolve(clientRoot, `node_modules/@fontsource/roboto/files/roboto-latin-${weight}-normal.woff2`);
}

/** Serve Roboto locally so text metrics match on every machine. */
function robotoCss(origin: string) {
  return ROBOTO_WEIGHTS
    .filter((w) => existsSync(robotoFile(w)))
    .map((w) => `@font-face {
  font-family: 'Roboto';
  font-weight: ${w};
  font-display: block;
  src: url(${origin}/__layout_fonts/roboto-${w}.woff2) format('woff2');
}`)
    .join('\n');
}

/**
 * Prepare a page before its first navigation. `LAYOUT_INJECT_CSS` is appended to the page,
 * to try a CSS fix before editing source.
 */
export async function stabilizePage(page: Page, baseURL: string) {
  const { origin } = new URL(baseURL);
  const css = `${STILL_CSS}\n${process.env.LAYOUT_INJECT_CSS ?? ''}`;
  await page.addInitScript((text: string) => {
    const inject = () => {
      if (document.getElementById('__layout-still')) return;
      const style = document.createElement('style');
      style.id = '__layout-still';
      style.textContent = text;
      (document.head || document.documentElement).appendChild(style);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inject);
    else inject();
  }, css);

  await page.route('**/__layout_fonts/*', async (route) => {
    const match = /roboto-(\d+)\.woff2$/.exec(new URL(route.request().url()).pathname);
    const file = match ? robotoFile(Number(match[1])) : '';
    if (!file || !existsSync(file)) {
      await route.fulfill({ status: 404, body: '' });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'font/woff2', body: readFileSync(file) });
  });

  await page.route(
    (url) => url.origin !== origin,
    async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === 'fonts.googleapis.com' && /family=Roboto/i.test(url.search)) {
        await route.fulfill({ status: 200, contentType: 'text/css', body: robotoCss(origin) });
        return;
      }
      await route.abort('blockedbyclient');
    },
  );
}

export async function waitForSettled(page: Page, quietMs = 250) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => undefined);
  await page.waitForTimeout(quietMs);
  await page.evaluate(() => new Promise<void>((done) => {
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  }));
}
