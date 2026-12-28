import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { MediaJob, MediaJobManifest, MediaJobResult } from '../../../contracts/media-jobs';

// Controlled HTTP replies exercise the client. POST-22 integration requires a real job service.
const sample = await readFile(new URL('../public/samples/pose.jpg', import.meta.url));
const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': '*',
};
const consent = (page: Page) =>
  page.getByRole('checkbox', { name: 'I agree to send this selected image' });
const start = (page: Page) => page.getByRole('button', { name: 'Start assessment', exact: true });
function snapshot(manifest: MediaJobManifest, status: MediaJob['status']): MediaJob {
  const base = {
    schemaVersion: '0.1.0-draft' as const,
    jobId: 'http-test-job',
    clientRequestId: manifest.clientRequestId,
    inputType: manifest.inputType,
    view: manifest.view,
    createdAt: '2026-12-28T09:00:00Z',
    updatedAt: '2026-12-28T09:00:01Z',
    totalFrames: 1,
    processedFrames: status === 'completed' ? 1 : 0,
  };
  if (status === 'completed')
    return { ...base, status, assessmentId: 'http-test-result', error: null };
  if (status === 'failed')
    return {
      ...base,
      status,
      assessmentId: null,
      error: { code: 'TEST_FAILURE', message: 'The image could not be processed.' },
    };
  return { ...base, status, assessmentId: null, error: null };
}
async function select(page: Page, name = 'first.jpg') {
  await page
    .getByLabel('Choose a JPEG or PNG image')
    .setInputFiles({ name, mimeType: 'image/jpeg', buffer: sample });
}
async function prepare(page: Page) {
  await page.goto('/#assessment');
  await page.getByLabel('Processing', { exact: true }).selectOption('job');
  await select(page);
  await expect(page.getByText(/Person detected\. Visible landmark ratio:/)).toBeVisible();
  await consent(page).check();
}
function manifestFrom(body: Buffer | null): MediaJobManifest {
  const match = body?.toString().match(/name="manifest"\r\n\r\n([^\r]+)/);
  if (!match) throw new Error('Missing multipart manifest');
  return JSON.parse(match[1]);
}

test('shows queued/processing, retrieves matching results, and keeps results on navigation', async ({
  page,
}) => {
  let manifest: MediaJobManifest;
  let polls = 0;
  await page.route('**/api/v1/assessment-jobs**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (request.method() === 'POST') {
      manifest = manifestFrom(request.postDataBuffer());
      expect(manifest.consentToProcess).toBe(true);
      return route.fulfill({ status: 202, headers, json: snapshot(manifest, 'queued') });
    }
    if (request.url().endsWith('/result')) {
      const result: MediaJobResult = {
        schemaVersion: '0.1.0-draft',
        jobId: 'http-test-job',
        assessmentId: 'http-test-result',
        inputType: 'image',
        view: 'front',
        createdAt: '2026-12-28T09:00:02Z',
        pipelineVersion: 'test-only',
        frames: [
          {
            index: 0,
            timestampMs: 0,
            imageSize: manifest.sourceSize,
            quality: 'USABLE',
            reasons: [],
            measurements: [{ key: 'exampleAngle', unit: 'deg', available: false, value: null }],
          },
        ],
      };
      return route.fulfill({ headers, json: result });
    }
    return route.fulfill({
      headers,
      json: snapshot(manifest, ++polls === 1 ? 'processing' : 'completed'),
    });
  });
  await prepare(page);
  await start(page).click();
  await expect(page.getByRole('status').filter({ hasText: /^Queued$/ })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /^Processing$/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Assessment completed' })).toBeVisible();
  await expect(page.getByText('Unavailable', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Photo / video', exact: true }).click();
  await page.getByRole('link', { name: 'View results', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Assessment completed' })).toBeVisible();
  expect(polls).toBe(2);
});

test('reports an unavailable jobs API without submitting to the legacy endpoint', async ({
  page,
}) => {
  let legacy = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/assessments/images')) legacy++;
  });
  await page.route('**/api/v1/assessment-jobs', (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers })
      : route.fulfill({ status: 404, headers, json: { detail: 'Not Found' } }),
  );
  await prepare(page);
  await start(page).click();
  await expect(page.getByRole('alert')).toContainText('Assessment jobs are not available');
  await expect(page.getByRole('button', { name: 'Retry assessment' })).toBeVisible();
  await expect(page).toHaveURL(/#assessment$/);
  expect(legacy).toBe(0);
});

for (const change of ['file', 'view', 'consent', 'mode', 'navigation', 'cancel'] as const) {
  test(`cancels a queued job on ${change} and stops polling`, async ({ page }) => {
    let manifest: MediaJobManifest;
    let cancellations = 0;
    let polls = 0;
    await page.route('**/api/v1/assessment-jobs**', async (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (request.url().endsWith('/cancel')) {
        cancellations++;
        return route.fulfill({ headers, json: snapshot(manifest, 'cancelled') });
      }
      if (request.method() === 'POST') {
        manifest = manifestFrom(request.postDataBuffer());
        return route.fulfill({ status: 202, headers, json: snapshot(manifest, 'queued') });
      }
      polls++;
      return route.fulfill({ headers, json: snapshot(manifest, 'queued') });
    });
    await prepare(page);
    await start(page).click();
    await expect(page.getByRole('status').filter({ hasText: /^Queued$/ })).toBeVisible();
    if (change === 'file') await select(page, 'second.jpg');
    if (change === 'view') await page.getByLabel('Image view').selectOption('side');
    if (change === 'consent') await consent(page).uncheck();
    if (change === 'mode')
      await page.getByLabel('Processing', { exact: true }).selectOption('quality');
    if (change === 'navigation')
      await page.getByRole('link', { name: 'Monitor', exact: true }).click();
    if (change === 'cancel')
      await page.getByRole('button', { name: 'Cancel upload / processing' }).click();
    await expect.poll(() => cancellations).toBe(1);
    if (change === 'cancel')
      await expect(page.getByText('Server cancellation confirmed.')).toBeVisible();
    if (change === 'navigation')
      await page.getByRole('link', { name: 'Photo / video', exact: true }).click();
    const stoppedAt = polls;
    // Allow more than one poll interval to establish that detaching stopped the loop.
    await page.waitForTimeout(1200);
    expect(polls).toBe(stoppedAt);
    await expect(page.getByRole('link', { name: 'View results', exact: true })).toHaveCount(0);
    if (change === 'file')
      await expect(page.getByText('Selected: second.jpg', { exact: false })).toBeVisible();
    else if (change !== 'cancel') await expect(consent(page)).not.toBeChecked();
  });
}

test('retries a known failed job with a new request key', async ({ page }) => {
  const keys: string[] = [];
  await page.route('**/api/v1/assessment-jobs', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const manifest = manifestFrom(route.request().postDataBuffer());
    keys.push(manifest.clientRequestId);
    return route.fulfill({ status: 202, headers, json: snapshot(manifest, 'failed') });
  });
  await prepare(page);
  await start(page).click();
  await expect(page.getByRole('alert')).toContainText('could not be processed');
  await page.getByRole('button', { name: 'Retry assessment' }).click();
  await expect.poll(() => keys.length).toBe(2);
  expect(keys[0]).not.toBe(keys[1]);
});
