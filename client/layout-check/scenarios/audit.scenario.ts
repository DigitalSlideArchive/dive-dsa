import { expect, test } from '@playwright/test';

import { auditLayout } from '../lib/audit';

/** Proves the audit itself still catches the problems it is meant to. */
test('audit-catches-known-problems', async ({ page }) => {
  await page.setContent(`
    <style>
      body { margin: 0; }
      .v-overlay { position: fixed; inset: 0; }
      .v-overlay__content { position: absolute; left: 100px; top: 50px; width: 400px; }
      .v-card { width: 400px; height: 300px; overflow: hidden; }
      .box { border: 2px solid gray; margin-top: 20px; }
      .v-field { position: relative; height: 30px; }
      .v-field-label--floating { position: absolute; top: -10px; }
    </style>
    <div class="v-overlay v-overlay--active v-dialog">
      <div class="v-overlay__content">
        <div class="v-card" data-testid="dialog">
          <div class="v-card-text" style="width: 500px">
            <div class="box">
              <div class="v-input v-text-field"><div class="v-input__control"><div class="v-field">
                <label class="v-field-label--floating">Order</label>
              </div></div></div>
            </div>
            <div style="height: 400px"></div>
            <div class="v-card-actions"><button class="v-btn">Save</button></div>
          </div>
        </div>
      </div>
    </div>`);
  const rules = (await page.evaluate(auditLayout)).map((i) => i.rule);
  expect(rules).toEqual(expect.arrayContaining(['actions-hidden', 'overflow-x', 'label-overflow']));
});
