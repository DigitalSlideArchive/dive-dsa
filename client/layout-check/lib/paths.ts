import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

export const layoutRoot = resolve(__dirname, '..');
export const clientRoot = resolve(layoutRoot, '..');
export const reportDir = resolve(layoutRoot, 'report');
export const resultsDir = resolve(reportDir, 'results');
export const screenshotsDir = resolve(reportDir, 'screenshots');

/** `LAYOUT_PORT` wins; otherwise a port derived from this checkout, so worktrees don't collide. */
export function layoutPort(root = clientRoot): number {
  if (process.env.LAYOUT_PORT) return Number(process.env.LAYOUT_PORT);
  return 8900 + (createHash('sha1').update(root).digest().readUInt32BE(0) % 400);
}

export function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Relative key for a checked state: `<viewport>/<scenario>/<state>`. */
export function stateKey(viewport: string, scenario: string, state: string): string {
  return [slug(viewport), slug(scenario), slug(state)].join('/');
}
