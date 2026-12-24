import { createWidget, VERSION } from '/sdk.js';

const definitions = [
  {
    id: 'counter-a',
    title: 'Counter A',
    path: '/vanilla/',
    config: { message: 'Independent counter A' },
  },
  {
    id: 'counter-b',
    title: 'Counter B',
    path: '/vanilla/',
    config: { message: 'Independent counter B' },
  },
  {
    id: 'calculator',
    title: 'Business Calculator',
    path: '/business-calculator/',
    config: {
      currency: 'AMD',
      revenue: 1500000,
      fixedCosts: 350000,
      variableCosts: 600000,
      showBreakdown: true,
    },
  },
];

const element = (id) => {
  const node = document.getElementById(id);

  if (!node) throw new Error(`Missing element: ${id}`);

  return node;
};

const dashboard = element('dashboard');
const eventLog = element('event-log');
const instances = new Map();
const panels = new Map();
const logs = [];

function log(id, event, data) {
  const timestamp = new Date().toISOString().slice(11, 23);

  logs.push(
    `[${timestamp}] [${id}] ${event}` + (data === undefined ? '' : ` ${JSON.stringify(data)}`),
  );

  if (logs.length > 100) logs.shift();

  eventLog.textContent = logs.join('\n');
  eventLog.scrollTop = eventLog.scrollHeight;
}

function environment() {
  return {
    theme: element('theme').value,
    locale: element('locale').value,
  };
}

function renderActiveCount() {
  element('active-count').textContent = String(
    [...instances.values()].filter((instance) => instance.state === 'ready').length,
  );
}

function renderState(id, state) {
  const panel = panels.get(id);

  panel.status.dataset.state = state;
  panel.status.textContent = state;

  panel.mount.disabled = state === 'mounting' || state === 'ready';

  panel.update.disabled = state !== 'ready';

  panel.destroy.disabled = state === 'idle' || state === 'destroyed';

  if (state !== 'ready') {
    panel.height.textContent = '--';
  }

  renderActiveCount();
}

function subscribe(id, instance) {
  const current = () => instances.get(id) === instance;

  instance.on('stateChange', ({ current: state }) => {
    if (!current()) return;

    renderState(id, state);
    log(id, 'STATE', state);
  });

  instance.on('ready', () => {
    if (!current()) return;

    renderState(id, 'ready');
    log(id, 'READY');
  });

  instance.on('resize', ({ height }) => {
    if (!current()) return;

    panels.get(id).height.textContent = `${height}px`;
    log(id, 'RESIZE', { height });
  });

  instance.on('message', ({ name, data }) => {
    if (!current()) return;

    panels.get(id).result.textContent = JSON.stringify({ name, data }, null, 2);

    log(id, 'EVENT', { name, data });
  });

  instance.on('error', (error) => {
    if (!current()) return;

    log(id, 'ERROR', {
      code: error.code,
      message: error.message,
      severity: error.severity,
    });
  });

  instance.on('destroy', () => {
    if (!current()) return;

    log(id, 'DESTROY');
  });
}

async function mountWidget(definition) {
  const { id, path, title, config } = definition;

  const previous = instances.get(id);

  if (previous?.state === 'ready' || previous?.state === 'mounting') {
    return;
  }

  previous?.destroy();
  instances.delete(id);

  const panel = panels.get(id);

  panel.result.textContent = 'No events received';

  let instance;

  try {
    instance = createWidget({
      id: `dashboard-${id}`,
      url: `http://127.0.0.1:4301${path}`,
      container: panel.container,
      title,
      config: {
        ...config,
        ...environment(),
      },
      autoResize: true,
      minHeight: 120,
      maxHeight: 2400,
      timeout: 10000,
    });

    instances.set(id, instance);
    subscribe(id, instance);

    renderState(id, 'mounting');

    await instance.mount();

    if (instances.get(id) !== instance) return;

    renderState(id, instance.state);
  } catch (error) {
    if (instance && instances.get(id) !== instance) return;

    log(id, 'MOUNT_FAILED', {
      message: error.message,
    });

    renderState(id, instance?.state ?? 'error');
  }
}

function updateWidget(id) {
  const instance = instances.get(id);

  if (instance?.state !== 'ready') return;

  try {
    const config = environment();

    instance.update(config);

    log(id, 'UPDATE_SENT', config);
  } catch (error) {
    log(id, 'UPDATE_FAILED', {
      message: error.message,
    });
  }
}

function destroyWidget(id) {
  const instance = instances.get(id);

  instance?.destroy();

  instances.delete(id);

  panels.get(id).result.textContent = 'No events received';

  renderState(id, 'destroyed');
}

function createPanel(definition) {
  const { id, title } = definition;

  const section = document.createElement('section');

  section.className = 'card stack';
  section.id = `panel-${id}`;

  section.innerHTML = `
    <h2></h2>

    <span class="status" data-state="idle">idle</span>

    <div class="row">
      <button class="button" data-action="mount">
        Mount
      </button>

      <button class="button button-secondary"
        data-action="update">
        Update
      </button>

      <button class="button button-danger"
        data-action="destroy">
        Destroy
      </button>
    </div>

    <div class="widget-container"></div>

    <p class="small muted">
      Frame height: <span data-height>--</span>
    </p>

    <pre class="code" data-result>No events received</pre>
  `;

  section.querySelector('h2').textContent = title;

  dashboard.append(section);

  const panel = {
    status: section.querySelector('.status'),
    mount: section.querySelector('[data-action="mount"]'),
    update: section.querySelector('[data-action="update"]'),
    destroy: section.querySelector('[data-action="destroy"]'),
    container: section.querySelector('.widget-container'),
    height: section.querySelector('[data-height]'),
    result: section.querySelector('[data-result]'),
  };

  panels.set(id, panel);

  panel.mount.addEventListener('click', () => {
    void mountWidget(definition);
  });

  panel.update.addEventListener('click', () => {
    updateWidget(id);
  });

  panel.destroy.addEventListener('click', () => {
    destroyWidget(id);
  });

  renderState(id, 'idle');
}

for (const definition of definitions) {
  createPanel(definition);
}

element('mount-all').addEventListener('click', () => {
  void Promise.all(definitions.map(mountWidget));
});

element('update-all').addEventListener('click', () => {
  for (const { id } of definitions) {
    updateWidget(id);
  }
});

element('destroy-all').addEventListener('click', () => {
  for (const { id } of definitions) {
    destroyWidget(id);
  }
});

element('clear-log').addEventListener('click', () => {
  logs.length = 0;
  eventLog.textContent = '';
});

log('dashboard', 'SDK_LOADED', { version: VERSION });
