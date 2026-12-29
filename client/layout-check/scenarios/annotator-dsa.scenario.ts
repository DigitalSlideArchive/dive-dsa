import { test } from '../lib/fixture';
import { clickAndPark, openContextPanel } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/**
 * DSA-only annotator surfaces: CustomUI is covered with the other context panels.
 * This file opens ActionEditors and the UI Settings tabs. The slicer task runner is left
 * out while the client uses a stub for that package.
 */
test.describe('annotator DSA configuration', () => {
  async function openConfiguration(page: import('@playwright/test').Page) {
    await clickAndPark(page.getByTestId('topbar-configuration-btn'));
    await page.getByTestId('topbar-configuration-menu').waitFor();
  }

  test('annotator-action-editor', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await openConfiguration(page);
    await clickAndPark(page.getByTestId('config-action-editor-btn'));
    await page.getByTestId('dialog-action-editor').waitFor();
    await layout.check('open');
  });

  test('annotator-action-shortcuts', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await openConfiguration(page);
    await clickAndPark(page.getByTestId('config-action-shortcuts-btn'));
    await page.getByTestId('dialog-action-shortcuts').waitFor();
    await layout.check('open');
  });

  test('annotator-ui-settings', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await openConfiguration(page);
    await clickAndPark(page.getByTestId('config-ui-settings-btn'));
    await page.getByTestId('dialog-ui-settings').waitFor();
    const tabs: [string, string][] = [
      ['Main', 'main'],
      ['Interactions', 'interactions'],
      ['TopBar', 'topbar'],
      ['ToolBar', 'toolbar'],
      ['Sidebar', 'sidebar'],
      ['ContextBar', 'contextbar'],
      ['CustomUI', 'customui'],
      ['TrackDetails', 'trackdetails'],
      ['Playback Controls', 'controls'],
      ['Timeline', 'timeline'],
    ];
    for (const [label, state] of tabs) {
      await clickAndPark(page.getByTestId('dialog-ui-settings-tabs').getByRole('tab', { name: label, exact: true }));
      await layout.check(state);
    }
  });

  test('annotator-custom-ui-panel', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await openContextPanel(page, 'CustomUI');
    await page.getByTestId('context-panel-custom-ui').waitFor();
    await layout.check('open');
  });
});
