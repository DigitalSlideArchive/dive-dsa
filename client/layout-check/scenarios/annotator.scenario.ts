import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/**
 * The annotation viewer: top bar, sidebar track/type lists, controls and timeline.
 */
test.describe('annotator', () => {
  test('annotator', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await layout.check('default');

    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await layout.check('track-selected');
  });
});
