import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/**
 * Dialogs: delete confirmation.
 */
test.describe('annotator dialogs', () => {
  test('annotator-delete-confirm', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await clickAndPark(page.getByTestId('tracklist-row-0').locator('button:has(.mdi-delete)').first());
    await page.getByText('Delete Confirmation').waitFor();
    await layout.check('open');
  });
});
