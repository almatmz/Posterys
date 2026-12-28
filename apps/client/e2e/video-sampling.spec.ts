import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { MediaJob, MediaJobManifest, MediaJobResult } from '../../../contracts/media-jobs';

const clip = await readFile(new URL('../../../fixtures/sampling-colours.mp4', import.meta.url));
const input = (page: Page) => page.getByLabel('Choose a JPEG or PNG image, or an MP4 video');
const consent = (page: Page) =>
  page.getByRole('checkbox', { name: 'I agree to send sampled frames and metadata' });
const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': '*',
};
async function prepare(page: Page) {
  await page.goto('/#assessment');
  await page.getByLabel('Processing', { exact: true }).selectOption('job');
  await input(page).setInputFiles({ name: 'colours.mp4', mimeType: 'video/mp4', buffer: clip });
  await expect(page.getByLabel('Selected video preview')).toBeVisible();
}
function snapshot(
  manifest: MediaJobManifest,
  status: 'queued' | 'processing' | 'completed',
): MediaJob {
  const base = {
    schemaVersion: '0.1.0-draft' as const,
    jobId: 'video-test-job',
    clientRequestId: manifest.clientRequestId,
    inputType: 'video' as const,
    view: manifest.view,
    createdAt: '2026-12-28T09:00:00Z',
    updatedAt: '2026-12-28T09:00:01Z',
    totalFrames: manifest.inputType === 'video' ? manifest.frames.length : 1,
    processedFrames: status === 'completed' ? 3 : status === 'processing' ? 1 : 0,
  };
  return status === 'completed'
    ? { ...base, status, assessmentId: 'video-test-result', error: null }
    : { ...base, status, assessmentId: null, error: null };
}

test('real MP4 decoding extracts different start/middle/end frames and releases the decoder', async ({
  page,
}) => {
  await page.goto('/#assessment');
  const checked = await page.evaluate(async (encoded) => {
    const path = '/src/features/media/video-sampling.ts';
    const { sampleVideo } = (await import(
      path
    )) as typeof import('../src/features/media/video-sampling');
    const file = new File([Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))], 'colours.mp4', {
      type: 'video/mp4',
    });
    let revoked = 0;
    const original = URL.revokeObjectURL;
    URL.revokeObjectURL = (url) => {
      revoked++;
      original.call(URL, url);
    };
    try {
      const sampled = await sampleVideo(file, new AbortController().signal, () => {});
      const colours = [];
      for (const { blob } of sampled.frames) {
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d')!;
        context.drawImage(bitmap, 0, 0, 1, 1);
        colours.push(Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3));
        bitmap.close();
        canvas.width = canvas.height = 0;
      }
      return {
        descriptors: sampled.frames.map((frame) => frame.descriptor),
        durationMs: sampled.durationMs,
        colours,
        revoked,
      };
    } finally {
      URL.revokeObjectURL = original;
    }
  }, clip.toString('base64'));
  expect(checked.descriptors).toHaveLength(3);
  checked.descriptors.forEach((frame, index) => {
    expect(frame.index).toBe(index);
    expect(frame.imageSize).toEqual({ width: 320, height: 240 });
    expect(frame.timestampMs).toBeCloseTo(((index + 0.5) * checked.durationMs) / 3, 1);
  });
  expect(checked.colours[0][0]).toBeGreaterThan(200);
  expect(checked.colours[0][1]).toBeLessThan(50);
  expect(checked.colours[1][1]).toBeGreaterThan(200);
  expect(checked.colours[1][0]).toBeLessThan(50);
  expect(checked.colours[2][2]).toBeGreaterThan(200);
  expect(checked.colours[2][0]).toBeLessThan(50);
  expect(checked.revoked).toBe(1);
});

