/* eslint-disable import/no-extraneous-dependencies */
import { compile, optimize } from '@tailwindcss/node';
import { Scanner } from '@tailwindcss/oxide';
import path from 'path';
import type { Plugin } from 'vite';

/** Packages the slicer UI imports. They resolve from `client/node_modules`. */
export const slicerUiDependencies = [
  '@jamescoyle/vue-icon',
  '@mdi/js',
  '@vueuse/components',
  'axios',
  'jquery',
  'js-cookie',
  'lodash',
  'qs',
  'underscore',
  'vue',
];

/**
 * Compiles the slicer UI's Tailwind stylesheet inside the client build. Only the slicer
 * source is scanned, so client class names do not turn into Tailwind utilities.
 */
export function slicerUiStyles(clientRoot: string, slicerRoot: string): Plugin {
  const stylesheet = path.join(slicerRoot, 'src/tailwind.css');
  return {
    name: 'dive:slicer-ui-styles',
    enforce: 'pre',
    async transform(code, id) {
      if (id.split('?')[0] !== stylesheet) return null;
      const compiler = await compile(code, {
        base: path.dirname(stylesheet),
        from: stylesheet,
        onDependency: (file) => this.addWatchFile(file),
        customCssResolver: async (request) => (request.startsWith('tailwindcss/')
          ? path.join(clientRoot, 'node_modules', request)
          : undefined),
      });
      const scanner = new Scanner({ sources: compiler.sources });
      const candidates = scanner.scan();
      scanner.files.forEach((file) => this.addWatchFile(file));
      return { code: optimize(compiler.build(candidates), { file: stylesheet }).code, map: null };
    },
  };
}
