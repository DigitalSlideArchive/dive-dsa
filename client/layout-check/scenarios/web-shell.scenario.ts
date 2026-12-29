import { test } from '../lib/fixture';
import { anonymousRoutes, loggedInRoutes, ids } from '../fixtures/web';

/**
 * Web-girder shell: login dialog and the data browser.
 */
test.describe('web-girder shell', () => {
  test('login', async ({ page, layout }) => {
    await layout.mock(anonymousRoutes);
    await page.goto('/#/login');
    await page.locator('.v-dialog').first().waitFor({ state: 'visible' });
    await layout.check('login-dialog');
  });

  test('data-browser', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await page.goto(`/#/folder/${ids.home}`);
    await page.getByText('reef-video-01').first().waitFor({ state: 'visible' });
    await layout.check('home-folder');

    // Same view with a row selected: action buttons enable, row highlight renders.
    const firstCheckbox = page.locator('table tbody tr').first().locator('.v-simple-checkbox, .v-selection-control, [role="checkbox"]').first();
    if (await firstCheckbox.count()) {
      await firstCheckbox.click({ force: true });
      await layout.check('home-folder-row-selected');
    }
  });

  test('jobs', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await page.goto('/#/jobs');
    await page.waitForLoadState('networkidle');
    await layout.check('jobs-empty');
  });
});
