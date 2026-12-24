import { createWidget, VERSION } from '/sdk.js';

import { AMOUNT_FIELDS, normalizeConfig, parseAmount } from '/business-calculator/calculator.js';

const element = (id) => {
  const node = document.getElementById(id);

  if (!node) {
    throw new Error(`Missing DOM element: ${id}`);
  }

  return node;
};

const ui = {
  theme: element('theme'),
  locale: element('locale'),
  currency: element('currency'),
  revenue: element('revenue'),
  fixedCosts: element('fixed-costs'),
  variableCosts: element('variable-costs'),
  showBreakdown: element('show-breakdown'),
  validationError: element('validation-error'),
  mount: element('mount'),
  update: element('update'),
  destroy: element('destroy'),
  status: element('status'),
  height: element('height'),
  configuration: element('configuration'),
  result: element('result'),
  eventLog: element('event-log'),
  clearLog: element('clear-log'),
};

const MAX_LOG_ENTRIES = 100;

const STATE_LABELS = {
  idle: 'Idle',
  mounting: 'Mounting',
  ready: 'Ready',
  error: 'Error',
  destroyed: 'Destroyed',
};

let widget = null;
let lastSentConfig = null;

const logs = [];

function log(name, data) {
  const time = new Date().toLocaleTimeString();

  const detail = data === undefined ? '' : ` ${JSON.stringify(data)}`;

  logs.push(`[${time}] ${name}${detail}`);

  if (logs.length > MAX_LOG_ENTRIES) {
    logs.shift();
  }

  ui.eventLog.textContent = logs.join('\n');
  ui.eventLog.scrollTop = ui.eventLog.scrollHeight;
}

function errorDetails(error) {
  return {
    code: error?.code ?? 'UNKNOWN_ERROR',
    message: error?.message ?? String(error),
    source: error?.source,
    severity: error?.severity,
    remoteCode: error?.remoteCode,
  };
}

function showValidationError(error) {
  ui.validationError.textContent = error?.message ?? String(error);

  ui.validationError.hidden = false;
}

function clearValidationError() {
  ui.validationError.hidden = true;
  ui.validationError.textContent = '';
}

function readConfig() {
  return normalizeConfig({
    theme: ui.theme.value,
    locale: ui.locale.value,
    currency: ui.currency.value,
    revenue: parseAmount(ui.revenue.value),
    fixedCosts: parseAmount(ui.fixedCosts.value),
    variableCosts: parseAmount(ui.variableCosts.value),
    showBreakdown: ui.showBreakdown.checked,
  });
}

function renderState(state) {
  ui.status.dataset.state = state;

  ui.status.textContent = STATE_LABELS[state] ?? state;

  ui.mount.disabled = state === 'mounting' || state === 'ready';

  ui.update.disabled = state !== 'ready';

  ui.destroy.disabled = state === 'idle' || state === 'destroyed';
}

function renderConfiguration(config) {
  ui.configuration.textContent = JSON.stringify(config, null, 2);
}

function resetResult() {
  ui.result.textContent = 'No result received';
}

function renderResult(result) {
  ui.result.textContent = JSON.stringify(result, null, 2);
}

function createConfigPatch(previous, next) {
  const patch = {};

  for (const key of Object.keys(next)) {
    if (previous[key] !== next[key]) {
      patch[key] = next[key];
    }
  }

  return patch;
}

function subscribe(instance) {
  instance.on('stateChange', (state) => {
    if (widget !== instance) return;

    renderState(state.current);
    log('STATE', state);
  });

  instance.on('ready', () => {
    if (widget !== instance) return;

    log('READY');
  });

  instance.on('resize', (dimensions) => {
    if (widget !== instance) return;

    ui.height.textContent = `${dimensions.height}px`;

    log('RESIZE', dimensions);
  });

  instance.on('message', (message) => {
    if (widget !== instance) return;

    log('EVENT', message);

    if (message.name === 'calculator.changed' || message.name === 'calculator.reset') {
      renderResult(message.data);
    }
  });

  instance.on('error', (error) => {
    if (widget !== instance) return;

    log('ERROR', errorDetails(error));

    if (error.fatal) {
      ui.height.textContent = '--';
    }
  });

  instance.on('destroy', () => {
    if (widget !== instance) return;

    ui.height.textContent = '--';

    log('DESTROY');
  });
}

async function mountWidget() {
  clearValidationError();

  let config;

  try {
    config = readConfig();
  } catch (error) {
    showValidationError(error);
    log('INVALID_CONFIGURATION', errorDetails(error));
    return;
  }

  if (widget) {
    widget.destroy();
    widget = null;
  }

  lastSentConfig = null;

  ui.height.textContent = '--';

  resetResult();
  renderConfiguration({});

  let instance;

  try {
    instance = createWidget({
      id: 'business-calculator-demo',
      url: 'http://127.0.0.1:4301/business-calculator/',
      container: '#widget-container',
      config,
      autoResize: true,
      minHeight: 120,
      maxHeight: 2400,
      timeout: 10000,
      title: 'WebForge Business Calculator',
    });

    widget = instance;
    lastSentConfig = { ...config };

    subscribe(instance);
    renderConfiguration(config);
    renderState('mounting');

    await instance.mount();

    if (widget !== instance) {
      return;
    }

    renderState(instance.state);
  } catch (error) {
    if (instance && widget !== instance) {
      return;
    }

    log('MOUNT_FAILED', errorDetails(error));

    renderState(widget ? widget.state : 'error');
  }
}

function updateWidget() {
  if (!widget || widget.state !== 'ready' || !lastSentConfig) {
    return;
  }

  clearValidationError();

  try {
    const config = readConfig();

    const patch = createConfigPatch(lastSentConfig, config);

    if (Object.keys(patch).length === 0) {
      log('UPDATE_SKIPPED', {
        reason: 'Configuration unchanged',
      });

      return;
    }

    widget.update(patch);

    lastSentConfig = { ...config };

    renderConfiguration(lastSentConfig);

    log('UPDATE_SENT', patch);
  } catch (error) {
    showValidationError(error);
    log('UPDATE_FAILED', errorDetails(error));
  }
}

function destroyWidget() {
  if (!widget) {
    renderState('destroyed');
    return;
  }

  const instance = widget;

  instance.destroy();

  if (widget === instance) {
    widget = null;
  }

  lastSentConfig = null;

  renderState('destroyed');
  renderConfiguration({});

  ui.height.textContent = '--';

  resetResult();
  clearValidationError();
}

ui.mount.addEventListener('click', mountWidget);
ui.update.addEventListener('click', updateWidget);
ui.destroy.addEventListener('click', destroyWidget);

ui.clearLog.addEventListener('click', () => {
  logs.length = 0;
  ui.eventLog.textContent = '';
});

for (const field of AMOUNT_FIELDS) {
  ui[field].addEventListener('input', clearValidationError);
}

for (const field of ['theme', 'locale', 'currency', 'showBreakdown']) {
  ui[field].addEventListener('change', clearValidationError);
}

renderState('idle');
renderConfiguration({});
resetResult();

log('SDK_LOADED', { version: VERSION });
