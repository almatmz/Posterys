import { _electron as electron } from 'playwright';
import { expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const env = { ...process.env, POSTERYS_SMOKE_TEST: '1' };
const checkSessionApi = process.env.POSTERYS_SMOKE_API === '1';
const mediaJobs = [];
delete env.ELECTRON_RUN_AS_NODE;
delete env.POSTERYS_DEV_URL;
const app = await electron.launch({
  args: [
    '--use-fake-device-for-media-stream',
    fileURLToPath(new URL('../', import.meta.url)).replace(/[\\/]$/, ''),
  ],
  env,
});
try {
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.getByRole('link', { name: 'Monitor', exact: true }).click();
  await page.getByRole('button', { name: 'Try sample image' }).click();
  await page.getByTestId('landmark-count').filter({ hasText: '33' }).waitFor({ timeout: 90_000 });
  await app.evaluate(({ dialog }) => {
    globalThis.permissionPrompts = 0;
    dialog.showMessageBox = async () => {
      globalThis.permissionPrompts += 1;
      return { response: 0, checkboxChecked: false };
    };
  });
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled({
    timeout: 10_000,
  });
  let sessionId;
  if (checkSessionApi) {
    await expect(page.getByTestId('session-status')).toHaveText('Session active');
    sessionId = await page.getByTestId('session-id').innerText();
  }
  expect(await app.evaluate(() => globalThis.permissionPrompts)).toBe(1);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  if (checkSessionApi)
    await expect(page.getByTestId('session-status')).toHaveText('Session paused');
  await page.getByRole('button', { name: 'Resume camera' }).click();
  if (checkSessionApi) await expect(page.getByTestId('session-id')).toHaveText(sessionId);
  const microphone = await page.evaluate(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      return 'unexpectedly allowed';
    } catch (error) {
      return error.name;
    }
  });
  expect(microphone).toBe('NotAllowedError');
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  if (checkSessionApi)
    await expect(page.getByTestId('session-status')).toHaveText('Session finished');
  await page.getByRole('button', { name: 'Try sample image' }).click();
  await expect(page.getByTestId('landmark-count')).toHaveText('33', { timeout: 60_000 });
  if (checkSessionApi) {
    await page.getByRole('link', { name: 'Photo / video', exact: true }).click();
    await page
      .getByLabel('Choose a JPEG or PNG image')
      .setInputFiles(fileURLToPath(new URL('../dist/samples/pose.jpg', import.meta.url)));
    await page.getByRole('checkbox', { name: 'I agree to send this selected image' }).check();
    const uploaded = page.waitForResponse((response) =>
      response.url().endsWith('/api/v1/assessments/images'),
    );
    await page.getByRole('button', { name: 'Analyze image' }).click();
    expect((await uploaded).status()).toBe(201);
    await expect(page.getByRole('heading', { name: 'Initial result' })).toBeVisible();
    await page.getByRole('link', { name: 'Photo / video', exact: true }).click();
    await page.getByLabel('Processing', { exact: true }).selectOption('job');
    for (const [kind, inputFile] of [
      ['image', new URL('../dist/samples/pose.jpg', import.meta.url)],
      ['video', new URL('../../../fixtures/sampling-colours.mp4', import.meta.url)],
    ]) {
      await page
        .getByLabel('Choose a JPEG or PNG image, or an MP4 video')
        .setInputFiles(fileURLToPath(inputFile));
      if (kind === 'video') await expect(page.getByLabel('Selected video preview')).toBeVisible();
      await page
        .getByRole('checkbox', {
          name:
            kind === 'video'
              ? 'I agree to send sampled frames and metadata'
              : 'I agree to send this selected image',
        })
        .check();
      const replies = [];
      const observe = (response) => {
        if (response.url().includes('/api/v1/assessment-jobs')) replies.push(response);
      };
      page.on('response', observe);
      try {
        await page.getByRole('button', { name: 'Start assessment', exact: true }).click();
        const accepted = () =>
          replies.find(
            (response) =>
              response.url().endsWith('/api/v1/assessment-jobs') &&
              response.request().method() === 'POST',
          );
        await expect.poll(accepted).toBeTruthy();
        expect(accepted().status()).toBe(202);
        const job = await accepted().json();
        await expect(page.getByRole('heading', { name: 'Assessment completed' })).toBeVisible({
          timeout: 30_000,
        });
        const completed = replies.find((response) =>
          response.url().endsWith(`/${job.jobId}/result`),
        );
        expect(completed.status()).toBe(200);
        const result = await completed.json();
        expect(result.jobId).toBe(job.jobId);
        expect(result.inputType).toBe(kind);
        expect(result.frames).toHaveLength(kind === 'video' ? 3 : 1);
        await expect(page.getByRole('alert')).toHaveCount(0);
        mediaJobs.push({
          inputType: kind,
          frames: result.frames.length,
          pipeline: result.pipelineVersion,
        });
      } finally {
        page.off('response', observe);
      }
      if (kind === 'image')
        await page.getByRole('link', { name: 'Photo / video', exact: true }).click();
    }
  }
  const preferences = await app.evaluate(({ BrowserWindow }) => {
    const preferences = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
    return {
      sandbox: preferences.sandbox,
      nodeIntegration: preferences.nodeIntegration,
      contextIsolation: preferences.contextIsolation,
    };
  });
  if (!preferences.sandbox || preferences.nodeIntegration || !preferences.contextIsolation)
    throw new Error('Unexpected renderer permissions');
  if (errors.length) throw new Error(errors.join('\n'));
  await mkdir(new URL('../test-results/', import.meta.url), { recursive: true });
  await page.screenshot({
    path: fileURLToPath(new URL('../test-results/desktop.png', import.meta.url)),
    fullPage: true,
  });
  console.log(
    JSON.stringify({
      url: page.url(),
      landmarks: 33,
      preferences,
      sessionApi: checkSessionApi,
      imageApi: checkSessionApi,
      mediaJobs,
    }),
  );
} catch (error) {
  const pages = app.windows();
  for (const page of pages)
    console.error(
      await page
        .locator('body')
        .innerText()
        .catch(() => 'No renderer body'),
    );
  throw error;
} finally {
  await app.close();
}
