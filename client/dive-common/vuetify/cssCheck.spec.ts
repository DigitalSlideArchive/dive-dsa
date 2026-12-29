/// <reference types="vitest/globals" />
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { checkCss, classNames, utilityClasses } from './cssCheck';

const clientRoot = resolve(__dirname, '../..');
const vuetifyLib = resolve(clientRoot, 'node_modules/vuetify/lib');

function files(dir: string, pattern: RegExp): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : files(path, pattern);
    return pattern.test(entry.name) ? [path] : [];
  });
}

const utilities = utilityClasses(readFileSync(join(vuetifyLib, 'styles/utilities.css'), 'utf-8'));
const vuetifyClasses = classNames(files(vuetifyLib, /\.css$/).map((f) => readFileSync(f, 'utf-8')).join('\n'));

describe('checkCss', () => {
  it('flags a rule that redefines a Vuetify utility class', () => {
    const [finding] = checkCss('a.vue', '<template />\n<style>\n.border { border: 2px solid gray; }\n</style>', utilities, vuetifyClasses);
    expect(finding.line).toBe(3);
    expect(finding.message).toContain('".border" is a Vuetify utility class');
  });

  it('flags a Vuetify 2 class name', () => {
    const [finding] = checkCss('a.scss', '.panel .v-card__title { padding: 0; }', utilities, vuetifyClasses);
    expect(finding.message).toContain('Use ".v-card-title"');
  });

  it('accepts scoped overrides of utility classes', () => {
    expect(checkCss('a.scss', '.panel .border { border: 0; }', utilities, vuetifyClasses)).toEqual([]);
  });

  it('finds no problems in the client styles', () => {
    const findings = ['src', 'dive-common', 'platform']
      .flatMap((dir) => files(join(clientRoot, dir), /\.(vue|scss|css)$/))
      .filter((f) => !f.endsWith('v2-compat.scss'))
      .flatMap((f) => checkCss(relative(clientRoot, f), readFileSync(f, 'utf-8'), utilities, vuetifyClasses))
      .map((f) => `${f.file}:${f.line} ${f.message}`);
    expect(findings).toEqual([]);
  });
});
