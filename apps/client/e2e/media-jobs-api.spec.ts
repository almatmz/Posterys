import { expect, test, type Page, type Response } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import type { MediaJob, MediaJobResult } from '../../../contracts/media-jobs';

// These scenarios use the running POST-22 API. No job routes or responses are replaced.
const jobPath = '/api/v1/assessment-jobs';
const imagePath = fileURLToPath(new URL('../public/samples/pose.jpg', import.meta.url));
const videoPath = fileURLToPath(new URL('../../../fixtures/sampling-colours.mp4', import.meta.url));
const input = (page: Page) => page.getByLabel('Choose a JPEG or PNG image, or an MP4 video');
const start = (page: Page) => page.getByRole('button', { name: 'Start assessment', exact: true });
const imageConsent = (page: Page) =>
  page.getByRole('checkbox', { name: 'I agree to send this selected image' });

function observeJobs(page: Page) {
  const replies: Response[] = [];
  const legacy: string[] = [];
  page.on('response', (response) => {
    if (new URL(response.url()).pathname.startsWith(jobPath)) replies.push(response);
  });
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/assessments/images')
      legacy.push(request.url());
  });
  const creation = () =>
    replies.find(
      (response) =>
        new URL(response.url()).pathname === jobPath && response.request().method() === 'POST',
    );
  return { replies, legacy, creation };
}

async function png(page: Page) {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const context = canvas.getContext('2d')!;
    const gradient = context.createLinearGradient(0, 0, 320, 240);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(1, '#306060');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 320, 240);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(encoded, 'base64');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/#assessment');
  await page.getByLabel('Processing', { exact: true }).selectOption('job');
});

