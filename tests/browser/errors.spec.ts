import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import type {
  WidgetInstance,
  WidgetOptions,
  WidgetBridge,
  WidgetError,
  WidgetErrorSeverity,
  createWidget,
} from '../../src/index';

const HOST = 'http://127.0.0.1:4173';
const WIDGET = 'http://127.0.0.1:4174';

type ErrorSnapshot = {
  code: string;
  message: string;
  source: string;
  severity: string;
  remoteCode: string | null;
  fatal: boolean;
};

type TestHost = Window & {
  testSdk: {
    createWidget: typeof createWidget;
  };
  widget: WidgetInstance;
  secondWidget: WidgetInstance;
  errors: ErrorSnapshot[];
  states: string[];
};

type TestFrame = Window & {
  testBridge: WidgetBridge;
};

const BASE: WidgetOptions = {
  id: 'error-widget',
  url: WIDGET,
  container: '#widget-container',
  timeout: 3000,
};

async function mount(page: Page, overrides: Partial<WidgetOptions> = {}) {
  return page.evaluate(
    async (options) => {
      const host = window as unknown as TestHost;

      host.errors = [];
      host.states = [];

      host.widget = host.testSdk.createWidget(options);

      host.widget.on('error', (error) => {
        host.errors.push({
          code: error.code,
          message: error.message,
          source: error.source,
          severity: error.severity,
          remoteCode: error.remoteCode ?? null,
          fatal: error.fatal,
        });
      });

      host.widget.on('stateChange', ({ current }) => {
        host.states.push(current);
      });

      try {
        await host.widget.mount();

        return null;
      } catch (cause) {
        const error = cause as WidgetError;

        return {
          code: error.code,
          message: error.message,
          source: error.source,
          severity: error.severity,
          remoteCode: error.remoteCode ?? null,
          fatal: error.fatal,
        };
      }
    },
    { ...BASE, ...overrides },
  );
}

async function state(page: Page) {
  return page.evaluate(() => (window as unknown as TestHost).widget.state);
}

async function errors(page: Page) {
  return page.evaluate(() => (window as unknown as TestHost).errors);
}

async function reportError(page: Page, severity: WidgetErrorSeverity) {
  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  await frame.evaluate((level) => {
    (window as unknown as TestFrame).testBridge.reportError(
      'SERVICE_ERROR',
      'Service unavailable',
      level,
    );
  }, severity);
}

test.beforeEach(async ({ page }) => {
  await page.goto(HOST);

  await page.waitForFunction(() => Boolean((window as unknown as TestHost).testSdk?.createWidget));
});

test('preserves remote recoverable error metadata', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'recoverable');

  await expect
    .poll(() => errors(page))
    .toEqual([
      {
        code: 'PROTOCOL_ERROR',
        message: 'Service unavailable',
        source: 'widget',
        severity: 'recoverable',
        remoteCode: 'SERVICE_ERROR',
        fatal: false,
      },
    ]);
});

test('keeps widget ready after recoverable error', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'recoverable');

  await expect.poll(async () => (await errors(page)).length).toBe(1);

  expect(await state(page)).toBe('ready');

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('accepts updates after recoverable error', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'recoverable');

  await expect.poll(async () => (await errors(page)).length).toBe(1);

  await page.evaluate(() => {
    (window as unknown as TestHost).widget.update({ locale: 'hy-AM' });
  });

  await expect(page.frameLocator('iframe').locator('#config')).toHaveText('{"locale":"hy-AM"}');
});

test('preserves fatal remote error metadata', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'fatal');

  await expect
    .poll(() => errors(page))
    .toEqual([
      {
        code: 'PROTOCOL_ERROR',
        message: 'Service unavailable',
        source: 'widget',
        severity: 'fatal',
        remoteCode: 'SERVICE_ERROR',
        fatal: true,
      },
    ]);
});

test('transitions to error after fatal notification', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  expect(await page.evaluate(() => (window as unknown as TestHost).states)).toEqual([
    'mounting',
    'ready',
    'error',
  ]);
});

test('removes iframe after fatal error', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'fatal');

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('rejects updates after fatal error', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  const code = await page.evaluate(() => {
    try {
      (window as unknown as TestHost).widget.update({ locale: 'hy' });

      return null;
    } catch (cause) {
      return (cause as WidgetError).code;
    }
  });

  expect(code).toBe('INVALID_STATE');
});

test('preserves initialization error metadata', async ({ page }) => {
  const error = await mount(page, {
    url: WIDGET + '/?fail=1',
  });

  expect(error).toEqual({
    code: 'PROTOCOL_ERROR',
    message: 'Widget initialization failed.',
    source: 'widget',
    severity: 'fatal',
    remoteCode: 'INIT_FAILED',
    fatal: true,
  });

  expect(await errors(page)).toEqual([error]);
  expect(await state(page)).toBe('error');
});

