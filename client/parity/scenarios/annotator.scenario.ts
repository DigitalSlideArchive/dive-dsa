import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/**
 * The annotation viewer: top bar, sidebar track/type lists, controls and timeline.
 * GeoJS layers are hidden (see HIDE_GEOJS_CSS): WebGL is noisy and not affected by Vuetify.
 */
test.describe('annotator', () => {
  test('annotator', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await parity.capture('default', { quietMs: 800 });

    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await parity.capture('track-selected', { quietMs: 500 });
  });
});
