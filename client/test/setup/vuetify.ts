/**
 * Installs DIVE's Vuetify 4 instance on every @vue/test-utils mount, and the
 * browser APIs Vuetify 4 reads that jsdom does not provide.
 */
/* eslint-disable class-methods-use-this, import/no-extraneous-dependencies -- test setup and jsdom shims */
import { config } from '@vue/test-utils';
import { afterEach } from 'vitest';
import createDiveVuetify from 'dive-common/vuetify/createDiveVuetify';

if (typeof window !== 'undefined') {
  if (!('ResizeObserver' in window)) {
    class ResizeObserverStub {
      observe() { /* jsdom has no layout */ }

      unobserve() { /* jsdom has no layout */ }

      disconnect() { /* jsdom has no layout */ }
    }
    Object.assign(window, { ResizeObserver: ResizeObserverStub });
    Object.assign(globalThis, { ResizeObserver: ResizeObserverStub });
  }
  if (!window.matchMedia) {
    window.matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    });
  }
}

config.global.plugins.push(createDiveVuetify());

// The suite is free of `[Vue warn]` output, so keep it that way: a Vue warning fails the test
// that raised it. Warnings are collected and thrown after the test, so app code that catches
// errors cannot hide one.
const vueWarnings: Error[] = [];

config.global.config = {
  ...config.global.config,
  warnHandler: (msg, _instance, trace) => {
    // shallowMount renders stubs as custom elements, and jsdom refuses to set
    // props like `prefix` / `attributes` that clash with read-only DOM
    // properties. That is a stubbing artifact, not an app warning.
    if (/^Failed setting prop ".+" on <[\w-]+-stub>/.test(msg)) return;
    vueWarnings.push(new Error(`[Vue warn]: ${msg}${trace}`));
  },
};

// Warnings with no mounted component (composables called outside setup, a bare `createApp`)
// skip `warnHandler` and go straight to the console.
const { warn } = console;
console.warn = (...args: unknown[]) => {
  if (typeof args[0] === 'string' && args[0].startsWith('[Vue warn]')) {
    vueWarnings.push(new Error(args.map(String).join(' ')));
    return;
  }
  warn(...args);
};

afterEach(() => {
  const [first, ...rest] = vueWarnings.splice(0);
  if (!first) return;
  if (rest.length) first.message += `\n(and ${rest.length} more Vue warning(s) in this test)`;
  throw first;
});
