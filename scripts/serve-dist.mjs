// Minimal static server for the built site, used by the end-to-end tests.
// It mirrors the production routing that matters: directory URLs serve index.html,
// a path without its trailing slash redirects to the slash form, and unknown paths
// return dist/404.html with a real 404 status.
//
// Usage: node scripts/serve-dist.mjs [port [directory [port directory ...]]]
// With no arguments it serves dist/ on port 4399. Extra port and directory pairs
// serve other builds side by side (the measurement tests use a second build).
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
/** @type {Array<{ port: number, directory: string }>} */
const sites = [];
for (let index = 0; index < Math.max(args.length, 1); index += 2) {
  sites.push({ port: Number(args[index] ?? 4399), directory: args[index + 1] ?? 'dist' });
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function isFile(path) {
  return existsSync(path) && statSync(path).isFile();
}

function send(response, status, path) {
  response.writeHead(status, { 'Content-Type': types[extname(path)] ?? 'application/octet-stream' });
  createReadStream(path).pipe(response);
}

function serve({ port, directory }) {
  const root = resolve(projectRoot, directory);
  createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    let pathname;
    try {
      pathname = normalize(decodeURIComponent(url.pathname));
    } catch {
      pathname = '/__invalid__';
    }
    const target = join(root, pathname);
    if (!target.startsWith(root)) {
      response.writeHead(400).end();
      return;
    }
    if (pathname.endsWith('/') && isFile(join(target, 'index.html'))) {
      send(response, 200, join(target, 'index.html'));
    } else if (isFile(target) && !pathname.startsWith('/_headers')) {
      send(response, 200, target);
    } else if (isFile(join(target, 'index.html'))) {
      response.writeHead(308, { Location: `${url.pathname}/${url.search}` }).end();
    } else {
      send(response, 404, join(root, '404.html'));
    }
  }).listen(port, () => {
    console.log(`Serving ${directory}/ at http://localhost:${port}/`);
  });
}

sites.forEach(serve);
