import {StateTransferExperiment} from './state-transfer-experiment.js';
import {stateTransferContent as content} from './state-transfer-content.js';
import {protocolMetrics} from './state-transfer-physics.js';
import {createStateTransferScene, SCENE_VIEWS} from './state-transfer-scene.js';
import {experimentHeader, legacySimulatorLink} from './experiment-shell.js';

const percentFormat = new Intl.NumberFormat('ru-RU', {style: 'percent', maximumFractionDigits: 1});
const percent = value => value == null ? '—' : percentFormat.format(Math.max(0, Math.min(1, value)));
const phases = ['prepared', 'measured', 'transmitted', 'corrected', 'verified'];
const actions = ['prepare', 'measure', 'message', 'correct', 'verify'];
const actionTitles = ['Подготовить', 'Измерить', 'Отправить биты', 'Применить', 'Проверить'];
const phaseTitles = ['Система подготовлена', 'Алиса выполнила измерение', 'Отправка сообщения', 'Состояние Боба', 'Проверка завершена'];
const equipmentTitles = {source: 'Источник запутанных пар', bellMeasurement: 'Измеритель Белла',
  classicalChannel: 'Классический канал', correctionX: 'Устройство X', correctionZ: 'Устройство Z'};

function choices(values) {
  return values.map(([value, text]) => `<option value="${value}">${text}</option>`).join('');
}

let instanceCount = 0;

