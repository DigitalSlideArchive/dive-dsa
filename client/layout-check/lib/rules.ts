/** What each layout rule catches and the usual way to fix it. */
export const RULES = {
  'dialog-offscreen': {
    title: 'Dialog extends past the viewport',
    fix: 'Let the dialog size itself: drop fixed heights, and give it a `max-width`. Use `scrollable` on the `v-dialog` so the card body scrolls.',
  },
  'actions-hidden': {
    title: 'Dialog action buttons are not visible',
    fix: 'Make `v-card-title`, `v-card-text` and `v-card-actions` direct children of the `v-card`, and add `scrollable` to the `v-dialog`. Only the body should scroll.',
  },
  'menu-offscreen': {
    title: 'Menu extends past the viewport',
    fix: 'Limit the menu height (`max-height`) or width, or change its `location` so it opens into free space.',
  },
  'overflow-x': {
    title: 'Content spills out of its container horizontally',
    fix: 'Give the child `min-width: 0` or `max-width: 100%`, let the row wrap, or use `no-gutters` on a `v-row` whose negative margin is clipped.',
  },
  'label-overflow': {
    title: 'Field label crosses the edge of its box',
    fix: 'Underlined fields float their label above the input. Add top padding (about 16px) to the bordered box, or use `variant="outlined"`.',
  },
  'control-overlap': {
    title: 'Two controls overlap',
    fix: 'Put the controls in a flex row with a gap, and remove fixed widths or negative margins that pull them together.',
  },
  'control-cramped': {
    title: 'Input is too narrow to use',
    fix: 'Raise the `max-width` on the field or give it a `min-width`, and let the row wrap.',
  },
  'text-clipped': {
    title: 'Text is cut off without an ellipsis',
    fix: 'Let the text wrap, widen its container, or add `text-truncate` with a tooltip if clipping is intended.',
  },
  'page-scroll': {
    title: 'The page scrolls horizontally',
    fix: 'Find the element wider than the viewport and constrain it with `max-width: 100%` or `min-width: 0`.',
  },
  'console-error': {
    title: 'The app raised an error or Vue warning',
    fix: 'Fix the error in the component named in the message. A broken render often leaves part of the UI blank.',
  },
} as const;

export type RuleId = keyof typeof RULES;

export interface LayoutIssue {
  rule: RuleId;
  /** Stable description of the element, used to match known issues. */
  target: string;
  detail: string;
  /** Vue component that rendered the element, when the dev build exposes it. */
  component?: string;
  box?: { x: number; y: number; width: number; height: number };
}
