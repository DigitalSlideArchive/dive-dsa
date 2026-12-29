import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { loggedInRoutes, ids } from '../fixtures/web';

/** Shared, summary, admin tabs, metadata pages, and data-browser dialogs. */
test.describe('web-girder pages', () => {
  const pages: [string, string, string][] = [
    ['shared', '/#/shared', 'No datasets have been shared with you yet.'],
    ['summary', '/#/summary', 'Number of Datasets'],
  ];
  pages.forEach(([name, route, text]) => {
    test(name, async ({ page, layout }) => {
      await layout.mock(loggedInRoutes);
      await page.goto(route);
      await page.getByText(text).first().waitFor();
      await layout.check('default');
    });
  });

  test('admin', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await page.goto('/#/admin');
    await page.getByTestId('girder-admin-tab-recents').waitFor();
    const tabs: [string, string][] = [
      ['girder-admin-tab-recents', 'recents'],
      ['girder-admin-tab-users', 'users'],
      ['girder-admin-tab-jobs', 'jobs'],
      ['girder-admin-tab-config', 'config'],
      ['girder-admin-tab-models', 'models'],
      ['girder-admin-tab-branding', 'branding'],
    ];
    for (const [testId, state] of tabs) {
      await clickAndPark(page.getByTestId(testId));
      await layout.check(state);
    }
  });

  test('metadata-search', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await page.goto(`/#/metadata/${ids.home}/`);
    await page.getByTestId('metadata-search').waitFor();
    await layout.check('default');
  });

  test('metadata-edit', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await page.goto(`/#/metadata-edit/${ids.home}/`);
    await page.getByTestId('metadata-edit').waitFor();
    await layout.check('default');
  });
});

test.describe('data browser menus and dialogs', () => {
  async function selectDataset(page: import('@playwright/test').Page) {
    await page.goto(`/#/folder/${ids.home}`);
    await page.getByText('reef-video-01').first().waitFor();
    await page.locator('table tbody tr').nth(1).locator('.v-selection-control, [role="checkbox"]').first().click({ force: true });
    await page.mouse.move(1, 1);
  }

  test('data-browser-upload', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await page.goto(`/#/folder/${ids.home}`);
    await page.getByText('reef-video-01').first().waitFor();
    await clickAndPark(page.getByTestId('girder-upload-btn'));
    await page.getByTestId('dialog-upload').waitFor();
    await layout.check('dialog-open');
  });

  test('data-browser-new-folder', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await page.goto(`/#/folder/${ids.home}`);
    await page.getByText('reef-video-01').first().waitFor();
    await clickAndPark(page.locator('button', { hasText: /new folder/i }).first());
    await page.getByText('Create New Folder').waitFor();
    await layout.check('dialog-open');
  });

  test('data-browser-export', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await selectDataset(page);
    // Selecting a dataset expands the details panel and moves the download button.
    // Open the menu only after that layout has landed, then wait for the menu box to settle.
    await page.getByTestId('girder-data-details').getByText('FPS: 10').waitFor();
    await clickAndPark(page.getByTestId('girder-download-btn'));
    const menu = page.getByTestId('girder-download-menu');
    await menu.waitFor();
    let previous = '';
    for (let i = 0; i < 20; i += 1) {
      const box = await menu.boundingBox();
      const key = box ? `${box.x},${box.y},${box.width},${box.height}` : '';
      if (key && key === previous) break;
      previous = key;
      await page.waitForTimeout(50);
    }
    await layout.check('menu-open');
  });

  test('data-browser-subfolder', async ({ page, layout }) => {
    await layout.mock(loggedInRoutes);
    await page.goto(`/#/folder/${ids.survey}`);
    await page.getByTestId('girder-data-browser').waitFor();
    await page.waitForLoadState('networkidle');
    await layout.check('empty-folder');
  });
});
