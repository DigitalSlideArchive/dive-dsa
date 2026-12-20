/**
 * The only place DIVE-DSA reads `$vuetify`.
 *
 * Today these reads are backed by Vuetify 2. For Vuetify 3/4, rewrite this file
 * to use `useDisplay()`, `useTheme()` and `useLayout()` and keep the returned
 * shapes. Options API components pass `this`; setup() callers use the composables.
 */
import { computed, getCurrentInstance } from 'vue';
import type { Framework } from 'vuetify';

type VuetifyHost = { $vuetify?: Framework } | null | undefined;

/** `$vuetify` for an Options API instance, or undefined when Vuetify is not installed. */
export function readVuetify(vm: VuetifyHost): Framework | undefined {
  return vm?.$vuetify;
}

function useFramework(): () => Framework | undefined {
  const vm = getCurrentInstance();
  return () => readVuetify(vm?.proxy as VuetifyHost);
}

/**
 * Current Vuetify framework object.
 * Safe to call from setup(). Existing annotator code also calls the old
 * `useVuetify()` helper from methods; that path stays on getCurrentInstance().
 */
export function useVuetify(): Framework | undefined {
  return useFramework()();
}

/** Breakpoint state (Vuetify 3: `useDisplay()`). */
export function useDiveDisplay() {
  const vuetify = useFramework();
  return {
    mdAndDown: computed(() => vuetify()?.breakpoint.mdAndDown),
  };
}

/** Theme state (Vuetify 3: `useTheme()`). */
export function useDiveTheme() {
  const vuetify = useFramework();
  return {
    themes: computed(() => vuetify()?.theme.themes),
  };
}

/** Icon names registered on the Vuetify instance. */
export function useDiveIcons() {
  const vuetify = useFramework();
  return {
    values: computed(() => vuetify()?.icons.values),
  };
}
