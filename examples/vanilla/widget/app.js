import { createWidgetBridge } from '/sdk.js';

const element = (id) => document.getElementById(id);

const translations = {
  en: {
    eyebrow: 'Embedded application',
    ready: 'Ready',
    counter: 'Interactive counter',
    increment: 'Increment',
    reset: 'Reset',
    show: 'Show details',
    hide: 'Hide details',
    details: 'Widget configuration',
    description: 'This section demonstrates automatic iframe resizing.',
  },
  hy: {
    eyebrow: 'Ներկառուցված հավելված',
    ready: 'Պատրաստ է',
    counter: 'Ինտերակտիվ հաշվիչ',
    increment: 'Ավելացնել',
    reset: 'Զրոյացնել',
    show: 'Ցույց տալ մանրամասները',
    hide: 'Թաքցնել մանրամասները',
    details: 'Վիջեթի կարգավորումներ',
    description: 'Այս բաժինը ցուցադրում է iframe-ի չափի ավտոմատ փոփոխությունը։',
  },
  ru: {
    eyebrow: 'Встроенное приложение',
    ready: 'Готово',
    counter: 'Интерактивный счётчик',
    increment: 'Увеличить',
    reset: 'Сбросить',
    show: 'Показать детали',
    hide: 'Скрыть детали',
    details: 'Конфигурация виджета',
    description: 'Этот раздел демонстрирует автоматическое изменение высоты iframe.',
  },
  ar: {
    eyebrow: 'تطبيق مضمّن',
    ready: 'جاهز',
    counter: 'عداد تفاعلي',
    increment: 'زيادة',
    reset: 'إعادة تعيين',
    show: 'عرض التفاصيل',
    hide: 'إخفاء التفاصيل',
    details: 'إعدادات الأداة',
    description: 'يوضح هذا القسم تغيير حجم الإطار تلقائيًا.',
  },
};

let count = 0;
let currentConfig = {};
let currentLocale = 'en';
let detailsVisible = false;

function dictionary() {
  const language = currentLocale.split('-')[0];
  return translations[language] || translations.en;
}

function renderCounter() {
  element('counter').textContent = new Intl.NumberFormat(currentLocale).format(count);
}

function renderDetails() {
  const text = dictionary();

  element('details').hidden = !detailsVisible;

  element('toggle-details').textContent = detailsVisible ? text.hide : text.show;

  element('toggle-details').setAttribute('aria-expanded', String(detailsVisible));
}

function renderLanguage() {
  const text = dictionary();

  element('eyebrow').textContent = text.eyebrow;
  element('counter-label').textContent = text.counter;
  element('increment').textContent = text.increment;
  element('reset').textContent = text.reset;
  element('details-title').textContent = text.details;
  element('details-description').textContent = text.description;

  if (element('status').dataset.state === 'ready') {
    element('status').textContent = text.ready;
  }

  renderCounter();
  renderDetails();
}

function renderConfig(config) {
  currentConfig = config;

  element('message').textContent =
    typeof config.message === 'string' ? config.message : 'Hello, WebForge!';

  element('config').textContent = JSON.stringify(currentConfig, null, 2);
}

function setControlsEnabled(enabled) {
  for (const id of ['increment', 'reset', 'toggle-details']) {
    element(id).disabled = !enabled;
  }
}

const bridge = createWidgetBridge({
  parentOrigin: 'http://127.0.0.1:4300',

  syncEnvironment: true,

  resizeElement: element('widget-root'),

  onEnvironmentChange(environment) {
    currentLocale = environment.locale;
    renderLanguage();
  },

  onInit(config) {
    renderConfig(config);

    element('status').dataset.state = 'ready';
    element('status').textContent = dictionary().ready;

    setControlsEnabled(true);
  },

  onUpdate(config) {
    renderConfig(config);
  },

  onDestroy() {
    setControlsEnabled(false);

    element('status').dataset.state = 'destroyed';
    element('status').textContent = 'Destroyed';
  },
});

element('increment').addEventListener('click', () => {
  if (bridge.state !== 'ready') return;

  count += 1;
  renderCounter();

  bridge.emit('counter.changed', {
    value: count,
    action: 'increment',
  });
});

element('reset').addEventListener('click', () => {
  if (bridge.state !== 'ready') return;

  count = 0;
  renderCounter();

  bridge.emit('counter.changed', {
    value: count,
    action: 'reset',
  });
});

element('toggle-details').addEventListener('click', () => {
  if (bridge.state !== 'ready') return;

  detailsVisible = !detailsVisible;
  renderDetails();

  bridge.emit('details.toggled', {
    visible: detailsVisible,
  });
});

renderLanguage();
bridge.start();
