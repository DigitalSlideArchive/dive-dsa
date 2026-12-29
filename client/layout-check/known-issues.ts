import type { RuleId } from './lib/rules';

export interface KnownIssue {
  rule: RuleId;
  /** Matches `LayoutIssue.target`. */
  target: RegExp;
  /** Why this is accepted. */
  reason: string;
}

/**
 * Findings that are intentional or accepted for now. Keep this list short: fix the layout
 * instead where you can, and remove an entry once it no longer matches anything.
 */
export const knownIssues: KnownIssue[] = [];
