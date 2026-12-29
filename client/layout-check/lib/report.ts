import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { knownIssues } from '../known-issues';
import type { StateResult } from './fixture';
import { reportDir, resultsDir } from './paths';
import { RULES } from './rules';
import type { LayoutIssue } from './rules';

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

/** Write `report/summary.md`: one entry per distinct issue, with where it is and how to fix it. */
export default function writeReport() {
  const results: StateResult[] = walk(resultsDir).map((f) => JSON.parse(readFileSync(f, 'utf-8')));
  const grouped = new Map<string, { issue: LayoutIssue; states: StateResult[] }>();
  results.forEach((r) => r.issues.forEach((issue) => {
    const k = `${issue.rule}|${issue.target}`;
    const entry = grouped.get(k) ?? { issue, states: [] };
    entry.states.push(r);
    grouped.set(k, entry);
  }));

  const lines = [
    '# Layout check',
    '',
    `${results.length} states checked, ${grouped.size} distinct issue(s).`,
    '',
  ];
  const entries = [...grouped.values()].sort((a, b) => (
    (a.issue.component ?? '~').localeCompare(b.issue.component ?? '~') || a.issue.rule.localeCompare(b.issue.rule)
  ));
  entries.forEach(({ issue, states }) => {
    const rule = RULES[issue.rule];
    lines.push(
      `## ${rule.title}`,
      '',
      `- Rule: \`${issue.rule}\``,
      `- Element: \`${issue.target}\``,
      `- Component: ${issue.component ? `\`${issue.component}\`` : 'unknown'}`,
      `- Found: ${issue.detail.replace(/\n/g, ' ')}`,
      `- Fix: ${rule.fix}`,
      `- Seen in: ${states.slice(0, 3).map((s) => (s.screenshot ? `[${s.key}](${s.screenshot})` : s.key)).join(', ')}`
        + (states.length > 3 ? ` and ${states.length - 3} more` : ''),
      '',
    );
  });

  const stale = knownIssues.filter((k) => !results.some((r) => r.known.some((i) => i.rule === k.rule && k.target.test(i.target))));
  if (stale.length) {
    lines.push('## Known issues that matched nothing', '', ...stale.map((k) => `- \`${k.rule}\` ${k.target}`), '');
  }
  writeFileSync(resolve(reportDir, 'summary.md'), `${lines.join('\n')}\n`);
  // eslint-disable-next-line no-console
  console.log(`\n[layout] ${results.length} states, ${grouped.size} issue(s). Report: layout-check/report/summary.md`);
}
