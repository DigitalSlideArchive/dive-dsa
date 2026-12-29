import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/** Find an icon-only button by its Material Design Icon class. Hidden buttons are skipped. */
export function iconButton(scope: Page | Locator, icon: string): Locator {
  const page = 'page' in scope ? scope.page() : scope;
  return scope
    .locator('button, [role="button"], a')
    .filter({ has: page.locator(`.${icon}`), visible: true });
}

/** Click, then park the mouse in a corner so hover tooltips don't cover the layout. */
export async function clickAndPark(target: Locator) {
  await target.click();
  await target.page().mouse.move(1, 1);
}

/**
 * Open the viewer's right-hand context sidebar and its panel picker. With `panel`, also
 * switch to that panel (option text, e.g. "Group Manager").
 */
export async function openContextPanel(page: Page, panel?: string) {
  await clickAndPark(page.getByTestId('annotator-context-toggle-btn'));
  const header = page.getByTestId('sidebar-context-header');
  await header.waitFor();
  // The sidebar slides in; a click during the transition can miss the select. Retry.
  await expect(async () => {
    await header.locator('.v-field').first().click();
    await page.getByRole('option').first().waitFor({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });
  if (panel) {
    const exact = new RegExp(`^\\s*${panel}\\s*$`);
    await page.getByRole('option').filter({ hasText: exact }).click();
  }
  await page.mouse.move(1, 1);
}
