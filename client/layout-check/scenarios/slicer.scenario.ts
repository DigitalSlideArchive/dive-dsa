import { test } from '../lib/fixture';
import { clickAndPark } from '../lib/helpers';
import { openAnnotator } from '../fixtures/annotator';
import { homeFolder, ids, loggedInRoutes } from '../fixtures/web';

/** The slicer UI in the annotator and on the metadata page. */
test.describe('slicer UI', () => {
  test('annotator-slicer-task-runner', async ({ page, layout }) => {
    await openAnnotator(page, layout);
    await clickAndPark(page.getByTestId('slicer-task-runner-btn'));
    await page.getByTestId('slicer-task-runner').waitFor();
    const choose = page.getByRole('button', { name: 'Choose Task' });
    await choose.waitFor();
    await layout.check('open');

    await clickAndPark(choose);
    await page.getByText('Task Selection').waitFor();
    await page.getByText('parity-dive-task:latest').click();
    await page.getByRole('listitem').filter({ hasText: /^parity-dive-task$/ }).click();
    await page.getByText('Selected:').waitFor();
    await page.mouse.move(1, 1);
    await layout.check('task-picker');

    await clickAndPark(page.getByRole('button', { name: 'Confirm', exact: true }));
    await page.getByText('Parity Dive Task').waitFor();
    await layout.check('task');
  });

  test('metadata-slicer', async ({ page, layout }) => {
    await layout.mock({
      [`GET folder/${ids.home}`]: {
        ...homeFolder,
        meta: {
          DIVEMetadataFilter: {
            display: [], hide: [], groups: [], categoricalLimit: 50, slicerCLI: 'All Users',
          },
        },
      },
      ...loggedInRoutes,
    });
    await page.goto(`/#/metadata/${ids.home}/`);
    await page.getByTestId('metadata-search').waitFor();
    await clickAndPark(page.getByTestId('metadata-slicer-btn'));
    const dialog = page.getByTestId('dialog-metadata-slicer');
    await dialog.waitFor();
    await clickAndPark(dialog.getByRole('button', { name: 'Choose Task' }));
    await page.getByText('parity-dive-task:latest').click();
    await page.getByRole('listitem').filter({ hasText: /^parity-dive-task$/ }).click();
    await page.getByText('Selected:').waitFor();
    await clickAndPark(page.getByRole('button', { name: 'Confirm', exact: true }));
    await dialog.getByText('Parity Dive Task').waitFor();
    await layout.check('task');
  });
});
