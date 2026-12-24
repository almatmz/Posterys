import { test, expect } from '@playwright/test';
import poseFixture from '../../../fixtures/pose-front.json' with { type: 'json' };

test('shows quality warnings and recovery hints, clears green posture on unusable frames, and never presents a medical diagnosis', async ({
  page,
}) => {
  await page.route('**/pose.worker.ts*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
        const base = ${JSON.stringify(poseFixture)};
        let scenario = 'good';
        self.onmessage = ({ data }) => {
          if (data.type === 'init') {
            self.postMessage({ id: data.id, type: 'ready' });
            return;
          }
          const imageSize = { width: data.bitmap.width, height: data.bitmap.height };
          data.bitmap.close();
          let frame;
          if (scenario === 'no_pose') {
            frame = {
              ...base,
              status: 'no_pose',
              landmarks: [],
              worldLandmarks: [],
              imageSize,
              timestampMs: data.timestampMs,
              source: data.source,
              view: data.view,
            };
          } else if (scenario === 'off_center') {
            const landmarks = base.landmarks.map((pt, idx) => {
              if (idx === 0) return { ...pt, x: 0.78, y: 0.22 };
              if (idx === 11) return { ...pt, x: 0.66, y: 0.36 };
              if (idx === 12) return { ...pt, x: 0.9, y: 0.36 };
              return pt;
            });
            frame = {
              ...base,
              landmarks,
              imageSize,
              timestampMs: data.timestampMs,
              source: data.source,
              view: data.view,
            };
          } else {
            frame = {
              ...base,
              imageSize,
              timestampMs: data.timestampMs,
              source: data.source,
              view: data.view,
            };
          }
          self.postMessage({ id: data.id, type: 'result', frame });
        };
        const bc = new BroadcastChannel('posterys-quality-test');
        bc.onmessage = ({ data }) => { scenario = data; };
      `,
    }),
  );

  await page.goto('/#camera');
  await page.getByRole('button', { name: 'Start camera', exact: true }).click();

  await expect(page.getByTestId('frame-quality-status')).toHaveText('Suitable for tracking');
  await expect(page.getByTestId('quality-check-personVisibility')).toContainText('OK');
  await expect(page.getByTestId('quality-check-frameCoverage')).toContainText('OK');
  await expect(page.getByTestId('quality-check-cameraPosition')).toContainText('OK');
  await expect(page.getByTestId('frame-quality-disclaimer')).toContainText(
    'not provide a medical diagnosis',
  );

  // Calibrate in an acceptable view and confirm GOOD POSTURE.
  await page.getByRole('button', { name: 'Calibrate', exact: true }).click();
  await expect(page.getByTestId('assessment-state')).toHaveText('GOOD POSTURE');

  // Switch to an off-center (degraded) view: warn with recovery hint.
  await page.evaluate(() => {
    const bc = new BroadcastChannel('posterys-quality-test');
    bc.postMessage('off_center');
    bc.close();
  });
  await expect(page.getByTestId('frame-quality-status')).toHaveText('Low quality · adjust view');
  await expect(page.getByTestId('quality-warning-SUBJECT_OFF_CENTER')).toContainText(
    'Center your head and shoulders',
  );

  // Switch to an unusable (no person) view: clear green posture immediately and show blocking hint.
  await page.evaluate(() => {
    const bc = new BroadcastChannel('posterys-quality-test');
    bc.postMessage('no_pose');
    bc.close();
  });
  await expect(page.getByTestId('frame-quality-status')).toHaveText(
    'Unsuitable · adjustment needed',
  );
  await expect(page.getByTestId('assessment-state')).toHaveText('NO DATA');
  await expect(page.getByTestId('quality-warning-NO_PERSON_DETECTED')).toContainText(
    'Step into the camera view',
  );

  // Recover back to a suitable view.
  await page.evaluate(() => {
    const bc = new BroadcastChannel('posterys-quality-test');
    bc.postMessage('good');
    bc.close();
  });
  await expect(page.getByTestId('frame-quality-status')).toHaveText('Suitable for tracking');
  await expect(page.getByTestId('assessment-state')).toHaveText('GOOD POSTURE');

  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});

test('shows actionable recovery hints on Results for a dark uploaded image', async ({ page }) => {
  await page.goto('/#assessment');
  const darkPngBase64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#080808';
    ctx.fillRect(0, 0, 400, 400);
    return canvas.toDataURL('image/png').split(',')[1];
  });

  await page.getByLabel('Choose a JPEG or PNG image').setInputFiles({
    name: 'dark-room.png',
    mimeType: 'image/png',
    buffer: Buffer.from(darkPngBase64, 'base64'),
  });
  await page.getByRole('checkbox', { name: 'I agree to send this selected image' }).check();
  await page.getByRole('button', { name: 'Analyze image' }).click();

  await expect(page.getByRole('heading', { name: 'Initial result' })).toBeVisible();
  const qualityNotice = page.getByLabel('Image quality');
  await expect(qualityNotice).toContainText('Image quality: UNUSABLE');
  await expect(qualityNotice).toContainText('too dark');
  await expect(qualityNotice).toContainText('Turn on a light in front of you');
});
