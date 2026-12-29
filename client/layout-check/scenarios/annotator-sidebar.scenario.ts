import { test } from '../lib/fixture';
import { clickAndPark, iconButton } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';

/** Left sidebar: type list, confidence filter and track list controls. */
test.describe('annotator sidebar', () => {
  test('annotator-type-settings', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByTestId('typelist-settings-btn'));
    await page.getByTestId('typelist-settings-menu').waitFor();
    await layout.check('open');
  });

  test('annotator-track-settings', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByTestId('tracklist-settings-btn'));
    await page.getByTestId('tracklist-settings-panel').waitFor();
    await layout.check('open');
  });

  test('annotator-type-edit', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    const typeRow = page.getByTestId('typelist-row-0');
    await typeRow.hover();
    const pencil = iconButton(typeRow, 'mdi-pencil').first();
    await pencil.hover();
    await clickAndPark(pencil);
    await page.getByTestId('typelist-editor').waitFor();
    await layout.check('open');
  });

  test('annotator-type-search', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await page.getByTestId('typelist-search').fill('fi');
    await page.mouse.move(1, 1);
    await layout.check('filtered');
  });

  test('annotator-confidence-advanced', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByText('Advanced', { exact: true }).first());
    await page.getByTestId('typelist-threshold').waitFor();
    await layout.check('open');
  });

  test('annotator-track-type-dropdown', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByRole('combobox').first());
    await layout.check('focused');
  });
});
