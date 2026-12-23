/**
 * Temporary Vue 3 stand-in for `vue-girder-slicer-cli-ui@0.1.x` (Vue 2).
 * Phase S replaces this stub with package 0.2.0.
 */
import { defineComponent, h } from 'vue';

export const GirderSlicerTasksIntegrated = defineComponent({
  name: 'GirderSlicerTasksIntegratedStub',
  setup() {
    return () => h('div', { class: 'slicer-ui-stub' }, 'Slicer UI is stubbed until the Vue 3 package lands.');
  },
});

export default {
  install() {
    /* Vue 2 plugin API; Vue 3 app.use is a no-op here. */
  },
};