for (const kind of ['JPEG', 'PNG', 'MP4'] as const) {
  test(`creates a real ${kind} job, polls its status and renders matching results`, async ({
    page,
  }) => {
    const network = observeJobs(page);
    if (kind === 'PNG') {
      await input(page).setInputFiles({
        name: 'gradient.png',
        mimeType: 'image/png',
        buffer: await png(page),
      });
      await page.getByLabel('Image view').selectOption('side');
    } else await input(page).setInputFiles(kind === 'MP4' ? videoPath : imagePath);
    if (kind === 'MP4') await expect(page.getByLabel('Selected video preview')).toBeVisible();
    const durationMs =
      kind === 'MP4'
        ? await page
            .getByLabel('Selected video preview')
            .evaluate((video) => (video as HTMLVideoElement).duration * 1000)
        : 0;
    await expect(start(page)).toBeDisabled();
    expect(network.creation()).toBeUndefined();
    await page
      .getByRole('checkbox', {
        name:
          kind === 'MP4'
            ? 'I agree to send sampled frames and metadata'
            : 'I agree to send this selected image',
      })
      .check();
    await start(page).click();
    await expect.poll(network.creation).toBeTruthy();
    const response = network.creation()!;
    expect(response.status()).toBe(202);
    const job = (await response.json()) as MediaJob;
    expect(job.clientRequestId).not.toBe('');
    expect(job.inputType).toBe(kind === 'MP4' ? 'video' : 'image');
    expect(job.view).toBe(kind === 'PNG' ? 'side' : 'front');
    expect(job.totalFrames).toBe(kind === 'MP4' ? 3 : 1);
    await expect(page.getByRole('heading', { name: 'Assessment completed' })).toBeVisible();
    const completed = network.replies.find(
      (reply) => new URL(reply.url()).pathname === `${jobPath}/${job.jobId}/result`,
    )!;
    expect(completed.status()).toBe(200);
    const result = (await completed.json()) as MediaJobResult;
    expect(result.jobId).toBe(job.jobId);
    expect(result.view).toBe(job.view);
    expect(result.frames).toHaveLength(job.totalFrames);
    expect(result.pipelineVersion).toContain('posterys-media-inference/');
    const metricKeys =
      job.view === 'front'
        ? ['shoulderTilt', 'pelvicTilt', 'torsoLean', 'leftElbow', 'rightElbow']
        : ['leftElbow', 'rightElbow', 'leftKnee', 'rightKnee', 'leftFootPitch', 'rightFootPitch'];
    result.frames.forEach((frame, index) => {
      expect(frame.index).toBe(index);
      expect(frame.measurements.map((measurement) => measurement.key).sort()).toEqual(
        [...metricKeys].sort(),
      );
      frame.measurements.forEach((measurement) => {
        if (measurement.available) expect(Number.isFinite(measurement.value)).toBe(true);
        else expect(measurement.value).toBeNull();
      });
      expect(frame.imageSize).toEqual(
        kind === 'JPEG' ? { width: 1000, height: 667 } : { width: 320, height: 240 },
      );
      expect(frame.timestampMs).toBeCloseTo(
        kind === 'MP4' ? ((index + 0.5) * durationMs) / 3 : 0,
        1,
      );
    });
    const snapshots = network.replies.filter(
      (reply) => new URL(reply.url()).pathname === `${jobPath}/${job.jobId}`,
    );
    expect(snapshots.length).toBeGreaterThan(0);
    expect(((await snapshots.at(-1)!.json()) as MediaJob).status).toBe('completed');
    await expect(page.getByRole('region', { name: /^Frame \d result$/ })).toHaveCount(
      job.totalFrames,
    );
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(network.legacy).toEqual([]);
    await page.getByRole('link', { name: 'Photo / video', exact: true }).click();
    await page.getByRole('link', { name: 'View results', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Assessment completed' })).toBeVisible();
    expect(
      network.replies.filter(
        (reply) => new URL(reply.url()).pathname === jobPath && reply.request().method() === 'POST',
      ),
    ).toHaveLength(1);
  });
}

test('shows a real server validation error without creating or displaying a result', async ({
  page,
}) => {
  const network = observeJobs(page);
  // Decodable PNG bytes deliberately disagree with the JPEG filename and manifest.
  await input(page).setInputFiles({
    name: 'mismatch.jpg',
    mimeType: 'image/jpeg',
    buffer: await png(page),
  });
  await imageConsent(page).check();
  await start(page).click();
  await expect.poll(network.creation).toBeTruthy();
  const response = network.creation()!;
  expect(response.status()).toBe(415);
  const error = await response.json();
  expect(error.code).toBe('FILE_CONTENT_MISMATCH');
  await expect(page.getByRole('alert')).toHaveText(error.message);
  await expect(page.getByRole('button', { name: 'Retry assessment' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'View results', exact: true })).toHaveCount(0);
  expect(network.replies.some((reply) => new URL(reply.url()).pathname.endsWith('/result'))).toBe(
    false,
  );
  expect(network.legacy).toEqual([]);
});

test('detaches a real accepted job and honours the authoritative cancellation response', async ({
  page,
}) => {
  const network = observeJobs(page);
  await input(page).setInputFiles(imagePath);
  await expect(page.getByText(/Person detected\. Visible landmark ratio:/)).toBeVisible();
  await imageConsent(page).check();
  // Hold client poll timers, so a fast server cannot navigate away before cancellation.
  // The server and HTTP responses run normally; completion may still win the race.
  await page.clock.install({ time: new Date('2026-12-31T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-31T00:00:01Z'));
  await start(page).dispatchEvent('click');
  await expect.poll(network.creation).toBeTruthy();
  const creation = network.creation()!;
  expect(creation.status()).toBe(202);
  const job = (await creation.json()) as MediaJob;
  await expect(page.getByText(`Job: ${job.jobId}`, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel upload / processing' }).dispatchEvent('click');
  const cancellation = () =>
    network.replies.find(
      (reply) => new URL(reply.url()).pathname === `${jobPath}/${job.jobId}/cancel`,
    );
  await expect.poll(cancellation).toBeTruthy();
  expect(cancellation()!.status()).toBe(200);
  const terminal = (await cancellation()!.json()) as MediaJob;
  expect(['cancelled', 'completed', 'failed']).toContain(terminal.status);
  await expect(
    page.getByText(
      terminal.status === 'cancelled'
        ? 'Server cancellation confirmed.'
        : `The server had already ${terminal.status} this job. Its result was discarded locally.`,
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'View results', exact: true })).toHaveCount(0);
  expect(network.replies.some((reply) => new URL(reply.url()).pathname.endsWith('/result'))).toBe(
    false,
  );
});
