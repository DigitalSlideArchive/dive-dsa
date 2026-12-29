/**
 * Static checks for CSS that Vuetify 4 silently overrides or no longer applies.
 * `cssCheck.spec.ts` runs them over the client's styles.
 */

/** Vuetify 2 class names that Vuetify 4 renamed. Styles aimed at them do nothing. */
export const RENAMED_CLASSES: Record<string, string> = {
  'v-card__title': 'v-card-title',
  'v-card__text': 'v-card-text',
  'v-card__actions': 'v-card-actions',
  'v-card__subtitle': 'v-card-subtitle',
  'v-list-item__title': 'v-list-item-title',
  'v-list-item__subtitle': 'v-list-item-subtitle',
  'v-list-item__action': 'v-list-item__append',
  'v-list-item__icon': 'v-list-item__prepend',
  'v-input__slot': 'v-field',
  'v-select__slot': 'v-field__field',
  'v-text-field__slot': 'v-field__field',
  'v-select__selections': 'v-field__input',
  'v-input--selection-controls': 'v-selection-control',
  'v-input--selection-controls__input': 'v-selection-control__wrapper',
  'v-expansion-panel-header': 'v-expansion-panel-title',
  'v-expansion-panel-content': 'v-expansion-panel-text',
  'v-expansion-panel-content__wrap': 'v-expansion-panel-text__wrapper',
  'v-tabs-bar': 'v-tabs',
  'v-tab--active': 'v-tab--selected',
  'v-menu__content': 'v-menu > .v-overlay__content',
  'v-dialog__content': 'v-dialog > .v-overlay__content',
  'v-tooltip__content': 'v-tooltip > .v-overlay__content',
  'v-data-table__wrapper': 'v-table__wrapper',
  'v-data-footer': 'v-data-table-footer',
  'v-simple-checkbox': 'v-checkbox-btn',
  'theme--dark': 'v-theme--dark',
  'theme--light': 'v-theme--light',
  'v-application--is-ltr': 'v-locale--is-ltr',
};

export interface CssFinding {
  file: string;
  line: number;
  message: string;
}

const stripComments = (css: string) => css
  .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
  .replace(/(^|[^:'"])\/\/[^\n]*/g, '$1');

/** Single-class selectors Vuetify defines in its utility stylesheet. */
export function utilityClasses(utilitiesCss: string): Set<string> {
  const out = new Set<string>();
  [...utilitiesCss.matchAll(/(?:^|[\s,{}])\.([a-zA-Z][\w-]*)\s*[{,]/gm)].forEach((m) => out.add(m[1]));
  return out;
}

/** Every class name that appears in a stylesheet. */
export function classNames(css: string): Set<string> {
  return new Set([...css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
}

/** The style blocks of a .vue file, or the whole of a stylesheet, with their starting line. */
export function styleBlocks(file: string, source: string): { css: string; line: number }[] {
  if (!file.endsWith('.vue')) return [{ css: source, line: 1 }];
  return [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => ({
    css: m[1],
    line: source.slice(0, m.index! + m[0].indexOf('>') + 1).split('\n').length,
  }));
}

export function checkCss(
  file: string,
  source: string,
  utilities: Set<string>,
  vuetifyClasses: Set<string>,
): CssFinding[] {
  const findings: CssFinding[] = [];
  styleBlocks(file, source).forEach(({ css, line }) => {
    const text = stripComments(css);
    const lineAt = (i: number) => line + text.slice(0, i).split('\n').length - 1;
    [...text.matchAll(/([^{};]+)\{/g)].forEach((m) => {
      const selector = m[1].trim();
      if (!selector || selector.startsWith('@')) return;
      const at = lineAt(m.index! + m[0].indexOf(selector));
      selector.split(',').map((s) => s.trim()).forEach((part) => {
        const single = /^\.([a-zA-Z][\w-]*)$/.exec(part);
        if (single && utilities.has(single[1])) {
          findings.push({
            file,
            line: at,
            message: `".${single[1]}" is a Vuetify utility class, which overrides this rule. Rename it, e.g. ".dive-${single[1]}".`,
          });
        }
        classNames(part).forEach((name) => {
          const renamed = RENAMED_CLASSES[name];
          if (renamed && !vuetifyClasses.has(name)) {
            findings.push({
              file,
              line: at,
              message: `".${name}" is a Vuetify 2 class and matches nothing. Use ".${renamed}".`,
            });
          }
        });
      });
    });
  });
  return findings;
}
