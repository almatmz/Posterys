import { _electron as electron } from 'playwright';
import { expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const env = { ...process.env, POSTERYS_SMOKE_TEST: '1' };
const checkSessionApi = process.env.POSTERYS_SMOKE_API === '1';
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
  await page.getByRole('link', { name: 'Camera lab', exact: true }).click();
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
    await page.getByRole('link', { name: 'Photo assessment', exact: true }).click();
    await page
      .getByLabel('Choose a JPEG or PNG image')
      .setInputFiles(fileURLToPath(new URL('../dist/samples/pose.jpg', import.meta.url)));
    await page.getByRole('checkbox', { name: 'I agree to send this selected image' }).check();
    const uploaded = page.waitForResponse((response) =>
      response.url().endsWith('/api/v1/assessments/images'),
    );
    await page.getByRole('button', { name: 'Submit image' }).click();
    expect((await uploaded).status()).toBe(201);
    await expect(page.getByRole('heading', { name: 'Initial result' })).toBeVisible();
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
