import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import type { WidgetInstance, WidgetBridge, WidgetEventMap, createWidget } from '../../src/index';

const HOST = 'http://127.0.0.1:4173';
const WIDGET = 'http://127.0.0.1:4174';

type Envelope = {
  namespace: string;
  version: number;
  widgetId: string;
  sessionId: string;
};

type TestHost = Window & {
  testSdk: { createWidget: typeof createWidget };
  widget: WidgetInstance;
  messages: WidgetEventMap['message'][];
  envelope?: Envelope;
};

type TestFrame = Window & {
  testBridge: WidgetBridge;
};

test.beforeEach(async ({ page }) => {
  await page.goto(HOST);

  await page.waitForFunction(() => Boolean((window as unknown as TestHost).testSdk?.createWidget));

  await page.evaluate(async (url) => {
    const host = window as unknown as TestHost;

    host.messages = [];

    window.addEventListener('message', (event) => {
      if (event.data?.namespace === 'webforge:widget' && event.data?.type === 'READY') {
        const { namespace, version, widgetId, sessionId } = event.data;

        host.envelope = {
          namespace,
          version,
          widgetId,
          sessionId,
        };
      }
    });

    host.widget = host.testSdk.createWidget({
      id: 'security-widget',
      url,
      container: '#widget-container',
      timeout: 5000,
    });

    host.widget.on('message', (message) => {
      host.messages.push(message);
    });

    await host.widget.mount();
  }, WIDGET);
});

async function envelope(page: Page): Promise<Envelope> {
  return page.evaluate(() => {
    const value = (window as unknown as TestHost).envelope;

    if (!value) {
      throw new Error('Session envelope was not captured');
    }

    return value;
  });
}

function widgetFrame(page: Page) {
  const frame = page.frames().find((item) => item.url().startsWith(WIDGET));

  if (!frame) {
    throw new Error('Widget frame unavailable');
  }

  return frame;
}

async function verifyHealthy(page: Page) {
  await widgetFrame(page).evaluate(() => {
    (window as unknown as TestFrame).testBridge.emit('security.control', { accepted: true });
  });

  await expect
    .poll(() => page.evaluate(() => (window as unknown as TestHost).messages))
    .toEqual([
      {
        name: 'security.control',
        data: { accepted: true },
      },
    ]);

  expect(await page.evaluate(() => (window as unknown as TestHost).widget.state)).toBe('ready');
}

const invalidMessages: {
  name: string;
  patch: Record<string, unknown>;
}[] = [
  {
    name: 'wrong widget ID',
    patch: { widgetId: 'another-widget' },
  },
  {
    name: 'wrong session ID',
    patch: { sessionId: 'another-session' },
  },
  {
    name: 'wrong namespace',
    patch: { namespace: 'unknown:widget' },
  },
  {
    name: 'wrong protocol version',
    patch: { version: 999 },
  },
  {
    name: 'unknown message type',
    patch: { type: 'UNKNOWN' },
  },
  {
    name: 'malformed event payload',
    patch: { payload: { name: 123, data: null } },
  },
  {
    name: 'missing event data',
    patch: { payload: { name: 'forged' } },
  },
  {
    name: 'oversized payload',
    patch: {
      payload: {
        name: 'forged',
        data: 'x'.repeat(70_000),
      },
    },
  },
];

for (const scenario of invalidMessages) {
  test('rejects ' + scenario.name, async ({ page }) => {
    const session = await envelope(page);

    await widgetFrame(page).evaluate(
      ({ session, patch, origin }) => {
        window.parent.postMessage(
          {
            ...session,
            type: 'EVENT',
            payload: {
              name: 'forged',
              data: null,
            },
            ...patch,
          },
          origin,
        );
      },
      {
        session,
        patch: scenario.patch,
        origin: HOST,
      },
    );

    await verifyHealthy(page);
  });
}

test('rejects cyclic payloads', async ({ page }) => {
  const session = await envelope(page);

  await widgetFrame(page).evaluate(
    ({ session, origin }) => {
      const data: Record<string, unknown> = {};

      data.self = data;

      window.parent.postMessage(
        {
          ...session,
          type: 'EVENT',
          payload: {
            name: 'forged',
            data,
          },
        },
        origin,
      );
    },
    { session, origin: HOST },
  );

  await verifyHealthy(page);
});

test('rejects messages from an untrusted origin', async ({ page }) => {
  const session = await envelope(page);

  await page.evaluate((session) => {
    window.postMessage(
      {
        ...session,
        type: 'EVENT',
        payload: {
          name: 'forged',
          data: null,
        },
      },
      window.location.origin,
    );
  }, session);

  await verifyHealthy(page);
});

test('rejects messages from another iframe on the trusted origin', async ({ page }) => {
  const session = await envelope(page);

  await page.evaluate(async (url) => {
    const iframe = document.createElement('iframe');

    iframe.id = 'untrusted-frame';
    iframe.src = url + '/?silent=1';

    await new Promise<void>((resolve) => {
      iframe.addEventListener('load', () => resolve(), { once: true });
      document.body.appendChild(iframe);
    });
  }, WIDGET);

  const attacker = page.frames().find((item) => item.url().includes('silent=1'));

  expect(attacker).toBeDefined();

  await attacker!.evaluate(
    ({ session, origin }) => {
      window.parent.postMessage(
        {
          ...session,
          type: 'EVENT',
          payload: {
            name: 'forged',
            data: null,
          },
        },
        origin,
      );
    },
    { session, origin: HOST },
  );

  await verifyHealthy(page);
});

test('accepts valid messages from the trusted session', async ({ page }) => {
  await verifyHealthy(page);
});
