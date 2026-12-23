import { test, expect, type Page } from '@playwright/test';
import poseFixture from '../../../fixtures/pose-front.json' with { type: 'json' };

async function stableLandmarks(page: Page) {
  await page.route('**/pose.worker.ts*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
    const fixture = ${JSON.stringify(poseFixture)};
    self.onmessage = ({ data }) => {
      if (data.type === 'init') { self.postMessage({ id: data.id, type: 'ready' }); return; }
      const imageSize = { width: data.bitmap.width, height: data.bitmap.height }; data.bitmap.close();
      self.postMessage({ id: data.id, type: 'frame', frame: { ...fixture, imageSize, timestampMs: data.timestampMs, source: data.source, view: data.view } });
    };`,
    }),
  );
}

async function twoCameras(page: Page) {
  await page.addInitScript(() => {
    const devices = navigator.mediaDevices;
    const original = devices.getUserMedia.bind(devices);
    const state = {
      available: ['camera-one', 'camera-two'],
      requests: [] as string[],
      streams: [] as MediaStream[],
    };
    Object.assign(window, { cameraTest: state });
    devices.enumerateDevices = async () =>
      state.available.map((deviceId, index) => ({
        deviceId,
        kind: 'videoinput',
        label: index === 0 ? 'Built-in camera' : 'USB camera',
        groupId: '',
        toJSON() {
          return {};
        },
      }));
    devices.getUserMedia = async (constraints) => {
      const video = typeof constraints?.video === 'object' ? constraints.video : {};
      const id =
        typeof video.deviceId === 'object' && 'exact' in video.deviceId
          ? String(video.deviceId.exact)
          : 'camera-one';
      state.requests.push(id);
      if (!state.available.includes(id))
        throw new DOMException('Selected camera removed', 'NotFoundError');
      const { deviceId: _selected, ...settings } = video;
      const stream = await original({ audio: false, video: settings });
      const track = stream.getVideoTracks()[0];
      const getSettings = track.getSettings.bind(track);
      track.getSettings = () => ({ ...getSettings(), deviceId: id });
      state.streams.push(stream);
      return stream;
    };
  });
}

test('selected camera reaches inference; mute and Pause retain the session while a camera switch resets it', async ({
  page,
}) => {
  await twoCameras(page);
  await stableLandmarks(page);
  const payloads: Record<string, unknown>[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/sessions')) payloads.push(r.postDataJSON());
  });
  await page.goto('/#camera');
  const selector = page.getByLabel('Camera', { exact: true });
  await expect(selector.getByRole('option')).toHaveCount(3);
  await selector.selectOption('camera-one');
  await page.getByRole('button', { name: 'Start camera', exact: true }).click();
  await expect(page.getByTestId('landmark-count')).toHaveText('33');
  await expect(page.getByTestId('assessment-state')).toHaveText('REFERENCE NEEDED');
  await expect(selector).toBeDisabled();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  const first = await page.getByTestId('session-id').innerText();
  await page.getByRole('button', { name: 'Calibrate', exact: true }).click();
  await expect(page.getByTestId('assessment-state')).toHaveText('GOOD POSTURE');
  await expect(page.getByTestId('measurement-shoulderLineAngleDeg')).toContainText('0.0°');
  await page.evaluate(() =>
    (document.querySelector('video')!.srcObject as MediaStream)
      .getVideoTracks()[0]
      .dispatchEvent(new Event('mute')),
  );
  await expect(page.getByTestId('assessment-state')).toHaveText('CAMERA INTERRUPTED');
  await expect(page.getByTestId('measurement-shoulderLineAngleDeg')).toContainText('—');
  await page.evaluate(() =>
    (document.querySelector('video')!.srcObject as MediaStream)
      .getVideoTracks()[0]
      .dispatchEvent(new Event('unmute')),
  );
  await expect(page.getByTestId('assessment-state')).toHaveText('GOOD POSTURE');
  await expect(page.getByTestId('session-id')).toHaveText(first);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByTestId('assessment-state')).toHaveText('PAUSED');
  await page.getByRole('button', { name: 'Resume camera', exact: true }).click();
  await expect(page.getByTestId('assessment-state')).toHaveText('GOOD POSTURE');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session finished');
  await selector.selectOption('camera-two');
  await page.getByRole('button', { name: 'Start camera', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  await expect(page.getByTestId('session-id')).not.toHaveText(first);
  await expect(page.getByTestId('assessment-state')).toHaveText('REFERENCE NEEDED');
  expect(
    await page.evaluate(() => {
      const state = (
        window as unknown as { cameraTest: { requests: string[]; streams: MediaStream[] } }
      ).cameraTest;
      return {
        requests: state.requests,
        oldEnded: state.streams[0].getTracks().every((t) => t.readyState === 'ended'),
      };
    }),
  ).toEqual({ requests: ['camera-one', 'camera-two'], oldEnded: true });
  expect(payloads).toHaveLength(2);
  for (const payload of payloads)
    expect(Object.keys(payload).sort()).toEqual(['clientRequestId', 'mode', 'pipelineVersion']);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});

test('removed devices show a recoverable error without opening another camera', async ({
  page,
}) => {
  await twoCameras(page);
  await stableLandmarks(page);
  await page.goto('/#camera');
  await expect(page.getByLabel('Camera', { exact: true }).getByRole('option')).toHaveCount(3);
  await page.getByLabel('Camera', { exact: true }).selectOption('camera-one');
  await page.getByRole('button', { name: 'Start camera', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  await page.evaluate(() => {
    (window as unknown as { cameraTest: { available: string[] } }).cameraTest.available = [
      'camera-two',
    ];
    navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
  });
  await expect(page.getByRole('alert')).toContainText('disconnected');
  await expect(page.getByLabel('Camera', { exact: true })).toBeEnabled();
  expect(
    await page.evaluate(
      () => (window as unknown as { cameraTest: { requests: string[] } }).cameraTest.requests,
    ),
  ).toEqual(['camera-one']);
  await page.getByLabel('Camera', { exact: true }).selectOption('camera-two');
  await page.getByRole('button', { name: 'Start camera', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});

test('stalled video clears old measurements and leaves Stop usable', async ({ page }) => {
  await stableLandmarks(page);
  await page.goto('/#camera');
  await page.getByRole('button', { name: 'Start camera', exact: true }).click();
  await page.getByRole('button', { name: 'Calibrate', exact: true }).click();
  await expect(page.getByTestId('assessment-state')).toHaveText('GOOD POSTURE');
  await page.evaluate(() => {
    const video = document.querySelector('video')!;
    const value = video.currentTime;
    Object.defineProperty(video, 'currentTime', { configurable: true, get: () => value });
  });
  await expect(page.getByTestId('assessment-state')).toHaveText('NO DATA', { timeout: 4_000 });
  await expect(page.getByTestId('measurement-shoulderLineAngleDeg')).toContainText('—');
  await expect(page.getByRole('alert')).toContainText('Camera frames stopped arriving', {
    timeout: 8_000,
  });
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('assessment-state')).toHaveText('CAMERA OFF');
  expect(
    await page.locator('video').evaluate((video: HTMLVideoElement) => video.srcObject),
  ).toBeNull();
});

test('all mockup screens remain usable on mobile and planned features never start capture', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const creates: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') creates.push(r.url());
  });
  await page.goto('/');
  for (const hash of ['#camera', '#assessment', '#results', '#settings', '#history']) {
    await page.goto('/' + hash);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
  await expect(page.getByText('No saved history is available yet.')).toBeVisible();
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    window.location.hash = '#settings';
  });
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(page.getByRole('heading', { name: 'Background settings' })).toBeVisible();
  await page.getByRole('link', { name: 'View session summary' }).click();
  await expect(page.getByRole('button', { name: 'Export assessment PDF' })).toBeDisabled();
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click();
  await expect(page.getByLabel('Enable reminders')).toBeDisabled();
  await expect(page.getByLabel('Sampling interval in seconds')).toBeDisabled();
  expect(creates).toEqual([]);
});

test('default capture works when camera enumeration is unsupported', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, 'enumerateDevices', { value: undefined });
  });
  await page.goto('/#camera');
  await expect(
    page.getByText('Camera selection is unavailable here.', { exact: false }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Start camera', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session active');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByTestId('session-status')).toHaveText('Session finished');
});
