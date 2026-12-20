import { test } from '../lib/fixture';
import { clickAndPark, openContextPanel } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/**
 * DSA-only annotator surfaces: CustomUI is covered with the other context panels.
 * This file opens ActionEditors, UI Settings tabs, and the slicer task runner.
 */
test.describe('annotator DSA configuration', () => {
  async function openConfiguration(page: import('@playwright/test').Page) {
    await clickAndPark(page.getByTestId('topbar-configuration-btn'));
    await page.getByTestId('topbar-configuration-menu').waitFor();
  }

  test('annotator-action-editor', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await openConfiguration(page);
    await clickAndPark(page.getByTestId('config-action-editor-btn'));
    await page.getByTestId('dialog-action-editor').waitFor();
    await parity.capture('open');
  });

  test('annotator-action-shortcuts', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await openConfiguration(page);
    await clickAndPark(page.getByTestId('config-action-shortcuts-btn'));
    await page.getByTestId('dialog-action-shortcuts').waitFor();
    await parity.capture('open');
  });

  test('annotator-ui-settings', async ({ page, parity }) => {
    await openAnnotator(page, parity);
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
    for (const [label, capture] of tabs) {
      await clickAndPark(page.getByTestId('dialog-ui-settings-tabs').getByRole('tab', { name: label, exact: true }));
      await parity.capture(capture);
    }
  });

  test('annotator-slicer-task-runner', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('slicer-task-runner-btn'));
    await page.getByTestId('slicer-task-runner').waitFor();
    await page.getByRole('button', { name: 'Choose Task' }).waitFor();
    await parity.capture('open', { quietMs: 500 });

    await clickAndPark(page.getByRole('button', { name: 'Choose Task' }));
    await page.getByText('Task Selection').waitFor();
    await page.getByText('parity-dive-task:latest').click();
    await page.getByText('parity-dive-task', { exact: true }).waitFor();
    await page.mouse.move(1, 1);
    await parity.capture('task-picker', { quietMs: 500 });
  });

  test('annotator-custom-ui-panel', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await openContextPanel(page, 'CustomUI');
    await page.getByTestId('context-panel-custom-ui').waitFor();
    await parity.capture('open', { quietMs: 500 });
  });
});
