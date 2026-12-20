import { test } from '../lib/fixture';
import type { Page } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/** Select the first track and swap the left sidebar to the track details panel. */
async function openDetails(page: Page) {
  await clickAndPark(page.getByTestId('tracklist-row-0'));
  await clickAndPark(page.getByTestId('sidebar-swap-btn').first());
  await page.getByTestId('trackdetails').waitFor();
}

/** Left sidebar's track details panel: attributes, merge and group UI. */
test.describe('annotator track details', () => {
  test('annotator-track-details', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    // DSA selects the first track on load; deselect so the empty editor renders.
    await page.keyboard.press('Escape');
    await clickAndPark(page.getByTestId('sidebar-swap-btn').first());
    await page.getByTestId('trackdetails-empty').waitFor();
    await parity.capture('empty');

    await clickAndPark(page.getByTestId('sidebar-swap-btn').first());
    await page.keyboard.press('ArrowDown');
    await clickAndPark(page.getByTestId('sidebar-swap-btn').first());
    await page.getByTestId('trackdetails-track-0').waitFor();
    await page.mouse.move(1, 1);
    await parity.capture('selected', { quietMs: 500 });
  });

  test('annotator-attribute-editor', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await openDetails(page);
    await clickAndPark(page.getByTestId('trackdetails').locator('.mdi-cog').first());
    await page.getByTestId('dialog-attribute-editor').waitFor();
    await parity.capture('open');
  });

  test('annotator-attribute-add', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await openDetails(page);
    await clickAndPark(page.getByTestId('trackdetails-attributes-track').locator('button:enabled:has(.mdi-plus)').first());
    await page.getByTestId('dialog-attribute-editor').waitFor();
    await parity.capture('open');
  });

  test('annotator-merge-mode', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await openDetails(page);
    await clickAndPark(page.getByTestId('trackdetails-merge-btn'));
    await page.getByTestId('trackdetails-commit-merge-btn').waitFor();
    await parity.capture('merge');
  });

  test('annotator-create-group', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await openDetails(page);
    await clickAndPark(page.getByTestId('trackdetails-create-group-btn'));
    await page.getByTestId('trackdetails-group').waitFor();
    await parity.capture('editing-group', { quietMs: 500 });
  });

  test('annotator-delete-all-tracks', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await clickAndPark(page.getByTestId('tracklist-delete-btn'));
    await page.getByRole('dialog').first().waitFor();
    await parity.capture('confirm');
  });
});
