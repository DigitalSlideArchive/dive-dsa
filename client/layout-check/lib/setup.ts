import { mkdirSync, rmSync } from 'node:fs';
import type { FullConfig } from '@playwright/test';

import { clientRoot, reportDir } from './paths';

/** Make sure the dev server belongs to this checkout, then clear the previous report. */
export default async function setup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!process.env.LAYOUT_BASE_URL && baseURL) {
    const path = `${clientRoot.replace(/\\/g, '/')}/package.json`.replace(/^\/*/, '/');
    const url = new URL(`/@fs${path}`, baseURL).href;
    const res = await fetch(url).catch(() => null);
    if (!res?.ok) {
      throw new Error(`[layout] The dev server at ${baseURL} is not serving ${clientRoot}. Set LAYOUT_PORT to a free port.`);
    }
  }
  rmSync(reportDir, { recursive: true, force: true });
  mkdirSync(reportDir, { recursive: true });
}
