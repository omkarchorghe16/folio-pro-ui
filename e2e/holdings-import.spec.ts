import { Page, expect, test } from '@playwright/test';
import { Stub, collectScriptErrors, stubBackends } from './support';

const TYPES = ['CSV', 'EXCEL', 'PDF', 'SCREENSHOT', 'PHOTO'].map((type) => ({ type, name: type, enabled: type !== 'PDF' }));
const held = { id: 1, userId: 7, country: 'US', currency: 'USD', assetType: 'STOCK', quantity: 10, averageCost: 100 };
const READ: Stub[] = [
  { url: /\/holdings-files\/types$/, body: TYPES },
  { url: /\/accounts\/me$/, body: { firstName: 'Test', lastName: 'Person' } },
  {
    url: /\/holdings-files\/us$/,
    method: 'POST',
    body: {
      fileType: 'CSV',
      shortened: false,
      notes: 'Left out one mutual fund.',
      holdings: [
        { symbol: 'CHIP', name: 'Chip Maker Inc', assetType: 'STOCK', quantity: 12.5, averageCost: 100, listed: true },
        { symbol: 'FUND', name: 'Index Fund', assetType: 'ETF', quantity: 3, averageCost: null, listed: false },
      ],
    },
  },
];
const HOLDINGS: Stub = {
  url: /\/stock-holdings\/US$/,
  body: [
    { ...held, symbol: 'CHIP', name: 'Chip Maker Inc' },
    { ...held, id: 2, symbol: 'OLD', name: 'Old Inc' },
  ],
};
const CSV = { name: 'holdings.csv', mimeType: 'text/csv', buffer: Buffer.from('Symbol,Quantity\nCHIP,12.5\n') };

async function readFile(page: Page) {
  await page.goto('/portfolio');
  await page.getByRole('button', { name: 'Import from a file' }).click();
  const dialog = page.getByRole('dialog', { name: 'Import holdings from a file' });
  await expect(dialog.getByText('A picture or a scanned PDF is sent as it is')).toBeVisible();
  const box = dialog.getByLabel(/up to 5 MB/);
  await expect(box).not.toHaveAttribute('accept', /pdf/);
  return { dialog, box };
}

function countSaves(page: Page): string[] {
  const saves: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/stock-holdings/') && request.method() !== 'GET') {
      saves.push(request.postData() ?? '');
    }
  });
  return saves;
}

for (const width of [1280, 390]) {
  test(`an import is checked, edited and replaces the holdings only after a second yes (${width})`, async ({ page }) => {
    const errors = collectScriptErrors(page);
    const saves = countSaves(page);
    await page.setViewportSize({ width, height: 900 });
    await stubBackends(page, [...READ, HOLDINGS]);
    const { dialog, box } = await readFile(page);
    await page.screenshot({ path: `test-results/import-choose-${width}.png` });
    const sent = page.waitForRequest(/holdings-files\/us$/);
    await box.setInputFiles(CSV);
    expect((await sent).postData()).toContain('Test Person');

    const save = dialog.getByRole('button', { name: 'Confirm and save' });
    await expect(dialog.getByText('Enter the average cost of one share')).toBeVisible();
    await expect(save).toBeDisabled();
    await page.screenshot({ path: `test-results/import-check-${width}.png` });
    await dialog.getByLabel('Average cost, row 2').fill('200');
    await expect(dialog.getByText('Not in our symbol list: check it')).toBeVisible();
    await dialog.getByLabel('Quantity, row 1').fill('15');
    await save.click();

    const question = page.getByRole('dialog', { name: 'Replace your US holdings?' });
    await expect(question.getByText(/deletes all 2 US holdings.*Not in the new list: OLD\./)).toBeVisible();
    await page.screenshot({ path: `test-results/import-confirm-${width}.png` });
    await question.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeVisible();
    expect(saves).toEqual([]);

    await save.click();
    await question.getByRole('button', { name: 'Delete and replace' }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/tab=us-holdings/);
    expect(saves.map((body) => JSON.parse(body))).toEqual([
      {
        replaceExisting: true,
        holdings: [
          { symbol: 'CHIP', name: 'Chip Maker Inc', assetType: 'STOCK', quantity: 15, averageCost: 100, sector: null },
          { symbol: 'FUND', name: 'Index Fund', assetType: 'ETF', quantity: 3, averageCost: 200, sector: null },
        ],
      },
    ]);
    expect(errors).toEqual([]);
  });
}

test('the first import saves without the second question, and closing one saves nothing', async ({ page }) => {
  const saves = countSaves(page);
  await stubBackends(page, READ);
  const { dialog, box } = await readFile(page);
  await box.setInputFiles(CSV);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(saves).toEqual([]);

  await page.getByRole('button', { name: 'Import from a file' }).click();
  await box.setInputFiles(CSV);
  await dialog.getByRole('button', { name: 'Remove FUND' }).click();
  await dialog.getByRole('button', { name: 'Confirm and save' }).click();
  await expect(dialog).toBeHidden();
  expect(JSON.parse(saves[0])).toMatchObject({ replaceExisting: false, holdings: [{ symbol: 'CHIP' }] });
});

test('a file that cannot be read says why', async ({ page }) => {
  await stubBackends(page, [
    { url: /\/holdings-files\/us$/, method: 'POST', status: 400, body: { detail: 'This file is protected with a password.' } },
    ...READ,
  ]);
  const { dialog, box } = await readFile(page);
  await box.setInputFiles(CSV);
  await expect(dialog.getByRole('alert')).toContainText('Nothing was saved. This file is protected with a password.');
});

test('a photo is drawn again before it is sent, without what the camera wrote into it', async ({ page }) => {
  await stubBackends(page, READ);
  const { dialog, box } = await readFile(page);
  const photo = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000;
    canvas.height = 30;
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  // A comment segment right after the start of the file, as a camera's own data would be.
  const bytes = Buffer.from(photo, 'base64');
  const secret = Buffer.from('taken at home');
  const segment = Buffer.concat([Buffer.from([0xff, 0xfe, 0, secret.length + 2]), secret]);
  const sent = page.waitForRequest(/holdings-files\/us$/);
  await box.setInputFiles({
    name: 'photo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.concat([bytes.subarray(0, 2), segment, bytes.subarray(2)]),
  });
  const body = (await sent).postDataBuffer()?.toString('latin1') ?? '';
  expect(body).toContain('Content-Type: image/jpeg');
  expect(body).not.toContain('taken at home');
  await expect(dialog.getByLabel('Symbol, row 1')).toHaveValue('CHIP');
});
