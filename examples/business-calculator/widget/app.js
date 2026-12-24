import { createWidgetBridge } from '/sdk.js';

import {
  AMOUNT_FIELDS,
  normalizeConfig,
  parseAmount,
  calculate,
  formatMoney,
  formatMargin,
} from '/business-calculator/calculator.js';

const translations = {
  en: {
    title: 'Business Calculator',
    ready: 'Ready',
    destroyed: 'Destroyed',
    revenue: 'Monthly revenue',
    fixed: 'Fixed costs',
    variable: 'Variable costs',
    profit: 'Operating result',
    margin: 'Profit margin',
    breakdown: 'Cost breakdown',
    total: 'Total costs',
    reset: 'Reset calculator',
    invalid: 'Enter a valid amount using a decimal point.',
    disclaimer: 'Illustrative calculations before taxes.',
  },
  hy: {
    title: 'Բիզնես հաշվիչ',
    ready: 'Պատրաստ է',
    destroyed: 'Անջատված է',
    revenue: 'Ամսական հասույթ',
    fixed: 'Հաստատուն ծախսեր',
    variable: 'Փոփոխական ծախսեր',
    profit: 'Գործառնական արդյունք',
    margin: 'Շահութաբերություն',
    breakdown: 'Ծախսերի կառուցվածք',
    total: 'Ընդհանուր ծախսեր',
    reset: 'Վերականգնել արժեքները',
    invalid: 'Մուտքագրեք վավեր գումար՝ օգտագործելով կետ։',
    disclaimer: 'Մոտավոր հաշվարկներ՝ առանց հարկերի։',
  },
  ru: {
    title: 'Бизнес-калькулятор',
    ready: 'Готов',
    destroyed: 'Отключён',
    revenue: 'Месячная выручка',
    fixed: 'Постоянные расходы',
    variable: 'Переменные расходы',
    profit: 'Операционный результат',
    margin: 'Рентабельность продаж',
    breakdown: 'Структура расходов',
    total: 'Общие расходы',
    reset: 'Сбросить значения',
    invalid: 'Введите корректную сумму через точку.',
    disclaimer: 'Ориентировочные расчёты до налогов.',
  },
};

const element = (id) => {
  const node = document.getElementById(id);

  if (!node) {
    throw new Error(`Missing element: ${id}`);
  }

  return node;
};

const fields = {
  revenue: element('revenue'),
  fixedCosts: element('fixed-costs'),
  variableCosts: element('variable-costs'),
};

const status = element('status');
const validationError = element('validation-error');
const resetButton = element('reset');

let hostDefaults = normalizeConfig();
let values = { ...hostDefaults };
let initialized = false;

function dictionary() {
  const language = values.locale.split('-')[0];

  return translations[language] ?? translations.en;
}

function renderLanguage() {
  const text = dictionary();

  const labels = {
    title: text.title,
    'revenue-label': text.revenue,
    'fixed-label': text.fixed,
    'variable-label': text.variable,
    'profit-label': text.profit,
    'margin-label': text.margin,
    'breakdown-title': text.breakdown,
    'fixed-result-label': text.fixed,
    'variable-result-label': text.variable,
    'total-label': text.total,
    reset: text.reset,
    disclaimer: text.disclaimer,
  };

  for (const [id, label] of Object.entries(labels)) {
    element(id).textContent = label;
  }

  if (initialized) {
    status.textContent = text.ready;
  }

  if (!validationError.hidden) {
    validationError.textContent = text.invalid;
  }
}

function setControlsEnabled(enabled) {
  for (const field of Object.values(fields)) {
    field.disabled = !enabled;
  }

  resetButton.disabled = !enabled;
}

function renderInputs() {
  for (const key of AMOUNT_FIELDS) {
    fields[key].value = String(values[key]);
    fields[key].removeAttribute('aria-invalid');
  }

  validationError.hidden = true;
}

function renderResults() {
  const result = calculate(values);

  const money = (value) => formatMoney(value, values.currency, values.locale);

  const profit = element('profit');

  profit.textContent = money(result.profit);

  profit.style.color =
    result.profit < 0 ? 'var(--danger)' : result.profit > 0 ? 'var(--success)' : 'var(--text)';

  element('margin').textContent = formatMargin(result.margin, values.locale);

  element('fixed-result').textContent = money(result.fixedCosts);

  element('variable-result').textContent = money(result.variableCosts);

  element('total-costs').textContent = money(result.totalCosts);

  element('breakdown').hidden = !values.showBreakdown;

  return result;
}

function readInputs() {
  const next = { ...values };
  let valid = true;

  for (const key of AMOUNT_FIELDS) {
    try {
      next[key] = parseAmount(fields[key].value);

      fields[key].removeAttribute('aria-invalid');
    } catch {
      fields[key].setAttribute('aria-invalid', 'true');
      valid = false;
    }
  }

  validationError.hidden = valid;

  if (!valid) {
    validationError.textContent = dictionary().invalid;
    return null;
  }

  return next;
}

const bridge = createWidgetBridge({
  parentOrigin: 'http://127.0.0.1:4300',
  syncEnvironment: true,
  resizeElement: element('widget-root'),

  onInit(config) {
    hostDefaults = normalizeConfig(config);
    values = { ...hostDefaults };

    initialized = true;

    renderInputs();
    renderLanguage();
    renderResults();

    status.dataset.state = 'ready';

    setControlsEnabled(true);
  },

  onUpdate(config) {
    let next;

    try {
      next = normalizeConfig(config, hostDefaults);
    } catch (error) {
      bridge.reportError('INVALID_CALCULATOR_CONFIG', error.message);

      return;
    }

    const updated = { ...values };

    for (const key of Object.keys(next)) {
      if (next[key] !== hostDefaults[key]) {
        updated[key] = next[key];

        if (AMOUNT_FIELDS.includes(key)) {
          fields[key].value = String(next[key]);
          fields[key].removeAttribute('aria-invalid');
        }
      }
    }

    hostDefaults = next;
    values = updated;

    renderLanguage();
    renderResults();

    validationError.hidden = !Object.values(fields).some((field) =>
      field.hasAttribute('aria-invalid'),
    );
  },

  onDestroy() {
    initialized = false;

    setControlsEnabled(false);

    status.dataset.state = 'destroyed';
    status.textContent = dictionary().destroyed;
  },
});

for (const field of Object.values(fields)) {
  field.addEventListener('input', () => {
    if (bridge.state !== 'ready') return;

    const next = readInputs();

    if (!next) return;

    values = next;

    const result = renderResults();

    bridge.emit('calculator.changed', result);
  });
}

resetButton.addEventListener('click', () => {
  if (bridge.state !== 'ready') return;

  values = { ...hostDefaults };

  renderInputs();

  const result = renderResults();

  bridge.emit('calculator.reset', result);
});

renderLanguage();
bridge.start();
