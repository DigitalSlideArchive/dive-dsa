import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/**
 * Top-bar menus and dialogs of the annotation viewer. One test per overlay so they
 * run in parallel and a broken one doesn't hide the others.
 */
test.describe('annotator top bar', () => {
  test('annotator-tools-menu', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('topbar-tools-btn'));
    await page.getByTestId('topbar-tools-menu').waitFor();
    await parity.capture('open');
  });

  test('annotator-import-menu', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('topbar-import-btn'));
    await page.getByTestId('topbar-import-menu').waitFor();
    await parity.capture('open');
  });

  test('annotator-download-menu', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('girder-download-btn'));
    await page.getByTestId('girder-download-menu').waitFor();
    await parity.capture('open');
  });

  test('annotator-help-dialog', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('topbar-help-btn'));
    await page.getByTestId('dialog-help').waitFor();
    await parity.capture('open');
  });

  test('annotator-configuration-menu', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('topbar-configuration-btn'));
    await page.getByTestId('topbar-configuration-menu').waitFor();
    await parity.capture('open');
  });
});