test('classifies handshake timeout as fatal', async ({ page }) => {
  const error = await mount(page, {
    url: WIDGET + '/?silent=1',
    timeout: 500,
  });

  expect(error).toMatchObject({
    code: 'HANDSHAKE_TIMEOUT',
    source: 'lifecycle',
    severity: 'fatal',
    fatal: true,
    remoteCode: null,
  });

  expect(await errors(page)).toEqual([error]);
  expect(await state(page)).toBe('error');

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('allows destruction after fatal failure', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  await page.evaluate(() => {
    const host = window as unknown as TestHost;

    host.widget.destroy();
    host.widget.destroy();
  });

  expect(await state(page)).toBe('destroyed');

  expect(await page.evaluate(() => (window as unknown as TestHost).states)).toEqual([
    'mounting',
    'ready',
    'error',
    'destroyed',
  ]);
});

test('recovers with the same ID after fatal error', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  const states = await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.secondWidget = host.testSdk.createWidget(options);

    await host.secondWidget.mount();

    return [host.widget.state, host.secondWidget.state];
  }, BASE);

  expect(states).toEqual(['error', 'ready']);

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('recovers after initialization failure', async ({ page }) => {
  const error = await mount(page, {
    url: WIDGET + '/?fail=1',
  });

  expect(error?.remoteCode).toBe('INIT_FAILED');

  expect(await state(page)).toBe('error');

  expect(await mount(page)).toBeNull();

  expect(await state(page)).toBe('ready');

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('recovers after handshake timeout', async ({ page }) => {
  const error = await mount(page, {
    url: WIDGET + '/?silent=1',
    timeout: 500,
  });

  expect(error?.code).toBe('HANDSHAKE_TIMEOUT');

  expect(await state(page)).toBe('error');

  expect(await mount(page)).toBeNull();

  expect(await state(page)).toBe('ready');

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('rejects remounting a failed instance', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  const result = await page.evaluate(async () => {
    const host = window as unknown as TestHost;

    try {
      await host.widget.mount();

      return null;
    } catch (cause) {
      return (cause as WidgetError).code;
    }
  });

  expect(result).toBe('INVALID_STATE');

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('isolates fatal errors between widget instances', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.secondWidget = host.testSdk.createWidget({
      ...options,
      id: 'healthy-widget',
      container: '#second-container',
    });

    await host.secondWidget.mount();
  }, BASE);

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  const secondState = await page.evaluate(() => {
    const host = window as unknown as TestHost;

    host.secondWidget.update({
      locale: 'hy-AM',
    });

    return host.secondWidget.state;
  });

  expect(secondState).toBe('ready');

  await expect(page.locator('#widget-container iframe')).toHaveCount(0);

  await expect(page.frameLocator('#second-container iframe').locator('#config')).toHaveText(
    '{"locale":"hy-AM"}',
  );
});

test('destroying a failed instance preserves its replacement', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  const states = await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.secondWidget = host.testSdk.createWidget(options);

    await host.secondWidget.mount();

    host.widget.destroy();

    host.secondWidget.update({
      theme: 'dark',
    });

    return [host.widget.state, host.secondWidget.state];
  }, BASE);

  expect(states).toEqual(['destroyed', 'ready']);

  await expect(page.frameLocator('iframe').locator('#config')).toHaveText('{"theme":"dark"}');

  const duplicateCode = await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    const duplicate = host.testSdk.createWidget({
      ...options,
      container: '#second-container',
    });

    try {
      await duplicate.mount();

      return null;
    } catch (cause) {
      return (cause as WidgetError).code;
    }
  }, BASE);

  expect(duplicateCode).toBe('DUPLICATE_INSTANCE');

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('supports repeated failure and recovery cycles', async ({ page }) => {
  for (let cycle = 0; cycle < 3; cycle++) {
    expect(await mount(page)).toBeNull();

    await reportError(page, 'fatal');

    await expect.poll(() => state(page)).toBe('error');

    await expect(page.locator('iframe')).toHaveCount(0);

    expect(await errors(page)).toHaveLength(1);

    await page.evaluate(() => {
      (window as unknown as TestHost).widget.destroy();
    });
  }

  expect(await mount(page)).toBeNull();

  expect(await state(page)).toBe('ready');

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('does not retain configuration from a failed instance', async ({ page }) => {
  expect(
    await mount(page, {
      config: {
        theme: 'dark',
        locale: 'hy-AM',
        previousSession: true,
      },
    }),
  ).toBeNull();

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  expect(
    await mount(page, {
      config: {
        locale: 'en',
      },
    }),
  ).toBeNull();

  await expect(page.frameLocator('iframe').locator('#config')).toHaveText('{"locale":"en"}');
});

test('isolates exceptions in error listeners', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await page.evaluate(() => {
    const host = window as unknown as TestHost;

    host.widget.on('error', () => {
      throw new Error('User listener failure');
    });

    host.widget.on('error', () => {
      host.states.push('listener-completed');
    });
  });

  await reportError(page, 'recoverable');

  await expect
    .poll(() => page.evaluate(() => (window as unknown as TestHost).states))
    .toContain('listener-completed');

  expect(await state(page)).toBe('ready');
  expect(await errors(page)).toHaveLength(1);
});

test('supports destruction inside recoverable error listener', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await page.evaluate(() => {
    const host = window as unknown as TestHost;

    host.widget.on('error', () => {
      host.widget.destroy();
    });
  });

  await reportError(page, 'recoverable');

  await expect.poll(() => state(page)).toBe('destroyed');

  await expect(page.locator('iframe')).toHaveCount(0);

  expect(await errors(page)).toHaveLength(1);
});