export function mountStateTransfer(host, {syncUrl = false} = {}) {
  const instanceId = ++instanceCount;
  const requestedStage = syncUrl ? Number(new URL(location.href).searchParams.get('stage')) : 1;
  const initialStage = Number.isInteger(requestedStage) && requestedStage >= 1 && requestedStage <= 5 ? requestedStage : 1;
  let urlStage = 1;
  const lifecycle = new AbortController();
  const experiment = new StateTransferExperiment();
  let scene = null, destroyed = false, busy = '', generation = 0, history = [], lastId = null;
  const waits = new Map();
  host.innerHTML = `<div class="qst">
    <a class="qst-skip" href="#lab-action-${instanceId}">Перейти к действию эксперимента</a>
    ${experimentHeader('quantum-state-transfer.html')}
    <section class="qst-scenario-head">
      <div class="qst-heading"><h1 data-title></h1><p data-intro></p></div>
      <label class="qst-scenario">Сценарий передачи состояния
        <select data-scenario>${choices(content.stages.map(stage => [stage.id, stage.navLabel]))}</select>
      </label>
    </section>
    <div class="qst-layout">
      <section class="qst-guide" aria-labelledby="guide-title-${instanceId}"><p id="attempt-progress-${instanceId}" class="qst-kicker" data-attempt-progress></p><h2 id="guide-title-${instanceId}" data-next-title></h2><p class="qst-next-help" data-next-help></p>
        <label data-classical class="qst-quick-basis">Базис измерения<select data-basis-quick aria-label="Базис следующего измерения">${choices(['X', 'Y', 'Z'].map(x => [x, x]))}</select></label>
        <button type="button" class="qst-primary" data-action="next" id="lab-action-${instanceId}" aria-describedby="attempt-progress-${instanceId}">Подготовить кубит <span aria-hidden="true">→</span></button>
        <div class="qst-small-actions"><button type="button" data-action="pause">Пауза</button><button type="button" data-action="reset">Начать заново</button></div>
        <p data-status role="status" aria-live="polite" aria-atomic="true">Подготовьте кубит для первого опыта.</p>
        <p data-forced class="qst-notice" hidden>Выбран фиксированный исход. Это разбор отдельной ветви.</p>

      </section>
      <section class="qst-workbench" aria-label="Лабораторная установка">
        <div class="qst-scene-toolbar"><span>Лабораторная установка</span><div class="qst-views" role="group" aria-label="Ракурс камеры">${SCENE_VIEWS.map(view => `<button type="button" data-view="${view.id}" ${view.swapping ? 'data-swapping' : ''} aria-pressed="${view.id === 'overview'}">${view.label}</button>`).join('')}</div></div>
        <div class="qst-scene" data-scene></div>
        <div class="qst-scene-caption"><span data-scene-caption>Подготовьте установку</span><span>Блоки оборудования можно переключать нажатием</span></div>
        <div class="qst-metrics"><div><span data-fidelity-label>Точность восстановления</span><strong data-fidelity>—</strong></div><div><span>Шанс регистрации</span><strong data-success-probability>—</strong></div><div><span>Результат Алисы</span><strong data-outcome>—</strong></div><div><span>Сообщение у Боба</span><strong data-message>Ожидание</strong></div></div>
      </section>
    </div>
    <div class="qst-explore">
      <details class="qst-disclosure" data-settings><summary><span>Изменить установку<small>Оборудование, состояние и шум</small></span><span aria-hidden="true">+</span></summary><div class="qst-settings"><div class="qst-state-controls">
        <label>Протокол установки<select name="mode">${choices(Object.entries(content.modes).map(([key, mode]) => [key, mode.title]))}</select></label>

        <div class="qst-profiles"><button type="button" data-action="ideal">Идеальная</button><button type="button" data-action="limited">С потерями</button></div>
        <label data-input-state>Входной кубит<select name="input" data-config>${choices([['unknown', 'Неизвестное чистое состояние'], ['0', '|0⟩'], ['1', '|1⟩'], ['+', '|+⟩'], ['i', '|+i⟩']])}</select></label>
        <button type="button" data-action="new-input" data-input-state>Новое неизвестное состояние</button>
        <label data-classical>Базис измерения<select name="basis" data-config>${choices(['X', 'Y', 'Z'].map(x => [x, x]))}</select></label>
        </div><fieldset class="qst-equipment"><legend>Подключение оборудования</legend>${Object.entries(equipmentTitles).map(([key, title]) => `<label ${key !== 'classicalChannel' ? 'data-quantum' : ''}><input type="checkbox" name="${key}" data-equipment checked>${title}</label>`).join('')}</fieldset>
        <details class="qst-noise"><summary>Шум и физические ограничения</summary>
          <p class="qst-muted">Параметры учебной модели</p><div class="qst-noise-grid">
          <label>Шум на кубите Боба<select name="noise" data-config>${choices([['none', 'Без шума'], ['phase', 'Дефазирование'], ['damping', 'Амплитудное затухание'], ['depolarizing', 'Деполяризация']])}</select></label>
          <label>Сила шума p <output data-output="strength"></output><input type="range" name="strength" data-config min="0" max="1" step="0.01" value="0"></label>
          <label data-quantum>Качество пары A–B <output data-output="quality"></output><input type="range" name="quality" data-config min="0" max="1" step="0.01" value="1"></label>
          <label data-swapping>Качество пары C–A <output data-output="qualityCA"></output><input type="range" name="qualityCA" data-config min="0" max="1" step="0.01" value="1"></label>
          <label>Потери фотона <output data-output="loss"></output><input type="range" name="loss" data-config min="0" max="1" step="0.01" value="0"></label>
          <label>Эффективность одного детектора <output data-output="detector"></output><input type="range" name="detector" data-config min="0" max="1" step="0.01" value="1"></label>
          <label>Количество детекторов<input type="number" name="detectors" data-config min="1" max="4" step="1" value="2"></label>
          <label>Эффективность измерения<input type="number" name="bellEfficiency" data-config min="0" max="1" step="0.05" value="1"></label>
          <label>Длительность, условные единицы<input type="number" name="duration" data-config min="0" max="100000" value="0"></label>
        </div></details>

      </div></details>
      <details class="qst-disclosure" data-manual><summary><span>Управлять вручную<small>Выбрать ветвь и коррекцию</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body">
        <div class="qst-protocol" aria-label="Действия протокола">${actions.map((action, index) => `<button type="button" data-action="${action}">${actionTitles[index]}</button>`).join('')}</div>
        <div class="qst-run-settings">
          <label>Исход измерения<select name="outcome">${choices([['random', 'Случайный'], ['0', '00'], ['1', '01'], ['2', '10'], ['3', '11']])}</select></label>
          <label data-quantum>Коррекция<select name="correction">${choices([['auto', 'Автоматическая'], ...content.corrections.map(c => [c.outcome, c.title])])}</select></label>
          <label data-swapping>Проверка пары<select name="verification">${choices([['target', 'Проекция на Φ+'], ['joint', 'Совместные измерения']])}</select></label>
          <div class="qst-bases" data-joint><label>Базис C<select name="basisC">${choices(['X', 'Y', 'Z'].map(x => [x, x]))}</select></label><label>Базис B<select name="basisB">${choices(['X', 'Y', 'Z'].map(x => [x, x]))}</select></label></div>
        </div>
        <button type="button" data-action="single">Выполнить протокол автоматически</button>
      </div></details>
      <details class="qst-disclosure" data-series-panel><summary><span>Сравнить серию попыток<small>Средняя точность и статистика измерений</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body">
        <div class="qst-run">
          <label>Количество попыток<input type="number" name="count" value="100" min="1" max="5000" step="1" required></label>
          <button type="button" data-action="series">Запустить серию</button>
          <p class="qst-run-error" id="series-count-error-${instanceId}" data-count-error hidden>Введите целое число от 1 до 5000.</p>
        </div>
        <label class="qst-check" data-input-state><input type="checkbox" name="uniform" checked>Новое случайное состояние в каждой попытке</label>
        <div class="qst-events" data-events role="group" aria-label="Последние события"></div>
        <section class="qst-statistics" data-statistics hidden><h2>Статистика серии</h2><p data-series-summary></p><div data-outcome-counts></div><table data-joint-table hidden><caption>Совместные исходы C и B</caption><thead><tr><th>C / B</th><th>0</th><th>1</th></tr></thead><tbody><tr><th>0</th><td data-joint-count="0">0</td><td data-joint-count="1">0</td></tr><tr><th>1</th><td data-joint-count="2">0</td><td data-joint-count="3">0</td></tr></tbody></table></section>
      </div></details>
      <details class="qst-disclosure qst-education"><summary><span>Разобраться в физике<small>Почему это работает и где применяется</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body"><h2>Что происходит</h2><p data-why></p><h3>Физический принцип</h3><p data-principle></p><h3>Практический смысл</h3><p data-practical></p><ol data-steps></ol><p data-mode-explanation></p></div></details>
    </div>
    <details class="qst-reference"><summary>Допущения, научная справка и источники</summary><div data-reference></div><h3>Коррекции по результату измерения</h3><ul>${content.corrections.map(c => `<li>${c.bits} → ${c.title}</li>`).join('')}</ul><ul>${content.sources.map(source => `<li><a href="${source.url}" target="_blank" rel="noreferrer">${source.title}</a></li>`).join('')}</ul><p>Время в учебной модели задаётся отдельно от шума. Плавные переходы иллюстрируют дискретные действия установки.</p><p data-diagnostic></p></details>
    <footer class="qst-footer"><span>Учебная модель · три и четыре кубита</span>${legacySimulatorLink}</footer>
  </div>`;
  const $ = selector => host.querySelector(selector);
  const field = name => $(`[name="${name}"]`);
  const text = (selector, value) => { $(selector).textContent = value; };
  field('basis').value = 'Z';
  field('basisC').value = field('basisB').value = 'Z';
  $('[data-reference]').innerHTML = [...content.assumptions, ...content.references].map(block => `<section><h3>${block.title}</h3><p>${block.text}</p></section>`).join('');

  function error(error) {
    const rangeMessage = error.message.toLowerCase().includes('outcome')
      ? 'Этот исход невозможен для выбранного состояния. Выберите «Случайный» исход или другое входное состояние.'
      : 'Проверьте выделенное поле. Укажите значение в допустимом диапазоне.';
    text('[data-status]', error instanceof RangeError ? rangeMessage : `Действие недоступно. ${error.message}`);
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
    for (const input of host.querySelectorAll('input[type="number"][data-config]')) {
      if (!input.checkValidity()) {
        for (let section = input.closest('details'); section; section = section.parentElement.closest('details')) {
          section.open = true;
        }
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        input.reportValidity();
        throw new RangeError('Invalid input');
      }
      input.removeAttribute('aria-invalid');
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
    host.querySelectorAll('[data-view]').forEach(view => view.setAttribute('aria-pressed', view.dataset.view === 'overview' ? 'true' : 'false'));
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
    $('[data-scenario]').value = String(stage);
    $('[data-scenario]').disabled = Boolean(busy) || !active;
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
    text('[data-title]', chapter.headline);
    $('[data-basis-quick]').value = config.basis;
    text('[data-intro]', chapter.what);
    text('[data-why]', chapter.why);
    text('[data-principle]', chapter.principle);
    text('[data-practical]', chapter.practical);
    text('[data-mode-explanation]', content.modes[mode].explanation);
    const currentIndex = phases.indexOf(phase);
    $('[data-steps]').innerHTML = chapter.steps.map(step => `<li ${step.id === actions[Math.max(0, currentIndex)] ? 'aria-current="step"' : ''}><strong>${step.title}</strong><p>${step.text}</p></li>`).join('');
    let successProbability = protocolMetrics(config.hardware).successProbability;
    if (quantum && !config.equipment.bellMeasurement) successProbability = 0;
    text('[data-fidelity-label]', series ? 'Средняя точность' : swapping ? 'Точность пары' : 'Точность восстановления');
    text('[data-fidelity]', percent(series?.meanFidelity ?? result?.fidelity));
    text('[data-success-probability]', percent(result?.successProbability ?? successProbability));
    text('[data-outcome]', trial?.outcome == null ? '—' : trial.outcome.toString(2).padStart(quantum ? 2 : 1, '0'));
    text('[data-message]', trial?.messageReceived ? 'Доставлено' : phase ? 'Не доставлено' : 'Ожидание');
    const observed = phase === 'verified' ? 'fidelity' : phase === 'transmitted' ? 'message' : phase === 'measured' ? 'outcome' : null;
    for (const name of ['fidelity', 'message', 'outcome']) $(`[data-${name}]`).parentElement.dataset.emphasis = String(name === observed);
    text('[data-scene-caption]', phase ? phaseTitles[currentIndex] : quantum ? 'Подготовьте запутанный ресурс' : 'Измерьте один экземпляр неизвестного состояния');
    text('[data-diagnostic]', result?.success ? `Длительность ${result.duration} усл. ед. Fidelity фактической ветви для разбора симулятором ${percent(result.conditionalFidelity)}. При недоступном сообщении эта ветвь неизвестна получателю.` : 'При потерях состояние и его fidelity не определены.');
    for (const [index, action] of actions.entries()) {
      const allowed = index === 0 ? !phase || phase === 'verified' : currentIndex === index - 1;
      $(`[data-action="${action}"]`).disabled = Boolean(busy) || !active || !allowed;
    }
    for (const input of host.querySelectorAll('[data-config], [data-equipment], [name="mode"]')) input.disabled = Boolean(busy) || !active;
    field('classicalChannel').disabled = busy === 'series' || !active;
    for (const name of ['outcome', 'correction', 'verification', 'basisC', 'basisB', 'uniform', 'count']) field(name).disabled = Boolean(busy) || !active;
    for (const action of ['single', 'series', 'ideal', 'limited', 'new-input']) $(`[data-action="${action}"]`).disabled = Boolean(busy) || !active;
    $('[data-action="reset"]').disabled = Boolean(busy);
    $('[data-action="pause"]').disabled = snapshot.status === 'new';
    $('[data-action="pause"]').textContent = active ? 'Пауза' : 'Продолжить';
    const nextIndex = phase === 'verified' ? 0 : currentIndex + 1;
    const nextLabels = [quantum ? 'Подготовить систему' : 'Подготовить кубит',
      quantum ? 'Измерить кубиты Алисы' : 'Измерить кубит', 'Отправить результат',
      quantum ? 'Применить коррекцию' : 'Подготовить кубит Боба', 'Проверить состояние'];
    const protocolChapter = content.stages[{classical: 0, teleportation: 2, swapping: 3}[mode]];
    const nextStep = chapter.steps.find(step => step.id === actions[nextIndex])
      ?? protocolChapter.steps.find(step => step.id === actions[nextIndex]);
    text('[data-next-title]', phase === 'verified' ? 'Опыт завершён' : (nextStep?.title ?? nextLabels[nextIndex]));
    text('[data-next-help]', phase === 'verified' ? 'Повторите опыт с другим состоянием или сравните серию попыток ниже.' : (nextStep?.text ?? chapter.what));
    $('[data-action="next"]').innerHTML = `${phase === 'verified' ? 'Повторить опыт' : nextLabels[nextIndex]} <span aria-hidden="true">→</span>`;
    $('[data-action="next"]').disabled = Boolean(busy) || !active;
    $('[data-basis-quick]').disabled = Boolean(busy) || !active;
    text('[data-attempt-progress]', phase === 'verified' ? 'Попытка завершена' : `Текущая попытка · шаг ${nextIndex + 1} из ${actions.length}`);

    for (const output of host.querySelectorAll('[data-output]')) output.textContent = percent(Number(field(output.dataset.output).value));
    $('[data-forced]').hidden = field('outcome').value === 'random';
    if (series) {
      if (series.completed || series.interrupted) text('[data-status]', `${series.completed ? 'Серия завершена.' : 'Серия остановлена.'} Зарегистрировано ${series.successes} из ${series.attempts} попыток. Средняя точность ${percent(series.meanFidelity)}.`);
      else if (series.attempts % Math.max(10, Math.floor(series.requested / 10)) === 0) text('[data-status]', `Выполнено ${series.attempts} из ${series.requested} попыток…`);
    } else if (busy === 'series') text('[data-status]', 'Запускаем серию…');
    else if (result) text('[data-status]', verdict(result));
    else if (!phase) text('[data-status]', 'Каждая попытка начинается с новой системы.');
    else text('[data-status]', trial.success === false ? 'Событие не зарегистрировано. Выполните проверку, чтобы завершить попытку.' : `${phaseTitles[currentIndex]}. Выполните следующее действие протокола.`);
    if (!active) text('[data-status]', 'Опыт приостановлен. Нажмите «Продолжить», чтобы выполнить следующий шаг.');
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
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', event.title);
      return node;
    }));
    $('[data-statistics]').hidden = !series;
    if (series) {
      text('[data-series-summary]', `${series.attempts} / ${series.requested} попыток · зарегистрировано ${series.successes} (${percent(series.successRate)}) · потери ${series.failures} · средняя fidelity ${percent(series.meanFidelity)} · проверок пройдено ${percent(series.verificationRate)}${series.interrupted ? ' · серия остановлена' : ''}`);
      $('[data-outcome-counts]').innerHTML = series.outcomeCounts.map((count, i) => {
        const bits = i.toString(2).padStart(quantum ? 2 : 1, '0');
        return `<div class="qst-count"><span>${bits}</span><meter aria-label="Число исходов ${bits}" min="0" max="${Math.max(1, series.successes)}" value="${count}"></meter><span>${count}</span></div>`;
      }).join('');
      $('[data-joint-table]').hidden = !swapping || field('verification').value !== 'joint';
      series.jointCounts.forEach((count, i) => text(`[data-joint-count="${i}"]`, count));
    }
    scene?.update(snapshot);
  }

  const unsubscribe = experiment.subscribe(({snapshot}) => {
    if (syncUrl && snapshot.stage !== urlStage) {
      const url = new URL(location.href);
      url.searchParams.set('stage', snapshot.stage);
      window.history.replaceState(null, '', url);
      urlStage = snapshot.stage;
    }
    render(snapshot);
  });
  experiment.init();
  if (initialStage !== 1) experiment.setStage(initialStage);
  $('[data-settings]').open = [2, 5].includes(initialStage);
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
      if (!await delay(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450) || token !== generation) return;
      experiment.measure(settings);
      if (!await delay(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650) || token !== generation) return;
      experiment.sendMessage();
      if (!await delay(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1400) || token !== generation) return;
      experiment.correct(settings);
      if (!await delay(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450) || token !== generation) return;
      experiment.verify(settings);
    } finally {
      busy = '';
      render(experiment.snapshot);
    }
  }

  const seriesCount = field('count');
  const seriesCountError = $('[data-count-error]');

  async function series() {
    if (!seriesCount.validity.valid) {
      seriesCountError.hidden = false;
      seriesCount.setAttribute('aria-invalid', 'true');
      seriesCount.setAttribute('aria-describedby', seriesCountError.id);
      seriesCount.focus();
      return;
    }
    experiment.reset();
    busy = 'series';
    render(experiment.snapshot);
    try {
      await experiment.runSeries(Number(seriesCount.value), {...options(), ensemble: field('uniform').checked ? 'uniform' : 'fixed'});
    } finally {
      busy = '';
      render(experiment.snapshot);
    }
  }

  host.addEventListener('change', event => {
    const control = event.target;
    try {
      if (control.matches('[data-scenario]')) {
        const stage = Number(control.value);
        experiment.setStage(stage);
        $('[data-settings]').open = [2, 5].includes(stage);
        clearResults();
        rebuildScene();
      } else if (control.matches('[data-basis-quick]')) {
        field('basis').value = control.value;
        configure();
      } else if (control.name === 'mode') {
        experiment.setMode(control.value);
        clearResults();
        rebuildScene();
      } else if (control.name === 'classicalChannel') experiment.setClassicalChannel(control.checked);
      else if (control.matches('[data-config], [data-equipment]')) configure();
      render(experiment.snapshot);
    } catch (reason) { error(reason); }
  }, {signal: lifecycle.signal});
  host.addEventListener('input', event => {
    if (event.target === seriesCount && seriesCount.validity.valid && !seriesCountError.hidden) {
      seriesCountError.hidden = true;
      seriesCount.removeAttribute('aria-invalid');
      seriesCount.removeAttribute('aria-describedby');
    }
    const output = host.querySelector(`[data-output="${event.target.name}"]`);
    if (output) output.textContent = percent(Number(event.target.value));
  }, {signal: lifecycle.signal});

  host.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    try {
      if (button.dataset.view) {
        scene?.setView(button.dataset.view, {immediate: event.detail === 0});
        host.querySelectorAll('[data-view]').forEach(view => view.setAttribute('aria-pressed', view === button ? 'true' : 'false'));
        return;
      }
      const phase = experiment.snapshot.trial?.phase;
      const action = button.dataset.action === 'next'
        ? actions[phase === 'verified' ? 0 : phases.indexOf(phase) + 1]
        : button.dataset.action;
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
        if (experiment.snapshot.series) experiment.reset();
        if (field('input').value === 'unknown' && experiment.snapshot.mode !== 'swapping') configure(false);
        experiment.prepare();
      } else if (action === 'measure') experiment.measure(options());
      else if (action === 'message') experiment.sendMessage();
      else if (action === 'correct') experiment.correct(options());
      else if (action === 'verify') experiment.verify(options());
    } catch (reason) { error(reason); }
  }, {signal: lifecycle.signal});

  host.addEventListener('keydown', event => {
    if (event.key === 'Escape' && event.target.matches('[data-view]')) {
      scene?.setView('overview', {immediate: true});
      host.querySelectorAll('[data-view]').forEach(view => view.setAttribute('aria-pressed', view.dataset.view === 'overview' ? 'true' : 'false'));
      $('[data-view="overview"]').focus();
    }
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
