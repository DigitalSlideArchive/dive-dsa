import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/** Bottom controls, timeline views and the right-hand context sidebar. */
test.describe('annotator controls', () => {
  test('annotator-timeline-events', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByRole('button', { name: 'Events' }));
    await parity.capture('events');
  });

  test('annotator-timeline-collapsed', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('timeline-collapse-toggle'));
    await parity.capture('collapsed');
  });

  test('annotator-image-adjustments', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('controls-image-adjust-btn'));
    await page.getByTestId('context-panel-image-enhancements').waitFor();
    await parity.capture('open');
  });

  test('annotator-lock-toggle', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('controls-lock-camera-btn'));
    await parity.capture('locked');
  });

  test('annotator-next-frame', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByRole('button', { name: /next frame/ }));
    await page.getByText('frame_0001.png').first().waitFor();
    await parity.capture('frame-1');
  });

  test('annotator-context-sidebar', async ({ page, parity }) => {
    await openAnnotator(page, parity);
    await clickAndPark(page.getByTestId('annotator-context-toggle-btn'));
    await page.getByTestId('sidebar-context').waitFor();
    await parity.capture('open');
  });
});
