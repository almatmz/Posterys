import { test, expect } from '@playwright/test';
import poseFixture from '../../../fixtures/pose-front.json' with { type: 'json' };

test('retains calibration on Pause/Resume and resets it for a new session', async ({ page }) => {
  // Stable synthetic worker output isolates lifecycle from real-camera detection accuracy.
  await page.route('**/pose.worker.ts*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
      const fixture = ${JSON.stringify(poseFixture)};
      self.onmessage = ({ data }) => {
        if (data.type === 'init') { self.postMessage({ id: data.id, type: 'ready' }); return; }
        const imageSize = { width: data.bitmap.width, height: data.bitmap.height };
        data.bitmap.close();
        self.postMessage({ id: data.id, type: 'frame', frame: {
          ...fixture, imageSize, timestampMs: data.timestampMs, source: data.source, view: data.view
        }});
      };
    `,
    }),
  );
  const creates: unknown[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/sessions') && request.method() === 'POST')
      creates.push(request.postDataJSON());
  });
  await page.goto('/#camera');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  const firstId = await page.getByTestId('session-id').innerText();
  await expect(page.getByRole('button', { name: 'Calibrate', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Calibrate', exact: true }).click();
  await expect(page.getByLabel('Posture assessment')).toContainText('Reference ready');
  await expect(page.getByLabel('Posture assessment')).toContainText('Within your reference');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session paused');
  await expect(page.getByLabel('Posture assessment')).toContainText('Reference ready');
  await page.getByRole('button', { name: 'Resume camera' }).click();
  await expect(page.getByTestId('session-id')).toHaveText(firstId);
  await expect(page.getByLabel('Posture assessment')).toContainText('Within your reference');
  const finished = page.waitForResponse((response) =>
    response.url().endsWith(`/sessions/${firstId}/finish`),
  );
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  const summary = await (await finished).json();
  expect(summary.endedAt).not.toBeNull();
  expect(summary.assessedMs).toBeGreaterThan(0);
  expect(summary.unknownMs).toBeGreaterThan(0);
  await expect(page.getByTestId('session-status')).toHaveText('Session finished');
  await expect(page.getByLabel('Posture assessment')).not.toContainText('Reference ready');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  await expect(page.getByTestId('session-id')).not.toHaveText(firstId);
  await expect(page.getByRole('button', { name: 'Calibrate', exact: true })).toBeEnabled();
  await expect(page.getByLabel('Posture assessment')).toContainText('No assessment yet');
  expect(creates).toHaveLength(2);
  expect(creates[0]).toMatchObject({ mode: 'seated', clientRequestId: expect.any(String) });
  expect(Object.keys(creates[0] as object).sort()).toEqual([
    'clientRequestId',
    'mode',
    'pipelineVersion',
  ]);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session finished');
});

test('retries offline creation with the same key and saves after Stop', async ({ page }) => {
  let offline = true;
  const keys: string[] = [];
  await page.route('**/sessions', async (route) => {
    keys.push(route.request().postDataJSON().clientRequestId);
    if (offline) await route.abort('connectionrefused');
    else await route.continue();
  });
  await page.goto('/#camera');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Local session · API unavailable');
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText(
    'Stopped locally · summary not saved',
  );
  await expect
    .poll(() =>
      page.locator('video').evaluate((video: HTMLVideoElement) => video.srcObject === null),
    )
    .toBe(true);
  // Pending summaries survive client-side navigation until explicitly retried.
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await page.getByRole('link', { name: 'Camera lab', exact: true }).click();
  offline = false;
  await page.getByRole('button', { name: 'Retry synchronization' }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session finished');
  expect(new Set(keys).size).toBe(1);
});

test('finishes a delayed create after Stop while a newer session remains active', async ({
  page,
}) => {
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  let count = 0;
  await page.route('**/sessions', async (route) => {
    if (++count === 1) {
      const response = await route.fetch();
      await delayed;
      await route.fulfill({ response });
    } else await route.continue();
  });
  await page.goto('/#camera');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect.poll(() => count).toBe(1);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  const newerId = await page.getByTestId('session-id').innerText();
  const oldFinished = page.waitForResponse((response) =>
    /\/sessions\/[^/]+\/finish$/.test(response.url()),
  );
  release();
  expect((await oldFinished).ok()).toBe(true);
  await expect(page.getByTestId('session-id')).toHaveText(newerId);
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session finished');
});
