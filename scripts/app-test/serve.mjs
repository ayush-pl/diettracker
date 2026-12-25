#!/usr/bin/env node
/**
 * Build the app for web and serve it with the headers expo-sqlite needs. Used by the app-tester agent.
 *   node scripts/app-test/serve.mjs [--port 8090] [--dir <build dir>] [--no-build]
 */
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const root = path.resolve(import.meta.dirname, '../..');
const dir = path.resolve(arg('dir', path.join(root, 'dist/web-test')));
const port = Number(arg('port', 8090));

if (!process.argv.includes('--no-build')) {
  const r = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', dir], { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf',
};

createServer((req, res) => {
  const wanted = path.join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const inside = wanted === dir || wanted.startsWith(dir + path.sep);
  // Unknown paths are app routes: serve the single-page shell
  const file = inside && existsSync(wanted) && statSync(wanted).isFile() ? wanted : path.join(dir, 'index.html');
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream',
    'Cross-Origin-Embedder-Policy': 'credentialless',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cache-Control': 'no-store',
  });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`App ready on http://localhost:${port}`));
