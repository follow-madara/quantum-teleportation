import {StateTransferExperiment} from './state-transfer-experiment.js';
import {stateTransferContent as content} from './state-transfer-content.js';
import {protocolMetrics} from './state-transfer-physics.js';
import {createStateTransferScene} from './state-transfer-scene.js';

const percent = value => value == null ? '—' : `${(Math.max(0, Math.min(1, value)) * 100).toFixed(1)}%`;
const phases = ['prepared', 'measured', 'transmitted', 'corrected', 'verified'];
const actions = ['prepare', 'measure', 'message', 'correct', 'verify'];
const actionTitles = ['Подготовить', 'Измерить', 'Отправить биты', 'Применить', 'Проверить'];
const phaseTitles = ['Система подготовлена', 'Алиса выполнила измерение', 'Отправка сообщения', 'Состояние Боба', 'Проверка завершена'];
const equipmentTitles = {source: 'Источник запутанных пар', bellMeasurement: 'Измеритель Белла',
  classicalChannel: 'Классический канал', correctionX: 'Устройство X', correctionZ: 'Устройство Z'};

function choices(values) {
  return values.map(([value, text]) => `<option value="${value}">${text}</option>`).join('');
}

export function mountStateTransfer(host) {
  const lifecycle = new AbortController();
  const experiment = new StateTransferExperiment();
  let scene = null, destroyed = false, busy = '', generation = 0, history = [], lastId = null;
  const waits = new Map();
  host.innerHTML = `<div class="qst">
    <header class="qst-header"><a href="./">← Симулятор со сферами Блоха</a><span>Интерактивная квантовая лаборатория</span></header>
    <nav class="qst-stages" aria-label="Этапы эксперимента">${content.stages.map(stage => `<button type="button" data-stage="${stage.id}">${stage.id}. ${stage.title}</button>`).join('')}</nav>
    <section class="qst-heading"><div><p class="qst-kicker">Quantum State Transfer</p><h1 data-title></h1><p data-intro></p></div>
      <label>Режим<select name="mode">${choices(Object.entries(content.modes).map(([key, mode]) => [key, mode.title]))}</select></label></section>
    <div class="qst-layout">
      <aside class="qst-settings"><h2>Установка</h2>
        <div class="qst-profiles"><button type="button" data-action="ideal">Идеальная</button><button type="button" data-action="limited">С потерями</button></div>
        <label data-input-state>Входной кубит<select name="input" data-config>${choices([['unknown', 'Неизвестное чистое состояние'], ['0', '|0⟩'], ['1', '|1⟩'], ['+', '|+⟩'], ['i', '|+i⟩']])}</select></label>
        <button type="button" data-action="new-input" data-input-state>Новое неизвестное состояние</button>
        <label data-classical>Базис измерения<select name="basis" data-config>${choices(['X', 'Y', 'Z'].map(x => [x, x]))}</select></label>
        <fieldset class="qst-equipment"><legend>Подключение оборудования</legend>${Object.entries(equipmentTitles).map(([key, title]) => `<label ${key !== 'classicalChannel' ? 'data-quantum' : ''}><input type="checkbox" name="${key}" data-equipment checked>${title}</label>`).join('')}</fieldset>
        <details open><summary>Шум и физические ограничения</summary>
          <p class="qst-muted">Параметры учебной модели</p>
          <label>Шум на кубите Боба<select name="noise" data-config>${choices([['none', 'Без шума'], ['phase', 'Дефазирование'], ['damping', 'Амплитудное затухание'], ['depolarizing', 'Деполяризация']])}</select></label>
          <label>Сила шума p <output data-output="strength">0%</output><input type="range" name="strength" data-config min="0" max="1" step="0.01" value="0"></label>
          <label data-quantum>Качество пары A–B <output data-output="quality">100%</output><input type="range" name="quality" data-config min="0" max="1" step="0.01" value="1"></label>
          <label data-swapping>Качество пары C–A <output data-output="qualityCA">100%</output><input type="range" name="qualityCA" data-config min="0" max="1" step="0.01" value="1"></label>
          <label>Потери фотона <output data-output="loss">0%</output><input type="range" name="loss" data-config min="0" max="1" step="0.01" value="0"></label>
          <label>Эффективность одного детектора <output data-output="detector">100%</output><input type="range" name="detector" data-config min="0" max="1" step="0.01" value="1"></label>
          <label>Количество детекторов<input type="number" name="detectors" data-config min="1" max="4" step="1" value="2"></label>
          <label>Эффективность измерения<input type="number" name="bellEfficiency" data-config min="0" max="1" step="0.05" value="1"></label>
          <label>Длительность, условные единицы<input type="number" name="duration" data-config min="0" max="100000" value="0"></label>
        </details>
      </aside>
      <section class="qst-workbench" aria-label="Эксперимент">
        <div class="qst-scene" data-scene></div>
        <div class="qst-scene-caption"><span data-scene-caption>Подготовьте установку</span><span>Нажмите на блок оборудования для подключения</span></div>
        <div class="qst-metrics"><div><span data-fidelity-label>Fidelity состояния</span><strong data-fidelity>—</strong></div><div><span>Вероятность регистрации</span><strong data-success-probability>100.0%</strong></div><div><span>Результат Алисы</span><strong data-outcome>—</strong></div><div><span>Сообщение у Боба</span><strong data-message>Ожидание</strong></div></div>
        <div class="qst-protocol" aria-label="Действия протокола">${actions.map((action, index) => `<button type="button" data-action="${action}">${actionTitles[index]}</button>`).join('')}</div>
        <div class="qst-run-settings">
          <label>Исход измерения<select name="outcome">${choices([['random', 'Случайный'], ['0', '00'], ['1', '01'], ['2', '10'], ['3', '11']])}</select></label>
          <label data-quantum>Коррекция<select name="correction">${choices([['auto', 'Автоматическая'], ...content.corrections.map(c => [c.outcome, c.title])])}</select></label>
          <label data-swapping>Проверка пары<select name="verification">${choices([['target', 'Проекция на Φ+'], ['joint', 'Совместные измерения']])}</select></label>
          <div class="qst-bases" data-joint><label>Базис C<select name="basisC">${choices(['X', 'Y', 'Z'].map(x => [x, x]))}</select></label><label>Базис B<select name="basisB">${choices(['X', 'Y', 'Z'].map(x => [x, x]))}</select></label></div>
        </div>
        <div class="qst-run"><button type="button" class="qst-primary" data-action="single">Одиночный запуск</button><label>N<input type="number" name="count" value="100" min="1" max="5000" step="1"></label><button type="button" data-action="series">Серия испытаний</button><button type="button" data-action="pause">Пауза</button><button type="button" data-action="reset">Сброс</button></div>
        <label class="qst-check" data-input-state><input type="checkbox" name="uniform" checked>Новые равномерно распределённые входы в серии</label>
        <p data-forced class="qst-notice" hidden>Выбран фиксированный исход. Это условный разбор ветви, статистика исходов задана выбором.</p>
        <p data-status role="status" aria-live="polite">Выберите оборудование и подготовьте систему.</p>
        <div class="qst-events" data-events aria-label="Последние события"></div>
        <section class="qst-statistics" data-statistics hidden><h2>Статистика серии</h2><p data-series-summary></p><div data-outcome-counts></div><table data-joint-table hidden><caption>Совместные исходы C и B</caption><thead><tr><th>C / B</th><th>0</th><th>1</th></tr></thead><tbody><tr><th>0</th><td data-joint-count="0">0</td><td data-joint-count="1">0</td></tr><tr><th>1</th><td data-joint-count="2">0</td><td data-joint-count="3">0</td></tr></tbody></table></section>
      </section>
      <section class="qst-education"><h2>Что происходит</h2><p data-why></p><div class="qst-principle"><h3>Физический принцип</h3><p data-principle></p></div><h3>Практический смысл</h3><p data-practical></p><ol data-steps></ol><p data-mode-explanation></p></section>
    </div>
    <details class="qst-reference"><summary>Допущения, научная справка и источники</summary><div data-reference></div><h3>Коррекции по результату измерения</h3><ul>${content.corrections.map(c => `<li>${c.bits} → ${c.title}</li>`).join('')}</ul><ul>${content.sources.map(source => `<li><a href="${source.url}" target="_blank" rel="noreferrer">${source.title}</a></li>`).join('')}</ul><p>Время в учебной модели задаётся отдельно от шума. Плавные переходы иллюстрируют дискретные действия установки.</p><p data-diagnostic></p></details>
  </div>`;
  const $ = selector => host.querySelector(selector);
  const field = name => $(`[name="${name}"]`);
  const text = (selector, value) => { $(selector).textContent = value; };
  field('basis').value = 'Z';
  field('basisC').value = field('basisB').value = 'Z';
  $('[data-reference]').innerHTML = [...content.assumptions, ...content.references].map(block => `<section><h3>${block.title}</h3><p>${block.text}</p></section>`).join('');

  function error(error) {
    text('[data-status]', error instanceof RangeError ? 'Проверьте параметры или выберите физически возможный исход.' : `Действие недоступно. ${error.message}`);
  }

  function cancelAnimation() {
    generation++;
    for (const [timer, resolve] of waits) {
      clearTimeout(timer);
      resolve(false);
    }
    waits.clear();
  }

  function delay(ms) {
    return new Promise(resolve => {
      const timer = setTimeout(() => { waits.delete(timer); resolve(true); }, ms);
      waits.set(timer, resolve);
    });
  }

  function options() {
    const outcome = field('outcome').value;
    const correction = field('correction').value;
    return {outcome: outcome === 'random' ? undefined : Number(outcome),
      correction: correction === 'auto' ? 'auto' : Number(correction),
      bases: experiment.snapshot.mode === 'swapping' && field('verification').value === 'joint'
        ? [field('basisC').value, field('basisB').value] : undefined};
  }

  function clearResults() {
    history = [];
    lastId = null;
  }

  function configure(clearHistory = true) {
    if (busy) return;
    const detectors = Number(field('detectors').value);
    for (const input of host.querySelectorAll('input[type="number"]')) {
      if (!input.checkValidity()) throw new RangeError('Invalid input');
    }
    const snapshot = experiment.snapshot;
    if (snapshot.trial && snapshot.trial.phase !== 'verified') experiment.reset();
    const preset = field('input').value;
    const theta = preset === '0' ? 0 : preset === '1' ? Math.PI : preset === 'unknown'
      ? Math.acos(1 - 2 * Math.random()) : Math.PI / 2;
    const phi = preset === 'unknown' ? Math.random() * Math.PI * 2 : preset === 'i' ? Math.PI / 2 : 0;
    experiment.configure({theta, phi, basis: field('basis').value, noise: field('noise').value,
      strength: Number(field('strength').value), quality: Number(field('quality').value),
      qualityAB: Number(field('quality').value), qualityCA: Number(field('qualityCA').value),
      equipment: Object.fromEntries(Object.keys(equipmentTitles).map(key => [key, field(key).checked])),
      hardware: {transmissions: [1 - Number(field('loss').value)],
        detectorEfficiencies: Array(detectors).fill(Number(field('detector').value)),
        bellEfficiency: Number(field('bellEfficiency').value), duration: Number(field('duration').value)}});
    if (clearHistory) clearResults();
    render(experiment.snapshot);
    text('[data-status]', 'Параметры применены. Следующая попытка начнётся с новой системы.');
  }

  function rebuildScene() {
    scene?.destroy();
    scene = null;
    $('[data-scene]').replaceChildren();
    try {
      scene = createStateTransferScene($('[data-scene]'), {onToggle(key) {
        const control = field(key);
        if (!control.disabled) control.click();
      }});
    } catch {
      const fallback = document.createElement('p');
      fallback.className = 'qst-fallback';
      fallback.textContent = '3D недоступно. Используйте панель оборудования. Расчёты, измерения и статистика продолжают работать.';
      $('[data-scene]').append(fallback);
    }
  }

  function verdict(result) {
    if (!result.success) return result.failureReason === 'bell-measurement-disabled'
      ? 'Измеритель Белла отключён. Событие не зарегистрировано.' : 'Попытка потеряна при передаче или регистрации. Fidelity не определена.';
    if (result.jointOutcome !== null) return `Совместный исход C–B ${result.jointOutcome.toString(2).padStart(2, '0')} в базисах ${result.bases.join(' / ')}. Новая проверка потребует новой пары.`;
    const check = result.verificationPassed === null ? 'Состояние готово к проверке.'
      : result.verificationPassed ? 'Проективная проверка пройдена.' : 'Проективная проверка не пройдена.';
    if (!result.messageReceived) return `${check} Сообщение не получено. Показана fidelity усреднённого состояния получателя.`;
    if (result.universallyCorrect === false) return `${check} Выбрана неправильная универсальная коррекция. Для отдельных входов fidelity всё же может быть высокой.`;
    return check;
  }

  function render(snapshot) {
    if (destroyed) return;
    const {mode, stage, trial, config, series} = snapshot;
    const result = trial?.result, phase = trial?.phase, active = snapshot.status === 'active';
    const quantum = mode !== 'classical', swapping = mode === 'swapping';
    const chapter = content.stages[stage - 1];
    field('mode').value = mode;
    for (const [key, enabled] of Object.entries(config.equipment)) field(key).checked = enabled;
    host.querySelectorAll('[data-stage]').forEach(button => {
      button.setAttribute('aria-current', Number(button.dataset.stage) === stage ? 'step' : 'false');
      button.disabled = Boolean(busy);
    });
    for (const [selector, show] of [['[data-quantum]', quantum], ['[data-classical]', !quantum], ['[data-swapping]', swapping], ['[data-input-state]', !swapping], ['[data-joint]', swapping && field('verification').value === 'joint']]) {
      host.querySelectorAll(selector).forEach(node => { node.hidden = !show; });
    }
    const outcomeOptions = field('outcome').options;
    for (let i = 3; i < outcomeOptions.length; i++) outcomeOptions[i].hidden = !quantum;
    if (!quantum && Number(field('outcome').value) > 1) field('outcome').value = 'random';
    if (!quantum) {
      outcomeOptions[1].text = '0';
      outcomeOptions[2].text = '1';
    } else {
      outcomeOptions[1].text = '00';
      outcomeOptions[2].text = '01';
    }
    text('[data-title]', chapter.title);
    text('[data-intro]', chapter.what);
    text('[data-why]', chapter.why);
    text('[data-principle]', chapter.principle);
    text('[data-practical]', chapter.practical);
    text('[data-mode-explanation]', content.modes[mode].explanation);
    const currentIndex = phases.indexOf(phase);
    $('[data-steps]').innerHTML = chapter.steps.map(step => `<li ${step.id === actions[Math.max(0, currentIndex)] ? 'aria-current="step"' : ''}><strong>${step.title}</strong><p>${step.text}</p></li>`).join('');
    let successProbability = protocolMetrics(config.hardware).successProbability;
    if (quantum && !config.equipment.bellMeasurement) successProbability = 0;
    text('[data-fidelity-label]', swapping ? 'Fidelity пары к Φ+' : 'Fidelity состояния');
    text('[data-fidelity]', percent(series?.meanFidelity ?? result?.fidelity));
    text('[data-success-probability]', percent(result?.successProbability ?? successProbability));
    text('[data-outcome]', trial?.outcome == null ? '—' : trial.outcome.toString(2).padStart(quantum ? 2 : 1, '0'));
    text('[data-message]', trial?.messageReceived ? 'Получено' : phase ? 'Не получено' : 'Ожидание');
    text('[data-scene-caption]', phase ? phaseTitles[currentIndex] : quantum ? 'Подготовьте запутанный ресурс' : 'Измерьте один экземпляр неизвестного состояния');
    text('[data-diagnostic]', result?.success ? `Длительность ${result.duration} усл. ед. Fidelity фактической ветви для разбора симулятором ${percent(result.conditionalFidelity)}. При недоступном сообщении эта ветвь неизвестна получателю.` : 'При потерях состояние и его fidelity не определены.');
    for (const [index, action] of actions.entries()) {
      const allowed = index === 0 ? !phase || phase === 'verified' : currentIndex === index - 1;
      $(`[data-action="${action}"]`).disabled = Boolean(busy) || !active || !allowed;
    }
    for (const input of host.querySelectorAll('[data-config], [data-equipment], [name="mode"]')) input.disabled = Boolean(busy);
    field('classicalChannel').disabled = busy === 'series';
    for (const name of ['outcome', 'correction', 'verification', 'basisC', 'basisB', 'uniform', 'count']) field(name).disabled = Boolean(busy);
    for (const action of ['single', 'series', 'ideal', 'limited', 'new-input']) $(`[data-action="${action}"]`).disabled = Boolean(busy) || !active;
    $('[data-action="reset"]').disabled = Boolean(busy);
    $('[data-action="pause"]').disabled = snapshot.status === 'new';
    $('[data-action="pause"]').textContent = active ? 'Пауза' : 'Продолжить';
    for (const output of host.querySelectorAll('[data-output]')) output.textContent = percent(Number(field(output.dataset.output).value));
    $('[data-forced]').hidden = field('outcome').value === 'random';
    if (result) text('[data-status]', verdict(result));
    else if (phase) text('[data-status]', trial.success === false ? 'Событие не зарегистрировано. Продолжите до проверки либо подготовьте новую попытку после сброса.' : `${phaseTitles[currentIndex]}. Выполните следующее действие протокола.`);
    if (result && phase === 'verified' && result.id !== lastId) {
      lastId = result.id;
      const kind = !result.success ? 'lost' : result.jointOutcome !== null ? 'joint' : result.verificationPassed ? 'passed' : 'failed';
      history.push({kind, title: verdict(result), label: !result.success ? '×' : result.jointOutcome !== null ? result.jointOutcome.toString(2).padStart(2, '0') : result.verificationPassed ? '✓' : '−'});
      history = history.slice(-24);
    }
    $('[data-events]').replaceChildren(...history.map(event => {
      const node = document.createElement('span');
      node.className = `qst-event ${event.kind}`;
      node.textContent = event.label;
      node.title = event.title;
      node.setAttribute('aria-label', event.title);
      return node;
    }));
    $('[data-statistics]').hidden = !series;
    if (series) {
      text('[data-series-summary]', `${series.attempts} / ${series.requested} попыток · зарегистрировано ${series.successes} (${percent(series.successRate)}) · потери ${series.failures} · средняя fidelity ${percent(series.meanFidelity)} · проверок пройдено ${percent(series.verificationRate)}${series.interrupted ? ' · серия остановлена' : ''}`);
      $('[data-outcome-counts]').innerHTML = series.outcomeCounts.map((count, i) => `<div class="qst-count"><span>${i.toString(2).padStart(quantum ? 2 : 1, '0')}</span><meter min="0" max="${Math.max(1, series.successes)}" value="${count}"></meter><span>${count}</span></div>`).join('');
      $('[data-joint-table]').hidden = !swapping || field('verification').value !== 'joint';
      series.jointCounts.forEach((count, i) => text(`[data-joint-count="${i}"]`, count));
    }
    scene?.update(snapshot);
  }

  const unsubscribe = experiment.subscribe(({snapshot}) => render(snapshot));
  experiment.init();
  configure();
  rebuildScene();
  render(experiment.snapshot);

  async function single() {
    if (field('input').value === 'unknown' && experiment.snapshot.mode !== 'swapping') configure(false);
    experiment.reset();
    busy = 'single';
    const token = generation;
    const settings = options();
    try {
      experiment.prepare();
      if (!await delay(450) || token !== generation) return;
      experiment.measure(settings);
      if (!await delay(650) || token !== generation) return;
      experiment.sendMessage();
      if (!await delay(1400) || token !== generation) return;
      experiment.correct(settings);
      if (!await delay(450) || token !== generation) return;
      experiment.verify(settings);
    } finally {
      busy = '';
      render(experiment.snapshot);
    }
  }

  async function series() {
    const count = Number(field('count').value);
    if (!Number.isSafeInteger(count) || count < 1 || count > 5000) throw new RangeError('Invalid series size');
    experiment.reset();
    busy = 'series';
    render(experiment.snapshot);
    try {
      await experiment.runSeries(count, {...options(), ensemble: field('uniform').checked ? 'uniform' : 'fixed'});
    } finally {
      busy = '';
      render(experiment.snapshot);
    }
  }

  host.addEventListener('change', event => {
    const control = event.target;
    try {
      if (control.name === 'mode') {
        experiment.setMode(control.value);
        clearResults();
        rebuildScene();
      } else if (control.name === 'classicalChannel') experiment.setClassicalChannel(control.checked);
      else if (control.matches('[data-config], [data-equipment]')) configure();
      render(experiment.snapshot);
    } catch (reason) { error(reason); }
  }, {signal: lifecycle.signal});
  host.addEventListener('input', event => {
    const output = host.querySelector(`[data-output="${event.target.name}"]`);
    if (output) output.textContent = percent(Number(event.target.value));
  }, {signal: lifecycle.signal});

  host.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    try {
      if (button.dataset.stage) {
        experiment.setStage(Number(button.dataset.stage));
        clearResults();
        rebuildScene();
        render(experiment.snapshot);
        return;
      }
      const action = button.dataset.action;
      if (action === 'pause') {
        cancelAnimation();
        if (experiment.snapshot.status === 'active') { experiment.pause(); scene?.pause(); }
        else { experiment.init(); scene?.resume(); }
      } else if (action === 'reset') {
        cancelAnimation();
        clearResults();
        experiment.reset();
        if (experiment.snapshot.status === 'paused') experiment.init();
        scene?.resume();
        text('[data-status]', 'Опыт сброшен. Подготовьте новую систему.');
      } else if (action === 'single') await single();
      else if (action === 'series') await series();
      else if (action === 'new-input') { field('input').value = 'unknown'; configure(); }
      else if (action === 'ideal' || action === 'limited') {
        const limited = action === 'limited';
        for (const [name, value] of Object.entries({quality: limited ? .85 : 1, qualityCA: limited ? .85 : 1,
          strength: limited ? .2 : 0, loss: limited ? .25 : 0, detector: limited ? .8 : 1,
          bellEfficiency: 1, duration: limited ? 4 : 0, noise: limited ? 'phase' : 'none'})) field(name).value = value;
        for (const key of Object.keys(equipmentTitles)) field(key).checked = true;
        configure();
      } else if (action === 'prepare') {
        if (field('input').value === 'unknown' && experiment.snapshot.mode !== 'swapping') configure(false);
        experiment.prepare();
      } else if (action === 'measure') experiment.measure(options());
      else if (action === 'message') experiment.sendMessage();
      else if (action === 'correct') experiment.correct(options());
      else if (action === 'verify') experiment.verify(options());
    } catch (reason) { error(reason); }
  }, {signal: lifecycle.signal});

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimation();
      if (experiment.snapshot.status === 'active') experiment.pause();
      scene?.pause();
    }
  }, {signal: lifecycle.signal});

  return {
    get snapshot() { return experiment.snapshot; },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimation();
      lifecycle.abort();
      unsubscribe();
      experiment.destroy();
      scene?.destroy();
      scene = null;
      host.replaceChildren();
    }
  };
}
