import { test, expect } from '@playwright/test';

test('connects to the real health API and detects 33 landmarks from a local sample', async ({
  page,
}) => {
  const requests: { url: string; method: string }[] = [];
  const errors: string[] = [];
  page.on('request', (request) => requests.push({ url: request.url(), method: request.method() }));
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'API connected' })).toBeVisible();
  await page.getByRole('link', { name: 'Open camera lab' }).click();
  await page.getByRole('button', { name: 'Try sample image' }).click();
  await expect(page.getByTestId('landmark-count')).toHaveText('33');
  await expect(page.getByTestId('pose-status')).toHaveText('Pose detected');
  await page.getByLabel('Assessment view').selectOption('side');
  await expect(page.getByTestId('landmark-count')).toHaveText('33');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('landmark-count')).toHaveText('—');
  expect(requests.filter((request) => request.method !== 'GET')).toEqual([]);
  expect(requests.every((request) => new URL(request.url).hostname === '127.0.0.1')).toBe(true);
  expect(errors).toEqual([]);
});

test('starts, pauses, resumes and finishes a real API session on navigation', async ({
  page,
  request,
}) => {
  await page.goto('/#camera');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  const sessionId = await page.getByTestId('session-id').innerText();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session paused');
  await expect(page.getByRole('heading', { name: 'Camera lab.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resume camera' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume camera' }).click();
  await expect(page.getByTestId('session-id')).toHaveText(sessionId);
  await expect(page.getByTestId('pose-status')).toHaveText('NO DATA');
  await page.evaluate(() => {
    (window as unknown as { capturedStream: MediaStream }).capturedStream = (
      document.querySelector('video') as HTMLVideoElement
    ).srcObject as MediaStream;
  });
  const finished = page.waitForResponse((response) =>
    response.url().endsWith(`/sessions/${sessionId}/finish`),
  );
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  expect((await finished).ok()).toBe(true);
  const stored = await request.get(`http://127.0.0.1:8000/sessions/${sessionId}`);
  expect((await stored.json()).endedAt).not.toBeNull();
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          (window as unknown as { capturedStream: MediaStream }).capturedStream
            .getTracks()
            .every((track) => track.readyState === 'ended'),
        ),
      { timeout: 5000 },
    )
    .toBe(true);
  await page.getByRole('link', { name: 'Camera lab', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeEnabled();
  await expect(page.getByTestId('session-status')).toHaveText('Session finished');
});

test('handles denial and missing model assets with usable controls', async ({ page }) => {
  const sessions: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/sessions')) sessions.push(request.url());
  });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException('Denied for test', 'NotAllowedError'));
  });
  await page.goto('/#camera');
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByRole('alert')).toContainText('Camera access was denied');
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeEnabled();
  await page.route('**/pose_landmarker_lite.task', (route) =>
    route.fulfill({ status: 404, body: 'Missing model' }),
  );
  await page.getByRole('button', { name: 'Try sample image' }).click();
  await expect(page.getByTestId('pose-status')).toHaveText('Pose unavailable');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeEnabled();
  expect(sessions).toEqual([]);
});

test('keeps navigation and camera controls usable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#camera');
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  const stage = await page.locator('.preview-stage').boundingBox();
  expect(stage!.x + stage!.width).toBeLessThanOrEqual(390);
});
