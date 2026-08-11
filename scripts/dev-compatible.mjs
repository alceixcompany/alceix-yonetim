import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundledNode = path.join(
  projectRoot,
  "node_modules",
  "node",
  "bin",
  process.platform === "win32" ? "node.exe" : "node",
);
const viteCli = path.join(projectRoot, "node_modules", "vite", "bin", "vite.js");

const [major, minor] = process.versions.node.split(".").map(Number);
const currentNodeIsSupported =
  (major === 20 && minor >= 19) || major === 22 && minor >= 12 || major > 22;
const forceBundledNode = process.env.ISLETMEM_FORCE_BUNDLED_NODE === "1";
const nodeExecutable = currentNodeIsSupported && !forceBundledNode
  ? process.execPath
  : bundledNode;

const selectedBundledNodeIsMissing =
  nodeExecutable === bundledNode && !existsSync(bundledNode);

if (selectedBundledNodeIsMissing || !existsSync(viteCli)) {
  console.error("\nGerekli paketler bulunamadi. Lutfen once 'npm install' komutunu calistirin.\n");
  process.exit(1);
}

if (nodeExecutable === bundledNode) {
  console.log(
    `Node ${process.versions.node} algilandi. Proje uyumlu Node 22.13.1 ile baslatiliyor...`,
  );
}

const child = spawn(nodeExecutable, [viteCli, ...process.argv.slice(2)], {
  cwd: projectRoot,
  env: {
    ...process.env,
    WRANGLER_LOG_PATH: ".wrangler/wrangler.log",
  },
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("error", (error) => {
  console.error("Gelistirme sunucusu baslatilamadi:", error.message);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
