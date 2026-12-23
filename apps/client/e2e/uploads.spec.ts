import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import fixture from '../../../fixtures/media-assessment-result.json' with { type: 'json' };

const sample = await readFile(new URL('../public/samples/pose.jpg', import.meta.url));
const fileInput = (page: Page) => page.getByLabel('Choose a JPEG or PNG image');
const consent = (page: Page) =>
  page.getByRole('checkbox', { name: 'I agree to send this selected image' });
const submit = (page: Page) => page.getByRole('button', { name: 'Analyze image' });
async function select(page: Page, name = 'first.jpg') {
  await fileInput(page).setInputFiles({ name, mimeType: 'image/jpeg', buffer: sample });
}

async function observeAbort(page: Page) {
  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    const signals: AbortSignal[] = [];
    Object.assign(window, { uploadSignals: signals });
    window.fetch = (input, init) => {
      if (String(input).endsWith('/api/v1/assessments/images') && init?.signal)
        signals.push(init.signal);
      return originalFetch(input, init);
    };
  });
}
const wasAborted = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { uploadSignals: AbortSignal[] }).uploadSignals[0]?.aborted,
  );

test('validates files, requires consent, and renders a real API quality result', async ({
  page,
}) => {
  const uploads: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/assessments/images')) uploads.push(request.url());
  });
  await page.goto('/#assessment');
  await fileInput(page).setInputFiles({
    name: 'video.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('video'),
  });
  await expect(page.getByRole('alert')).toContainText('Choose a JPEG or PNG');
  await fileInput(page).setInputFiles({
    name: 'large.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
  });
  await expect(page.getByRole('alert')).toContainText('larger than 10 MB');
  await select(page);
  await expect(submit(page)).toBeDisabled();
  await expect(page.getByText(/Person detected\. Visible landmark ratio:/)).toBeVisible();
  expect(uploads).toEqual([]);
  await consent(page).check();
  const completed = page.waitForResponse((response) =>
    response.url().endsWith('/api/v1/assessments/images'),
  );
  await submit(page).click();
  expect((await completed).status()).toBe(201);
  await expect(page.getByRole('heading', { name: 'Initial result' })).toBeVisible();
  await page.getByText('Result details', { exact: true }).click();
  await expect(page.getByText('Analysis state: NO_DATA')).toBeVisible();
  await expect(page.getByText('Server person-visibility check: NOT_EVALUATED')).toBeVisible();
  expect(uploads).toHaveLength(1);
  await page.getByRole('link', { name: 'Photo / video', exact: true }).click();
  await expect(page.getByText('Selected: first.jpg', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Results', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Initial result' })).toBeVisible();
  expect(uploads).toHaveLength(1);
});

test('rejects undecodable and over-25-megapixel images before submission', async ({ page }) => {
  const uploads: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST') uploads.push(request.url());
  });
  await page.goto('/#assessment');
  await fileInput(page).setInputFiles({
    name: 'broken.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('not an image'),
  });
  await expect(page.getByRole('alert')).toContainText('could not be opened');
  await expect(submit(page)).toBeDisabled();
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 5001;
    canvas.height = 5000;
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  await fileInput(page).setInputFiles({
    name: 'large-dimensions.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(image, 'base64'),
  });
  await expect(page.getByRole('alert')).toContainText('25 megapixels');
  await expect(submit(page)).toBeDisabled();
  expect(uploads).toEqual([]);
});

test('changing the file aborts an upload and a late response cannot replace the new selection', async ({
  page,
}) => {
  await observeAbort(page);
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requested = false;
  await page.route('**/api/v1/assessments/images', async (route) => {
    if (!requested) {
      requested = true;
      await delayed;
      await route.fulfill({ json: fixture });
    } else await route.continue();
  });
  await page.goto('/#assessment');
  await select(page);
  await consent(page).check();
  await submit(page).click();
  await expect.poll(() => requested).toBe(true);
  await select(page, 'second.jpg');
  await expect.poll(() => wasAborted(page)).toBe(true);
  await expect(consent(page)).not.toBeChecked();
  await expect(submit(page)).toBeDisabled();
  release();
  await expect(page.getByRole('heading', { name: 'Initial result' })).toHaveCount(0);
  await expect(page).toHaveURL(/#assessment$/);
  await expect(page.getByText('Selected: second.jpg', { exact: false })).toBeVisible();
  await consent(page).check();
  await submit(page).click();
  await expect(page.getByRole('heading', { name: 'Initial result' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const change of ['view', 'consent', 'navigation'] as const) {
  test(`cancels an image request on ${change} change`, async ({ page }) => {
    await observeAbort(page);
    let release!: () => void;
    const delayed = new Promise<void>((resolve) => {
      release = resolve;
    });
    let requested = false;
    await page.route('**/api/v1/assessments/images', async (route) => {
      requested = true;
      await delayed;
      await route.fulfill({ json: fixture });
    });
    await page.goto('/#assessment');
    await select(page);
    await consent(page).check();
    await submit(page).click();
    await expect.poll(() => requested).toBe(true);
    if (change === 'view') await page.getByLabel('Image view').selectOption('side');
    if (change === 'consent') await consent(page).uncheck();
    if (change === 'navigation')
      await page.getByRole('link', { name: 'Monitor', exact: true }).click();
    await expect.poll(() => wasAborted(page)).toBe(true);
    release();
    if (change === 'navigation')
      await page.getByRole('link', { name: 'Photo / video', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Initial result' })).toHaveCount(0);
    await expect(page).toHaveURL(/#assessment$/);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Checking image…' })).toHaveCount(0);
  });
}

test('a timed out upload shows an error and can be retried', async ({ page }) => {
  await observeAbort(page);
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  let count = 0;
  await page.route('**/api/v1/assessments/images', async (route) => {
    if (++count === 1) {
      await delayed;
      await route.fulfill({ json: fixture });
    } else await route.continue();
  });
  await page.goto('/#assessment');
  await select(page);
  await consent(page).check();
  await page.clock.install();
  await submit(page).click();
  await expect.poll(() => count).toBe(1);
  await page.clock.fastForward(30_000);
  await expect(page.getByRole('alert')).toContainText('timed out');
  await expect.poll(() => wasAborted(page)).toBe(true);
  release();
  await expect(submit(page)).toBeEnabled();
  await submit(page).click();
  await expect(page.getByRole('heading', { name: 'Initial result' })).toBeVisible();
});
