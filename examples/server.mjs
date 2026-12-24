import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const sdkRoot = resolve(root, '..');

const hostname = '127.0.0.1';
const hostPort = 4300;
const widgetPort = 4301;

const examples = new Set(['vanilla', 'business-calculator', 'multi-widget']);

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

function resolveFile(pathname, side) {
  if (pathname === '/sdk.js') {
    return resolve(sdkRoot, 'dist/index.js');
  }

  if (pathname === '/shared/styles.css') {
    return resolve(root, 'shared/styles.css');
  }

  if (pathname === '/business-calculator/calculator.js') {
    return resolve(root, 'business-calculator/widget/calculator.js');
  }

  const parts = pathname.split('/').filter(Boolean);

  if (!examples.has(parts[0]) || parts.length > 2) {
    return null;
  }

  const filename = parts[1] || 'index.html';

  if (!['index.html', 'app.js', 'styles.css'].includes(filename)) {
    return null;
  }

  return resolve(root, parts[0], side, filename);
}

function createAppServer(side) {
  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end('Method not allowed');
      return;
    }

    try {
      const url = new URL(req.url || '/', 'http://localhost');

      if (url.pathname === '/') {
        res.writeHead(302, { Location: '/vanilla/' });
        res.end();
        return;
      }

      const file = resolveFile(url.pathname, side);

      if (!file) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const content = await readFile(file);

      res.writeHead(200, {
        'Content-Type': contentTypes[extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          side === 'host'
            ? "frame-src http://127.0.0.1:4301; frame-ancestors 'none'"
            : 'frame-ancestors http://127.0.0.1:4300',
      });

      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500);
      res.end('Unable to serve file');
    }
  });
}

const host = createAppServer('host');
const widget = createAppServer('widget');

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, hostname, resolve);
  });
}

try {
  await Promise.all([listen(host, hostPort), listen(widget, widgetPort)]);

  console.log('WebForge Widget SDK Examples');
  console.log(`Host: http://${hostname}:${hostPort}`);
  console.log(`Widget: http://${hostname}:${widgetPort}`);
} catch (error) {
  console.error(error);
  host.close();
  widget.close();
  process.exit(1);
}

function shutdown() {
  host.close();
  widget.close();
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
