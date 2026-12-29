import { expect, test } from '../lib/fixture';
import { clickAndPark, iconButton, openContextPanel } from '../lib/helpers';
import { annotatorRichRoutes, openAnnotator } from '../fixtures/annotator';

/**
 * Context sidebar panels. Uses the richer fixture (a track group and revisions)
 * so those panels have rows to draw.
 */
test.describe('annotator context panels', () => {
  const panels: [string, string, string][] = [
    ['annotator-context-group-manager', 'Group Manager', 'sidebar-group'],
    ['annotator-context-revision-history', 'Revision History', 'girder-revision-history'],
    ['annotator-context-dataset-info', 'Dataset Info', 'context-panel-dataset-info'],
    ['annotator-context-threshold', 'Threshold Controls', 'typelist-threshold'],
    ['annotator-context-attribute-user-review', 'Attribute User Review', 'context-panel-attribute-user-review'],
    ['annotator-context-visual-masks', 'Visual Masks', 'context-panel-visual-masks'],
    ['annotator-context-custom-ui', 'CustomUI', 'context-panel-custom-ui'],
  ];
  panels.forEach(([name, panel, testId]) => {
    test(name, async ({ page, layout }) => {
      await openAnnotator(page, layout, annotatorRichRoutes);
      await openContextPanel(page, panel);
      await page.getByTestId(testId).waitFor();
      await layout.check('open');
    });
  });

  test('annotator-context-attribute-details', async ({ page, layout }) => {
    await openAnnotator(page, layout, annotatorRichRoutes);
    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await openContextPanel(page, 'Attribute Details');
    const panel = page.getByTestId('context-panel-attribute-details');
    await panel.waitFor();
    await layout.check('default');
    await clickAndPark(iconButton(panel, 'mdi-filter'));
    await panel.getByText('Filtering').waitFor();
    await layout.check('filtering');
    await clickAndPark(iconButton(panel, 'mdi-chart-line-variant'));
    await panel.getByText('Timeline').first().waitFor();
    await layout.check('timeline');
  });

  test('annotator-context-add-track-filter', async ({ page, layout }) => {
    await openAnnotator(page, layout, annotatorRichRoutes);
    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await openContextPanel(page, 'Attribute Details');
    const panel = page.getByTestId('context-panel-attribute-details');
    await clickAndPark(iconButton(panel, 'mdi-filter'));
    const add = page.getByTestId('context-panel-attribute-filters').getByRole('button', { name: /add filter/i });
    await expect(async () => {
      await add.click();
      await page.getByTestId('dialog-attribute-add-filter').waitFor({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });
    await page.mouse.move(1, 1);
    await layout.check('open');
  });

  test('annotator-context-panel-select', async ({ page, layout }) => {
    await openAnnotator(page, layout, annotatorRichRoutes);
    await openContextPanel(page);
    await page.mouse.move(1, 1);
    await layout.check('menu-open');
  });
});
