import { existsSync, readFileSync, readdirSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const client = join(root, "apps", "client");
const tools = join(root, ".tools");
const target = process.argv[2] ?? "web";
if (!["web", "desktop"].includes(target)) {
  console.error("Usage: node scripts/dev.mjs [web|desktop]");
  process.exit(1);
}

const candidates = [process.execPath];
const savedPath = join(tools, "node-path.txt");
if (existsSync(savedPath))
  candidates.push(readFileSync(savedPath, "utf8").trim());
if (existsSync(tools)) {
  for (const entry of readdirSync(tools)) {
    if (/^node-v24\..*-win-x64$/.test(entry))
      candidates.push(join(tools, entry, "node.exe"));
  }
}
const executable = candidates.find((candidate) => {
  if (!existsSync(candidate)) return false;
  const version = spawnSync(candidate, ["--version"], {
    encoding: "utf8",
    windowsHide: true,
  }).stdout?.trim();
  const match = /^v(\d+)\.(\d+)/.exec(version ?? "");
  return (
    match &&
    ((Number(match[1]) === 22 && Number(match[2]) >= 12) ||
      Number(match[1]) >= 24)
  );
});
if (!executable) {
  console.error(
    "Node.js 24 LTS is required. Install it, then follow README.md to install client dependencies.",
  );
  process.exit(1);
}
if (!existsSync(join(client, "node_modules", "vite"))) {
  console.error(
    "Client dependencies are missing. Run npm ci and npm run setup:assets in apps/client first.",
  );
  process.exit(1);
}

const script =
  target === "desktop"
    ? join(client, "scripts", "dev-desktop.mjs")
    : join(client, "node_modules", "vite", "bin", "vite.js");
console.log(`Starting Posterys ${target} with ${executable}`);
const child = spawn(executable, [script], {
  cwd: client,
  stdio: "inherit",
  windowsHide: true,
  env: {
    ...process.env,
    PATH:
      dirname(executable) +
      (process.platform === "win32" ? ";" : ":") +
      process.env.PATH,
  },
});
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 0;
});
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
