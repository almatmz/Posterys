import { cp, mkdir, access, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const assets = [
  {
    path: 'public/mediapipe/pose_landmarker_lite.task',
    url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    sha256: '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
  },
  {
    path: 'public/samples/pose.jpg',
    url: 'https://storage.googleapis.com/mediapipe-assets/pose.jpg',
    sha256: 'c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b',
  },
];
const checkOnly = process.argv.includes('--check');
if (!checkOnly) {
  await mkdir(new URL('public/mediapipe/', root), { recursive: true });
  await mkdir(new URL('public/samples/', root), { recursive: true });
  await cp(
    new URL('node_modules/@mediapipe/tasks-vision/wasm/', root),
    new URL('public/mediapipe/wasm/', root),
    { recursive: true },
  );
}
for (const asset of assets) {
  const target = new URL(asset.path, root);
  try {
    await access(target);
  } catch {
    if (checkOnly) throw new Error(`Missing ${asset.path}. Run npm run setup:assets first.`);
    console.log(`Downloading ${asset.url}`);
    const response = await fetch(asset.url, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`Asset download failed: HTTP ${response.status}`);
    await writeFile(target, Buffer.from(await response.arrayBuffer()));
  }
  const bytes = await readFile(target);
  if (createHash('sha256').update(bytes).digest('hex') !== asset.sha256)
    throw new Error(
      `Asset checksum mismatch: ${fileURLToPath(target)}. Remove this asset and run npm run setup:assets again.`,
    );
  console.log(
    `${asset.path}: ${bytes.length} bytes; sha256 ${createHash('sha256').update(bytes).digest('hex')}`,
  );
}
for (const name of ['vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) {
  await access(new URL(`public/mediapipe/wasm/${name}`, root));
}
