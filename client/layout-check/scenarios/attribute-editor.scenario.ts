import { expect, test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import {
  annotatorRoutes, dataset, datasetMeta, diveDatasetConfiguration, openAnnotator,
} from '../fixtures/annotator';

const render = {
  typeFilter: ['fish'],
  selected: false,
  displayName: 'Notes',
  displayColor: 'auto',
  displayTextSize: 32,
  valueColor: 'auto',
  valueTextSize: 32,
  order: 0,
  location: 'outside',
  corner: 'SE',
  layout: 'vertical',
  box: true,
  boxColor: 'auto',
  boxThickness: 1,
  boxBackground: '#000000',
  boxOpacity: 0.5,
  displayWidth: { type: '%', val: 10 },
  displayHeight: { type: 'auto', val: 10 },
};

const attributes = {
  track_Notes: {
    belongs: 'track', datatype: 'text', name: 'Notes', key: 'track_Notes', values: ['adult', 'juvenile'],
    valueColors: { adult: '#ff0000', juvenile: '#00ff00' }, render,
  },
  detection_Score: {
    belongs: 'detection', datatype: 'number', name: 'Score', key: 'detection_Score',
    editor: { type: 'slider', range: [0, 10], steps: 1 },
    valueColors: { 0: '#ff0000', 10: '#00ff00' },
  },
};

const routes = {
  ...annotatorRoutes,
  [`GET dive_dataset/${dataset._id}`]: { ...datasetMeta, attributes },
  [`GET dive_dataset/${dataset._id}/configuration`]: {
    ...diveDatasetConfiguration,
    metadata: { ...diveDatasetConfiguration.metadata, attributes },
  },
};

/** Every tab of the attribute editor, including the rendering panels. */
test.describe('attribute editor', () => {
  test('attribute-editor-tabs', async ({ page, layout }) => {
    await openAnnotator(page, layout, routes);
    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await clickAndPark(page.getByTestId('sidebar-swap-btn').first());
    const details = page.getByTestId('trackdetails');
    await details.waitFor();
    await clickAndPark(details.locator('.mdi-cog').first());
    const dialog = page.getByTestId('dialog-attribute-editor');
    await dialog.waitFor();

    // The color swatch sits beside its label.
    const swatch = (await page.getByTestId('attribute-editor-color').boundingBox())!;
    const label = (await dialog.getByText('Color:', { exact: true }).boundingBox())!;
    expect.soft(Math.abs((swatch.y + swatch.height / 2) - (label.y + label.height / 2))).toBeLessThan(3);
    expect.soft(swatch.x - (label.x + label.width)).toBeLessThan(32);

    for (const tab of ['Main', 'Shortcuts', 'Custom UI', 'Value Colors', 'MetadataLink']) {
      await clickAndPark(dialog.getByRole('tab', { name: tab, exact: true }));
      await layout.check(tab);
    }

    await clickAndPark(dialog.getByRole('tab', { name: 'Rendering', exact: true }));
    const panels = dialog.getByTestId('attribute-rendering').locator('.v-expansion-panel-title');
    await panels.first().waitFor();
    const count = await panels.count();
    for (let i = 0; i < count; i += 1) {
      const panel = panels.nth(i);
      const name = (await panel.innerText()).trim();
      await clickAndPark(panel);
      await dialog.locator('.v-expansion-panel--active .attribute-border').first().scrollIntoViewIfNeeded();
      await layout.check(`rendering-${name}`);
    }
  });

  test('attribute-editor-number', async ({ page, layout }) => {
    await openAnnotator(page, layout, routes);
    await clickAndPark(page.getByTestId('tracklist-row-0'));
    await clickAndPark(page.getByTestId('sidebar-swap-btn').first());
    const details = page.getByTestId('trackdetails');
    await details.waitFor();
    await clickAndPark(details.locator('.mdi-cog').last());
    const dialog = page.getByTestId('dialog-attribute-editor');
    await dialog.waitFor();
    await layout.check('main');
    await clickAndPark(dialog.getByRole('tab', { name: 'Value Colors', exact: true }));
    await layout.check('value-colors');
  });
});