test('uploads only sampled JPEGs after consent and follows the video job through results', async ({
  page,
}) => {
  let manifest: Extract<MediaJobManifest, { inputType: 'video' }>;
  let uploads = 0;
  let polls = 0;
  await page.route('**/api/v1/assessment-jobs**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (request.method() === 'POST') {
      uploads++;
      const form = await new Response(new Uint8Array(request.postDataBuffer()!), {
        headers: { 'content-type': request.headers()['content-type'] },
      }).formData();
      manifest = JSON.parse(String(form.get('manifest')));
      expect(manifest.inputType).toBe('video');
      expect(manifest.samplingVersion).toBe('uniform-midpoints-v1');
      expect(manifest.consentToProcess).toBe(true);
      expect(manifest.frames).toHaveLength(3);
      expect(manifest.sourceSize).toEqual({ width: 320, height: 240 });
      expect(form.has('file')).toBe(false);
      expect([...form.keys()].sort()).toEqual(['frames', 'frames', 'frames', 'manifest']);
      const frames = form.getAll('frames') as File[];
      for (const [index, frame] of frames.entries()) {
        expect(frame.name).toBe(manifest.frames[index].filename);
        expect(frame.type).toBe('image/jpeg');
        expect(frame.size).toBeLessThanOrEqual(512 * 1024);
        expect(Array.from(new Uint8Array(await frame.arrayBuffer()).slice(0, 2))).toEqual([
          255, 216,
        ]);
      }
      return route.fulfill({ status: 202, headers, json: snapshot(manifest, 'queued') });
    }
    if (request.url().endsWith('/result')) {
      const result: MediaJobResult = {
        schemaVersion: '0.1.0-draft',
        jobId: 'video-test-job',
        assessmentId: 'video-test-result',
        inputType: 'video',
        view: manifest.view,
        createdAt: '2026-12-28T09:00:02Z',
        pipelineVersion: 'controlled-video-job',
        frames: manifest.frames.map((frame) => ({
          index: frame.index,
          timestampMs: frame.timestampMs,
          imageSize: frame.imageSize,
          quality: 'USABLE',
          reasons: [],
          measurements: [],
        })),
      };
      return route.fulfill({ headers, json: result });
    }
    return route.fulfill({
      headers,
      json: snapshot(manifest, ++polls === 1 ? 'processing' : 'completed'),
    });
  });
  await prepare(page);
  expect(uploads).toBe(0);
  await expect(page.getByRole('button', { name: 'Start assessment', exact: true })).toBeDisabled();
  await expect(page.getByText(/Original video and audio are not sent/)).toBeVisible();
  await consent(page).check();
  await page.getByRole('button', { name: 'Start assessment', exact: true }).click();
  await expect(page.getByText('1 of 3 frames processed')).toBeVisible();
  await expect(page.getByText('3 of 3 frames prepared locally')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Assessment completed' })).toBeVisible();
  await expect(page.getByText('3 frames returned by the processing service.')).toBeVisible();
  await expect(page.getByRole('region', { name: /^Frame \d result$/ })).toHaveCount(3);
  await expect(page.getByLabel('Selected video preview')).toBeVisible();
  expect(uploads).toBe(1);
});

for (const change of ['cancel', 'file', 'consent', 'navigation'] as const) {
  test(`stops video preparation on ${change} before any upload, including late encoder callbacks`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const encode = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
        encode.call(this, (blob) => setTimeout(() => callback(blob), 700), type, quality);
      };
    });
    let posts = 0;
    page.on('request', (request) => {
      if (request.method() === 'POST') posts++;
    });
    await prepare(page);
    await consent(page).check();
    await page.getByRole('button', { name: 'Start assessment', exact: true }).click();
    await expect(page.getByText('0 of 3 frames prepared locally')).toBeVisible();
    if (change === 'cancel')
      await page.getByRole('button', { name: 'Cancel upload / processing' }).click();
    if (change === 'file')
      await input(page).setInputFiles({ name: 'new.mp4', mimeType: 'video/mp4', buffer: clip });
    if (change === 'consent') await consent(page).uncheck();
    if (change === 'navigation')
      await page.getByRole('link', { name: 'Monitor', exact: true }).click();
    if (change === 'cancel')
      await expect(page.getByText('Preparation cancelled. Nothing was uploaded.')).toBeVisible();
    if (change === 'file') {
      await expect(consent(page)).not.toBeChecked();
      await expect(page.getByText('Selected: new.mp4', { exact: false })).toBeVisible();
    }
    await page.waitForTimeout(800);
    expect(posts).toBe(0);
    await expect(page.getByRole('heading', { name: 'Assessment completed' })).toHaveCount(0);
  });
}

test('rejects a renamed file and a truncated MP4 without uploading; switching to quick check clears video', async ({
  page,
}) => {
  let posts = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST') posts++;
  });
  await prepare(page);
  for (const buffer of [Buffer.from('not mp4'), clip.subarray(0, 32)]) {
    await input(page).setInputFiles({ name: 'broken.mp4', mimeType: 'video/mp4', buffer });
    await expect(page.getByRole('alert')).toContainText(/MP4 header|could not be decoded/);
    await expect(
      page.getByRole('button', { name: 'Start assessment', exact: true }),
    ).toBeDisabled();
  }
  await input(page).setInputFiles({ name: 'colours.mp4', mimeType: 'video/mp4', buffer: clip });
  await expect(page.getByLabel('Selected video preview')).toBeVisible();
  await page.getByLabel('Processing', { exact: true }).selectOption('quality');
  await expect(page.getByRole('alert')).toContainText('Choose a JPEG or PNG');
  await expect(page.getByRole('button', { name: 'Analyze image' })).toBeDisabled();
  expect(posts).toBe(0);
});
