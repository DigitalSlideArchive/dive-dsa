import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/** Bottom controls, timeline views and the right-hand context sidebar. */
test.describe('annotator controls', () => {
  test('annotator-timeline-events', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByRole('button', { name: 'Events' }));
    await layout.check('events');
  });

  test('annotator-timeline-collapsed', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByTestId('timeline-collapse-toggle'));
    await layout.check('collapsed');
  });

  test('annotator-image-adjustments', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByTestId('controls-image-adjust-btn'));
    await page.getByTestId('context-panel-image-enhancements').waitFor();
    await layout.check('open');
  });

  test('annotator-lock-toggle', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByTestId('controls-lock-camera-btn'));
    await layout.check('locked');
  });

  test('annotator-next-frame', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByRole('button', { name: /next frame/ }));
    await page.getByText('frame_0001.png').first().waitFor();
    await layout.check('frame-1');
  });

  test('annotator-context-sidebar', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByTestId('annotator-context-toggle-btn'));
    await page.getByTestId('sidebar-context').waitFor();
    await layout.check('open');
  });
});