test('supports destruction inside fatal error listener', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await page.evaluate(() => {
    const host = window as unknown as TestHost;

    host.widget.on('error', () => {
      host.widget.destroy();
    });
  });

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('destroyed');

  await expect(page.locator('iframe')).toHaveCount(0);

  expect(await page.evaluate(() => (window as unknown as TestHost).states)).toEqual([
    'mounting',
    'ready',
    'error',
    'destroyed',
  ]);
});

test('supports consecutive recoverable errors', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  for (let index = 0; index < 5; index++) {
    await reportError(page, 'recoverable');
  }

  await expect.poll(async () => (await errors(page)).length).toBe(5);

  expect(await state(page)).toBe('ready');

  expect((await errors(page)).every((error) => !error.fatal)).toBe(true);

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('supports escalation from recoverable to fatal error', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await reportError(page, 'recoverable');

  await expect.poll(async () => (await errors(page)).length).toBe(1);

  expect(await state(page)).toBe('ready');

  await reportError(page, 'fatal');

  await expect.poll(() => state(page)).toBe('error');

  expect((await errors(page)).map((error) => error.severity)).toEqual(['recoverable', 'fatal']);

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('detects unexpected iframe navigation', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await page.locator('iframe').evaluate((element, url) => {
    (element as HTMLIFrameElement).src = url;
  }, WIDGET + '/?navigation=1');

  await expect.poll(() => state(page)).toBe('error');

  expect(await errors(page)).toEqual([
    {
      code: 'SECURITY_VIOLATION',
      message: 'Unexpected widget navigation.',
      source: 'security',
      severity: 'fatal',
      remoteCode: null,
      fatal: true,
    },
  ]);

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('recovers after unexpected iframe navigation', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  await page.locator('iframe').evaluate((element, url) => {
    (element as HTMLIFrameElement).src = url;
  }, WIDGET + '/?navigation=2');

  await expect.poll(() => state(page)).toBe('error');

  expect(await mount(page)).toBeNull();

  expect(await state(page)).toBe('ready');

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('ignores queued messages after terminal failure', async ({ page }) => {
  expect(await mount(page)).toBeNull();

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  await frame.evaluate((origin) => {
    const bridge = (window as unknown as TestFrame).testBridge;

    const original = window.parent.postMessage;

    // Queue an identical second fatal notification
    // before the host processes the first one.
    const duplicate = (event: MessageEvent) => {
      if (event.data?.type !== 'UPDATE') {
        return;
      }

      const envelope = {
        namespace: event.data.namespace,
        version: event.data.version,
        widgetId: event.data.widgetId,
        sessionId: event.data.sessionId,
        type: 'ERROR',
        payload: {
          code: 'DUPLICATE_FATAL',
          message: 'Terminal failure',
          severity: 'fatal',
        },
      };

      original.call(window.parent, envelope, origin);
      original.call(window.parent, envelope, origin);

      window.removeEventListener('message', duplicate);
    };

    if (bridge.isReady) {
      window.addEventListener('message', duplicate);
    }
  }, HOST);

  await page.evaluate(() => {
    (window as unknown as TestHost).widget.update({
      locale: 'hy',
    });
  });

  await expect.poll(() => state(page)).toBe('error');

  await expect(page.locator('iframe')).toHaveCount(0);

  const previousErrors = await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.secondWidget = host.testSdk.createWidget(options);

    await host.secondWidget.mount();

    return {
      errors: host.errors,
      previous: host.widget.state,
      replacement: host.secondWidget.state,
    };
  }, BASE);

  expect(previousErrors.previous).toBe('error');
  expect(previousErrors.replacement).toBe('ready');
  expect(previousErrors.errors).toHaveLength(1);
  expect(previousErrors.errors[0]?.remoteCode).toBe('DUPLICATE_FATAL');

  await expect(page.locator('iframe')).toHaveCount(1);
});
