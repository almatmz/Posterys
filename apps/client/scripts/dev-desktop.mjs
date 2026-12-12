import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import electron from 'electron';

const server = await createServer();
await server.listen();
server.printUrls();
const env = { ...process.env, POSTERYS_DEV_URL: 'http://127.0.0.1:5173' };
delete env.ELECTRON_RUN_AS_NODE;
// Electron is the user-facing application, so its window must not be hidden.
const child = spawn(electron, ['.'], { stdio: 'inherit', env, windowsHide: false });
console.log('Launching Posterys Desktop. Close its window or press Ctrl+C to stop.');
let closing = false;
async function close(code = 0) {
  if (closing) return;
  closing = true;
  child.kill();
  await server.close();
  process.exit(code);
}
child.on('exit', (code) => void close(code ?? 0));
child.on('error', (error) => {
  console.error(error);
  void close(1);
});
process.on('SIGINT', () => void close());
process.on('SIGTERM', () => void close());
