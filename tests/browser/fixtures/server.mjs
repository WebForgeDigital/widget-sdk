import { createServer } from 'node:http';
import { build } from 'esbuild';

async function bundle(entryPoint) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    write: false,
  });

  return result.outputFiles[0].text;
}

const loaderBundle = await bundle('src/core/loader.ts');

const sdkBundle = await bundle('src/index.ts');

const HOST_ORIGIN = 'http://127.0.0.1:4173';

const WIDGET_ORIGIN = 'http://127.0.0.1:4174';

const hostHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>WebForge SDK Test Host</title>
</head>
<body>
  <div id="widget-container"></div>
  <div id="second-container"></div>

  <script type="module">
    import {
      createWidgetFrame,
      resolveContainer
    } from '/loader.js';

    import {
      createWidget
    } from '/sdk.js';

    window.testSdk = {
      createWidgetFrame,
      resolveContainer,
      createWidget
    };
  </script>
</body>
</html>`;

const widgetHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>WebForge Test Widget</title>
</head>
<body>
  <h1>WebForge Test Widget</h1>

  <pre id="config"></pre>

  <div id="resize-root" style="display:none">
    <div id="dynamic-content"
         style="height:240px"></div>
  </div>

  <script type="module">
    import {
      createWidgetBridge
    } from '/sdk.js';

    const params = new URLSearchParams(
      location.search
    );

    const automaticResize = params.has('auto-resize');

    const resizeRoot =
      document.getElementById('resize-root');

    if (automaticResize) {
      document.body.style.margin = '0';
      document.querySelector('h1').style.display = 'none';
      document.querySelector('#config').style.display = 'none';

      resizeRoot.style.display = 'flow-root';
    }

    function render(config) {
      document.querySelector('#config')
        .textContent = JSON.stringify(config);
    }

    const bridge = createWidgetBridge({
      parentOrigin: '${HOST_ORIGIN}',

      syncEnvironment: params.has('environment'),

      onEnvironmentChange(environment) {
        window.testEnvironment = environment;
        window.testEnvironmentConfig = bridge.config;
      },

      ...(automaticResize
        ? {
            resizeElement: params.has('invalid-root')
              ? document.body
              : resizeRoot
          }
        : {}),

      onInit(config) {
        if (params.has('fail')) {
          throw new Error('Test initialization failure');
        }

        render(config);
      },

      onUpdate(config) {
        render(config);
      }
    });

    window.testBridge = bridge;

    if (!params.has('silent')) {
      bridge.start();
    }
  </script>
</body>
</html>`;

function send(res, content, type) {
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
  });

  res.end(content);
}

const hostServer = createServer((req, res) => {
  const url = new URL(req.url ?? '/', HOST_ORIGIN);

  if (url.pathname === '/loader.js') {
    return send(res, loaderBundle, 'application/javascript');
  }

  if (url.pathname === '/sdk.js') {
    return send(res, sdkBundle, 'application/javascript');
  }

  send(res, hostHtml, 'text/html; charset=utf-8');
});

const widgetServer = createServer((req, res) => {
  const url = new URL(req.url ?? '/', WIDGET_ORIGIN);

  if (url.pathname === '/sdk.js') {
    return send(res, sdkBundle, 'application/javascript');
  }

  send(res, widgetHtml, 'text/html; charset=utf-8');
});

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);

    server.listen(port, '127.0.0.1', resolve);
  });
}

await Promise.all([listen(widgetServer, 4174), listen(hostServer, 4173)]);

console.log('Host:', HOST_ORIGIN);
console.log('Widget:', WIDGET_ORIGIN);

function shutdown() {
  hostServer.close();
  widgetServer.close();
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
