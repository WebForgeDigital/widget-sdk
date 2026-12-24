import { createWidget, VERSION } from '/sdk.js';

const element = (id) => document.getElementById(id);

const mountButton = element('mount');
const updateButton = element('update');
const destroyButton = element('destroy');
const status = element('status');
const height = element('height');
const eventLog = element('event-log');
const configuration = element('configuration');

let widget = null;
const logs = [];

function readConfig() {
  return {
    theme: element('theme').value,
    locale: element('locale').value,
    message: element('message').value,
  };
}

function log(event, data) {
  const time = new Date().toLocaleTimeString();
  const detail = data === undefined ? '' : ` ${JSON.stringify(data)}`;

  logs.push(`[${time}] ${event}${detail}`);

  if (logs.length > 100) {
    logs.shift();
  }

  eventLog.textContent = logs.join('\n');
  eventLog.scrollTop = eventLog.scrollHeight;
}

function renderState(state) {
  status.dataset.state = state;
  status.textContent = state;

  mountButton.disabled = state === 'mounting' || state === 'ready';

  updateButton.disabled = state !== 'ready';

  destroyButton.disabled = state === 'idle' || state === 'destroyed';
}

function renderConfiguration(config) {
  configuration.textContent = JSON.stringify(config, null, 2);
}

function errorDetails(error) {
  return {
    code: error.code || 'UNKNOWN',
    message: error.message,
    severity: error.severity,
    source: error.source,
    remoteCode: error.remoteCode,
  };
}

async function mountWidget() {
  if (widget) {
    widget.destroy();
    widget = null;
  }

  const config = readConfig();
  renderConfiguration(config);
  height.textContent = '--';

  try {
    const instance = createWidget({
      id: 'vanilla-demo',
      url: 'http://127.0.0.1:4301/vanilla/',
      container: '#widget-container',
      config,
      autoResize: true,
      minHeight: 120,
      maxHeight: 1600,
      timeout: 10000,
      title: 'WebForge Vanilla Demo Widget',
    });

    widget = instance;

    instance.on('stateChange', ({ previous, current }) => {
      if (widget !== instance) return;

      renderState(current);
      log('STATE', { previous, current });
    });

    instance.on('ready', () => {
      if (widget !== instance) return;
      log('READY');
    });

    instance.on('resize', (dimensions) => {
      if (widget !== instance) return;

      height.textContent = `${dimensions.height}px`;
      log('RESIZE', dimensions);
    });

    instance.on('message', (message) => {
      if (widget !== instance) return;
      log('EVENT', message);
    });

    instance.on('error', (error) => {
      if (widget !== instance) return;
      log('ERROR', errorDetails(error));
    });

    instance.on('destroy', () => {
      if (widget !== instance) return;

      height.textContent = '--';
      log('DESTROY');
    });

    renderState('mounting');
    await instance.mount();
  } catch (error) {
    log('MOUNT_FAILED', errorDetails(error));
    renderState(widget ? widget.state : 'idle');
  }
}

function updateWidget() {
  if (!widget || widget.state !== 'ready') return;

  const config = readConfig();

  try {
    widget.update(config);
    renderConfiguration(config);
    log('UPDATE_SENT', config);
  } catch (error) {
    log('UPDATE_FAILED', errorDetails(error));
  }
}

function destroyWidget() {
  if (!widget) return;

  widget.destroy();
  widget = null;

  renderState('destroyed');
  height.textContent = '--';
}

mountButton.addEventListener('click', mountWidget);
updateButton.addEventListener('click', updateWidget);
destroyButton.addEventListener('click', destroyWidget);

element('clear-log').addEventListener('click', () => {
  logs.length = 0;
  eventLog.textContent = '';
});

renderState('idle');
renderConfiguration(readConfig());

log('SDK_LOADED', { version: VERSION });
