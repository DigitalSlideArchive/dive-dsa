/* eslint-disable import/no-extraneous-dependencies */
import { loadEnv, searchForWorkspaceRoot } from 'vite';
import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import vuetify from 'vite-plugin-vuetify';
import { gitDescribeSync } from 'git-describe';
import path from 'path';
import packagejson from './package.json';
import { slicerUiDependencies, slicerUiStyles } from './scripts/slicerUi';

const testExcludes = ['**/node_modules/**', '**/dist/**'];
// Jest 27 defaulted to jsdom. Specs that mount Vue, stub canvas, or read
// window still need a DOM; the rest can stay on node.
const domTests = [
  'src/use/useMasks.spec.ts',
  'src/components/controls/EventChart.spec.ts',
  'src/layers/textMeasure.spec.ts',
  'src/layers/AnnotationLayers/AttributeLayer.spec.ts',
  'src/notificatonBus.spec.ts',
  'platform/web-girder/**/*.spec.ts',
  'dive-common/use/useModeManager.segmentation.spec.ts',
];

const rootDir = __dirname;
const slicerRoot = path.resolve(rootDir, '../dive-dsa-slicer/vue-girder-slicer-ui');

function getBase(mode: string, env: Record<string, string>) {
  if (mode !== 'production') {
    return './';
  }
  const configuredBase = env.VUE_APP_STATIC_PATH || '/static/dive/';
  if (configuredBase === './' || configuredBase === '') {
    return configuredBase;
  }
  if (/^https?:\/\//.test(configuredBase)) {
    return configuredBase.endsWith('/') ? configuredBase : `${configuredBase}/`;
  }
  const normalized = configuredBase.replace(/^\.\//, '/');
  const withLeadingSlash = normalized.startsWith('/') ? normalized : `/${normalized}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, '');
  const appEnv = Object.fromEntries(
    Object.entries(env).filter(([key]) => key.startsWith('VUE_APP_')),
  );

  const processEnv = {
    NODE_ENV: mode === 'production' ? 'production' : 'development',
    VUE_APP_GIT_HASH: gitDescribeSync().hash,
    VUE_APP_VERSION: packagejson.version,
    ...appEnv,
  };

  return {
    plugins: [slicerUiStyles(rootDir, slicerRoot), vue(), vuetify({
      autoImport: true,
      styles: { configFile: 'dive-common/vuetify/settings.scss' },
    })],
    base: getBase(mode, env),
    resolve: {
      dedupe: [...slicerUiDependencies, 'vuetify'],
      alias: [
        { find: 'dive-common', replacement: path.resolve(rootDir, 'dive-common') },
        { find: 'vue-media-annotator', replacement: path.resolve(rootDir, 'src') },
        { find: 'src', replacement: path.resolve(rootDir, 'src') },
        { find: 'platform', replacement: path.resolve(rootDir, 'platform') },
        // Built from the slicer UI source in this repository.
        { find: 'vue-girder-slicer-cli-ui', replacement: path.join(slicerRoot, 'src') },
      ],
      preserveSymlinks: false,
    },
    define: {
      'process.env': JSON.stringify(processEnv),
    },
    css: {
      preprocessorOptions: {
        sass: {
          includePaths: [rootDir],
          quietDeps: true,
          silenceDeprecations: ['legacy-js-api', 'import', 'global-builtin', 'slash-div', 'if-function'],
        },
        scss: {
          includePaths: [rootDir],
          quietDeps: true,
          silenceDeprecations: ['legacy-js-api', 'import', 'global-builtin', 'slash-div', 'if-function'],
        },
      },
    },
    server: {
      port: 8080,
      strictPort: true,
      fs: { allow: [searchForWorkspaceRoot(rootDir), slicerRoot] },
      proxy: {
        '/api': {
          target: 'http://localhost:8010',
          secure: false,
          ws: true,
        },
        '/notifications': {
          target: 'http://localhost:8010',
          secure: false,
          ws: true,
        },
      },
    },
    build: {
      sourcemap: true,
    },
    optimizeDeps: {
      include: [
        ...slicerUiDependencies,
        'markdown-it',
        // Vuetify 4 in dev: prebundle the overlay components together, or overlays opened
        // inside a dialog stack behind it (each chunk would get its own z-index stack).
        'vuetify/components/VOverlay',
        'vuetify/components/VDialog',
        'vuetify/components/VMenu',
        'vuetify/components/VSelect',
        'vuetify/components/VTooltip',
      ],
      // onnxruntime (used by transformers.js for SAM2) locates its .wasm next
      // to its own module URL; pre-bundled into node_modules/.vite/deps that
      // path resolves to the SPA fallback and the runtime fails to start.
      exclude: ['onnxruntime-web', 'onnxruntime-web/webgpu'],
    },
    test: {
      globals: true,
      // Vuetify 4 imports its own .css per component. Node cannot load those, so
      // run Vuetify through Vite, which hands CSS to Vitest.
      server: { deps: { inline: ['vuetify'] } },
      setupFiles: ['./test/vitest.setup.ts', './test/setup/vuetify.ts'],
      // vite-plugin-vuetify keeps generated style modules in memory, so modules
      // restored from Vitest's on-disk cache can import styles that no longer exist.
      fsModuleCache: false,
      projects: [
        {
          extends: true,
          test: {
            name: 'node',
            environment: 'node',
            exclude: [...testExcludes, ...domTests],
          },
        },
        {
          extends: true,
          test: {
            name: 'dom',
            environment: 'jsdom',
            include: domTests,
            exclude: testExcludes,
          },
        },
      ],
    },
  };
});
