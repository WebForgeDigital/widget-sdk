import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import type { WidgetInstance, WidgetBridge, createWidget } from '../../src/index';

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

    window.addEventListener('message', (event) => {
      if (
        event.origin === url &&
        event.data?.namespace === 'webforge:widget' &&
        event.data?.type === 'READY'
      ) {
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
      id: 'bridge-security-widget',
      url,
      container: '#widget-container',
      timeout: 5000,
      config: {
        theme: 'light',
        locale: 'en',
      },
    });

    await host.widget.mount();
  }, WIDGET);
});

function widgetFrame(page: Page) {
  const frame = page.frames().find((item) => item.url().startsWith(WIDGET));

  if (!frame) {
    throw new Error('Widget frame unavailable');
  }

  return frame;
}

async function sendInvalid(page: Page, patch: Record<string, unknown>) {
  await page.evaluate(
    ({ patch, origin }) => {
      const host = window as unknown as TestHost;

      const target = document.querySelector<HTMLIFrameElement>(
        '#widget-container iframe',
      )?.contentWindow;

      if (!target || !host.envelope) {
        throw new Error('Session unavailable');
      }

      target.postMessage(
        {
          ...host.envelope,
          type: 'UPDATE',
          payload: {
            theme: 'dark',
            injected: true,
          },
          ...patch,
        },
        origin,
      );
    },
    { patch, origin: WIDGET },
  );
}

async function verifyHealthy(page: Page) {
  await page.evaluate(() => {
    (window as unknown as TestHost).widget.update({
      locale: 'hy-AM',
    });
  });

  await expect
    .poll(async () =>
      widgetFrame(page).evaluate(() => {
        const bridge = (window as unknown as TestFrame).testBridge;

        return {
          state: bridge.state,
          config: bridge.config,
        };
      }),
    )
    .toEqual({
      state: 'ready',
      config: {
        theme: 'light',
        locale: 'hy-AM',
      },
    });

  expect(await page.evaluate(() => (window as unknown as TestHost).widget.state)).toBe('ready');
}

const scenarios: {
  name: string;
  patch: Record<string, unknown>;
}[] = [
  {
    name: 'wrong widget ID',
    patch: { widgetId: 'wrong-widget' },
  },
  {
    name: 'wrong session ID',
    patch: { sessionId: 'wrong-session' },
  },
  {
    name: 'wrong namespace',
    patch: { namespace: 'invalid:namespace' },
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
    name: 'null update payload',
    patch: { payload: null },
  },
  {
    name: 'array update payload',
    patch: { payload: ['invalid'] },
  },
  {
    name: 'oversized update payload',
    patch: {
      payload: {
        injected: 'x'.repeat(70_000),
      },
    },
  },
  {
    name: 'invalid theme',
    patch: {
      payload: {
        theme: 'invalid-theme',
        injected: true,
      },
    },
  },
  {
    name: 'invalid locale',
    patch: {
      payload: {
        locale: 'invalid_locale',
        injected: true,
      },
    },
  },
  {
    name: 'duplicate INIT',
    patch: {
      type: 'INIT',
      payload: {
        theme: 'dark',
        injected: true,
      },
    },
  },
  {
    name: 'DESTROY with incorrect session',
    patch: {
      type: 'DESTROY',
      sessionId: 'wrong-session',
      payload: null,
    },
  },
  {
    name: 'DESTROY with malformed payload',
    patch: {
      type: 'DESTROY',
      payload: { invalid: true },
    },
  },
];

for (const scenario of scenarios) {
  test('bridge rejects ' + scenario.name, async ({ page }) => {
    await sendInvalid(page, scenario.patch);

    await verifyHealthy(page);
  });
}

test('bridge rejects messages from an unrelated window', async ({ page }) => {
  const session = await page.evaluate(() => (window as unknown as TestHost).envelope!);

  await widgetFrame(page).evaluate((session) => {
    window.postMessage(
      {
        ...session,
        type: 'UPDATE',
        payload: {
          theme: 'dark',
          injected: true,
        },
      },
      window.location.origin,
    );
  }, session);

  await verifyHealthy(page);
});

test('bridge accepts valid updates after invalid messages', async ({ page }) => {
  await sendInvalid(page, {
    sessionId: 'wrong-session',
  });

  await sendInvalid(page, {
    version: 999,
  });

  await sendInvalid(page, {
    payload: null,
  });

  await verifyHealthy(page);
});
