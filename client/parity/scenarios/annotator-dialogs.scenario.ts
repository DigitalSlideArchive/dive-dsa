import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/**
 * Dialogs: delete confirmation.
 * The unsaved-download prompt is skipped: Export.vue copies pendingSaveCount
 * once at setup, so the dialog never opens after a later edit.
 */
test.describe('annotator dialogs', () => {
  test('annotator-delete-confirm', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await clickAndPark(page.getByTestId('tracklist-row-0').locator('button:has(.mdi-delete)').first());
    await page.getByText('Delete Confirmation').waitFor();
    await parity.capture('open');
  });
});
