import {RepeatersExperiment, REPEATER_LEVELS} from './repeaters-experiment.js';
import {repeatersContent as content} from './repeaters-content.js';
import {REPEATER_TYPES, fiberSpan} from './repeaters-physics.js';
import {createRepeatersScene, REPEATER_VIEWS} from './repeaters-scene.js';
import {siteTitle, routeEdges, nextSites, memoryCells} from './repeaters-view.js';
import {experimentHeader, legacySimulatorLink} from './experiment-shell.js';

const numberFormat = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});
const percentFormat = new Intl.NumberFormat('ru-RU', {style: 'percent', maximumFractionDigits: 1});
const number = value => value == null ? '—' : numberFormat.format(value);
const percent = value => value == null ? '—' : percentFormat.format(value);
const terrainTitles = {plain: 'Равнина', mountain: 'Горы', river: 'Река'};
const shortTypes = {optical: 'Оптический', basic: 'Базовая память', advanced: 'Продвинутый'};
const option = (value, title) => `<option value="${value}">${title}</option>`;
const blockMarkup = block => `<article><h3>${block.title}</h3><p>${block.text}</p></article>`;
let instances = 0;

export function mountRepeaters(host, {syncUrl = false, random = Math.random, sceneFactory = createRepeatersScene} = {}) {
  const id = ++instances, lifecycle = new AbortController();
  const requestedLevel = syncUrl ? new URL(location.href).searchParams.get('level') : 'plain';
  const levelId = REPEATER_LEVELS.some(level => level.id === requestedLevel) ? requestedLevel : 'plain';
  const experiment = new RepeatersExperiment({level: levelId, random});
  let snapshot = experiment.snapshot, draft = [snapshot.level.endpoints[0]], selection = null;
  let scene = null, destroyed = false, flushTimer = null, lastAnnouncement = -Infinity, lastStatusKey = '', view = 'overview';
  let pendingEvents = [], journal = [], errorText = '', fallback = '';
  host.innerHTML = `<div class="qst rpt">
    <a class="qst-skip" href="#repeaters-action-${id}">Перейти к действию эксперимента</a>
    ${experimentHeader('quantum-repeaters.html')}
    <section class="qst-scenario-head">
      <div class="qst-heading"><h1 data-title></h1><p data-task></p>
        <ul class="rpt-goal" aria-label="Требования уровня"><li>Точность <strong data-target-fidelity></strong></li><li>Скорость <strong data-target-rate></strong></li><li>Выборка <strong data-target-pairs></strong></li></ul>
      </div>
      <label class="qst-scenario">Уровень квантовой сети<select data-level-select>${REPEATER_LEVELS.map(level => option(level.id, level.title)).join('')}</select></label>
    </section>
    <div class="qst-layout"><section class="qst-guide" aria-labelledby="repeaters-guide-${id}">
      <p class="qst-kicker" id="repeaters-progress-${id}" data-network-progress></p><h2 id="repeaters-guide-${id}" data-next-title></h2><p class="qst-next-help" data-next-help></p>
      <button type="button" class="qst-primary" data-action="primary" id="repeaters-action-${id}" aria-describedby="repeaters-progress-${id}"></button>
      <div class="qst-small-actions"><button type="button" data-action="step">Один шаг</button><button type="button" data-action="reset">Сбросить измерение</button></div>
      <div class="rpt-budget"><div><span>Остаток бюджета</span><strong data-budget></strong></div><meter data-budget-meter min="0" aria-label="Остаток бюджета"></meter><p class="qst-muted" data-budget-detail></p></div>
      <p data-goal-state></p><p data-status role="status" aria-live="polite" aria-atomic="true"></p>
      <p data-error role="alert" class="qst-notice" hidden></p>
    </section>
    <section class="qst-workbench" aria-label="Ландшафт и состояние сети">
      <div class="qst-scene-toolbar"><span>Изометрическая карта / <span data-map-length></span></span><div class="qst-views" role="group" aria-label="Ракурс камеры">${REPEATER_VIEWS.map(item => `<button type="button" data-view="${item.id}" aria-pressed="${item.id === 'overview'}">${item.label}</button>`).join('')}</div></div>
      <div class="qst-scene" data-scene></div>
      <div class="rpt-legend"><span><i></i>standard</span><span><i class="double"></i>lowLoss</span><span><i class="dashed"></i>Обычное сообщение</span><span>Нижнее кольцо: очистка</span></div>
      <div class="qst-scene-caption"><span data-map-note>Выберите трассу между городами</span><span>Площадку или ребро можно выбрать нажатием</span></div>
      <div class="qst-metrics" aria-label="Результаты сети">
        <div><span>Средняя точность</span><strong data-metric="meanFidelity">—</strong></div>
        <div><span>Пригодные пары / с</span><strong data-metric="effectiveRateHz">0</strong></div>
        <div><span>Нижняя оценка, ebits/с</span><strong data-metric="ebitsPerSecond">0</strong></div>
        <div><span>Время на пару, с</span><strong data-metric="meanLatencySeconds">—</strong></div>
        <div><span>Сбросы памяти</span><strong data-metric="memoryTimeouts">0</strong></div>
        <div><span>Доставлено пар</span><strong data-metric="pairsDelivered">0</strong></div>
      </div>
      <p class="rpt-event-note" data-event-note>Ожидание запуска</p><p class="qst-muted rpt-map-help">Песочная подсветка — отказ или сброс памяти. Светлые ячейки — сохранённые пары. Дуга показывает последнюю доставленную пару.</p>
      <section class="rpt-selection" aria-label="Выбранный объект"><p data-selection-title>Выберите площадку или участок</p><div data-inspector></div><div class="rpt-memory" data-memory></div></section>
    </section></div>
    <div class="qst-explore">
      <details class="qst-disclosure" data-route-panel><summary><span>Проложить трассу<small>Выбор пути, рельеф и стоимость кабеля</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body">
        <p class="qst-muted">Начните в городе A и последовательно выберите соседние пункты до города B. Точка без повторителя только соединяет кабель.</p>
        <ol class="rpt-route" data-route aria-label="Выбранный путь"></ol><div class="rpt-route-choices" data-route-choices></div>
        <div class="rpt-controls"><button type="button" data-action="route-back" data-edit>Убрать последний участок</button><button type="button" data-action="route-new" data-edit>Новая трасса и сброс сети</button></div>
        <p class="qst-muted">Бюджет — условие задачи: выгодный путь не всегда самый короткий. Новая трасса возвращает бюджет и очищает измерение. Готовый путь применяется целиком.</p><button type="button" data-action="example" data-edit>Собрать рабочий пример уровня</button><p class="qst-muted">Пример заменяет текущую сеть и очищает статистику. Затем можно менять приборы и сравнивать результат.</p><div class="rpt-site-list" data-edge-list aria-label="Выбор участка кабеля"></div>
      </div></details>
      <details class="qst-disclosure" data-equipment-panel><summary><span>Изменить оборудование<small>Повторители, память и очистка</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body">
        <div class="rpt-site-list" data-site-list aria-label="Выбор площадки"></div><p class="qst-muted">Выбранный объект настраивается в панели под картой. Изменение установки начинает новое измерение.</p>
        ${Object.entries(content.equipment).map(([type, item]) => `<article><h3>${item.title} · ${REPEATER_TYPES[type].cost} ед.</h3><p class="qst-muted">${item.text} Fswap = ${percent(REPEATER_TYPES[type].swapFidelity)}, Tmem = ${number(REPEATER_TYPES[type].memorySeconds)} с.</p></article>`).join('')}
      </div></details>
      <details class="qst-disclosure" data-statistics-panel><summary><span>Наблюдать работу сети<small>Скорость воспроизведения, память и журнал событий</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body">
        <label>Режим запуска<select name="runMode">${option('measurement', 'Измерение с автоматической остановкой')}${option('continuous', 'Непрерывное наблюдение — до паузы')}</select></label><p class="qst-muted" data-run-help></p><label>Темп симуляции<select name="speed">${option(1, 'Наблюдение: один переход за такт')}${option(100, 'Измерение: 100 переходов за такт')}${option(500, 'Длинная серия: 500 переходов за такт')}</select></label>
        <p class="qst-muted">Темп меняет скорость просмотра. Затухание, ожидание памяти и доставка сообщений рассчитываются в секундах модели.</p>
        <p data-statistics></p><div class="rpt-tables" data-link-table role="region" tabindex="0" aria-label="Прокручиваемая таблица сегментов"></div><div class="rpt-tables" data-memory-table role="region" tabindex="0" aria-label="Прокручиваемая таблица памяти"></div>
        <h3>Последние события</h3><ol class="rpt-log" data-log tabindex="0" aria-label="Журнал событий"></ol>
      </div></details>
      <details class="qst-disclosure qst-education"><summary><span>Разобраться в задаче<small>Подсказки и значение показателей</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body"><ol data-hints></ol><details data-walkthrough><summary>Показать пошаговое решение уровня</summary><h3 data-walkthrough-title></h3><p data-walkthrough-cost></p><ol data-walkthrough-steps></ol></details>${content.metrics.map(blockMarkup).join('')}</div></details>
      <details class="qst-disclosure qst-education"><summary><span>${content.technologicalLimits.title}<small>Потери, память и вероятностные операции</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body">${content.technologicalLimits.blocks.map(blockMarkup).join('')}</div></details>
      <details class="qst-disclosure qst-education"><summary><span>${content.modelAssumptions.title}<small>Что именно рассчитывает этот эксперимент</small></span><span aria-hidden="true">+</span></summary><div class="qst-panel-body">${content.modelAssumptions.blocks.map(blockMarkup).join('')}</div></details>
    </div><footer class="qst-footer"><span>Состояния Вернера · конечная память · обычная связь</span>${legacySimulatorLink}</footer>
    <details class="qst-reference"><summary>Источники модели</summary><ul>${content.sources.map(item => `<li><a href="${item.url}" target="_blank" rel="noreferrer">${item.title}</a></li>`).join('')}</ul></details>
  </div>`;
  const $ = selector => host.querySelector(selector);
  const all = selector => [...host.querySelectorAll(selector)];
  $('[name=speed]').value = '100';
  function text(selector, value) { const node = $(selector); if (node.textContent !== value) node.textContent = value; }
  function explainError(error) {
    const block = content.failures[error.code];
    return block ? `${block.title}. ${block.text}` : 'Действие недоступно. Остановите сеть и проверьте выбранную трассу и параметры.';
  }
  function perform(action) {
    if (destroyed) return;
    errorText = '';
    try { action(); } catch (error) { errorText = explainError(error); }
    flush();
  }
  function launch({resume = false} = {}) {
    active(); scene?.resume();
    if (!resume && $('[name=runMode]').value === 'measurement') experiment.reset();
    experiment.start({intervalMs: 40, stepsPerTick: Number($('[name=speed]').value), resume,
      ...(!resume && $('[name=runMode]').value === 'measurement' ? {targetPairs: snapshot.level.targets.minimumPairs, maxDurationSeconds: 60, maxSteps: 100000} : {})});
  }
  function active() { if (snapshot.status === 'paused') experiment.init(); }
  function stop() { if (snapshot.running) experiment.pause(); }
  function drawRoute() {
    $('[data-route]').innerHTML = draft.map(site => `<li>${siteTitle(snapshot.level, site)}</li>`).join('');
    $('[data-route-choices]').innerHTML = snapshot.network ? '<p class="qst-muted">Трасса соединяет оба города. Выберите участок ниже, чтобы изменить кабель.</p>'
      : nextSites(snapshot.level, draft).map(({id: site, edge}) => `<button type="button" data-add-site="${site}">${siteTitle(snapshot.level, site)} · ${edge.lengthKm} км · ${terrainTitles[edge.terrain]}</button>`).join('');
    $('[data-edge-list]').innerHTML = snapshot.level.edges.map(edge => `<button type="button" data-select-edge="${edge.id}" aria-pressed="${selection?.kind === 'edge' && selection.id === edge.id}">${siteTitle(snapshot.level, edge.from)} — ${siteTitle(snapshot.level, edge.to)} · ${edge.lengthKm} км</button>`).join('');
    $('[data-site-list]').innerHTML = snapshot.level.nodes.map(node => `<button type="button" data-select-site="${node.id}" aria-pressed="${selection?.kind === 'site' && selection.id === node.id}">${siteTitle(snapshot.level, node.id)}${snapshot.design.repeaters[node.id] ? ` · ${shortTypes[snapshot.design.repeaters[node.id].type]}` : ''}</button>`).join('');
  }
  function inspector() {
    const panel = $('[data-inspector]'); panel.replaceChildren(); $('[data-memory]').replaceChildren();
    if (!selection) { text('[data-selection-title]', 'Выберите площадку или участок'); return; }
    if (selection.kind === 'site') {
      const node = snapshot.level.nodes.find(node => node.id === selection.id);
      text('[data-selection-title]', siteTitle(snapshot.level, node.id));
      const onRoute = snapshot.design.route.includes(node.id);
      if (node.kind === 'city' || !onRoute) {
        panel.innerHTML = `<p data-selection-note>${node.kind === 'city' ? 'Конечный город имеет две ячейки памяти. Сменное оборудование устанавливается в промежуточных пунктах.' : 'Сначала включите этот пункт в трассу между городами.'}</p>`;
      } else {
        const installed = snapshot.design.repeaters[node.id];
        panel.innerHTML = `<label>Тип повторителя<select name="repeater-type">${option('none', 'Без повторителя · 0 ед.')}${Object.entries(shortTypes).map(([type, title]) => option(type, `${title} · ${REPEATER_TYPES[type].cost} ед.`)).join('')}</select></label>
          <button type="button" data-action="apply-site" data-edit>Применить оборудование</button><label class="qst-check"><input type="checkbox" name="purification">Очищать смежные участки (две пары)</label><p data-selection-note>Очистка требует продвинутой памяти на обоих концах участка. Замена возвращает стоимость прежнего узла.</p>`;
        $('[name=repeater-type]').value = installed?.type ?? 'none';
        $('[name=purification]').checked = installed?.purification ?? false;
        $('[name=purification]').disabled = installed?.type !== 'advanced' || snapshot.running;
      }
    } else {
      const edge = snapshot.level.edges.find(edge => edge.id === selection.id);
      const installed = routeEdges(snapshot.level, snapshot.design.route).some(item => item.id === edge.id);
      const cable = snapshot.design.cables[edge.id] ?? 'standard';
      const span = fiberSpan({...edge, cable});
      text('[data-selection-title]', `${siteTitle(snapshot.level, edge.from)} — ${siteTitle(snapshot.level, edge.to)}`);
      panel.innerHTML = installed ? `<label>Кабель участка<select name="cable-type">${option('standard', 'standard · обычное волокно')}${option('lowLoss', 'lowLoss · сниженные потери')}</select></label><button type="button" data-action="apply-cable" data-edit>Применить кабель</button>` : '';
      if (installed) $('[name=cable-type]').value = cable;
      const note = document.createElement('p'); note.dataset.selectionNote = '';
      note.textContent = `${terrainTitles[edge.terrain]} · ${edge.lengthKm} км · передача ${percent(span.transmission)} · ${number(span.cost)} ед.${installed ? '' : ' · участок не входит в готовую трассу'}`;
      panel.append(note);
    }
  }
  function purchasePreview() {
    let note = $('[data-purchase]');
    if (!selection || !snapshot.network) return;
    let difference = null, installedTitle = '';
    if (selection.kind === 'site' && $('[name=repeater-type]')) {
      const type = $('[name=repeater-type]').value;
      installedTitle = shortTypes[snapshot.design.repeaters[selection.id]?.type] ?? 'без повторителя';
      difference = (REPEATER_TYPES[type]?.cost ?? 0) - (REPEATER_TYPES[snapshot.design.repeaters[selection.id]?.type]?.cost ?? 0);
    } else if (selection.kind === 'edge' && $('[name=cable-type]')) {
      const edge = snapshot.level.edges.find(edge => edge.id === selection.id);
      installedTitle = snapshot.design.cables[selection.id] ?? 'standard';
      difference = fiberSpan({...edge, cable: $('[name=cable-type]').value}).cost - fiberSpan({...edge, cable: snapshot.design.cables[selection.id] ?? 'standard'}).cost;
    }
    if (difference === null) return;
    if (!note) { note = document.createElement('p'); note.dataset.purchase = ''; note.className = 'qst-muted'; $('[data-inspector]').append(note); }
    const remaining = snapshot.budget.remaining - difference;
    note.textContent = `Установлено: ${installedTitle}. ${difference >= 0 ? 'Доплата' : 'Возврат'} ${number(Math.abs(difference))} ед. ${remaining >= 0 ? `Останется ${number(remaining)} ед.` : `Не хватает ${number(-remaining)} ед. Выберите дешевле или демонтируйте другой узел.`}`;
  }
  function updateMemory() {
    if (selection?.kind === 'site') {
      const cells = memoryCells(snapshot, selection.id);
      $('[data-memory]').innerHTML = cells.map((cell, i) => `<span data-filled="${cell.filled}">Ячейка ${i + 1}: ${cell.filled ? `${cell.comparing ? 'сравнение' : 'занята'}, v ${percent(cell.visibility)}, ${number(cell.ageSeconds)} / ${number(cell.lifetimeSeconds)} с` : 'пуста'}</span>`).join('');
    }
  }
  function statistics() {
    const m = snapshot.metrics;
    text('[data-statistics]', m ? `Модельное время ${number(m.durationSeconds)} с · раундов ${number(m.rounds)} · исходных пар ${number(m.rawPairsGenerated)} · неудач swapping ${number(m.swapFailures)} · очисток ${number(m.purificationAttempts)} (отказов ${number(m.purificationFailures)})` : 'Постройте трассу для измерения сети.');
    $('[data-link-table]').innerHTML = snapshot.network ? `<table><caption>Физические сегменты между повторителями</caption><thead><tr><th>Сегмент</th><th>Длина, км</th><th>p попытки</th><th>Доля регистраций</th></tr></thead><tbody>${snapshot.network.links.map(link => `<tr><th>${link.id + 1}</th><td>${number(link.lengthKm)}</td><td>${percent(link.successProbability)}</td><td>${percent(m.segmentSuccessRates[link.id])}</td></tr>`).join('')}</tbody></table>` : '';
    $('[data-memory-table]').innerHTML = snapshot.network ? `<table><caption>Память в узлах</caption><thead><tr><th>Узел</th><th>Занято / ячеек</th><th>Минимальный v</th></tr></thead><tbody>${snapshot.level.nodes.map(node => {
      const cells = memoryCells(snapshot, node.id), filled = cells.filter(cell => cell.filled);
      return `<tr><th>${siteTitle(snapshot.level, node.id)}</th><td>${filled.length} / ${cells.length}</td><td>${filled.length ? percent(Math.min(...filled.map(cell => cell.visibility))) : '—'}</td></tr>`;
    }).join('')}</tbody></table>` : '';
    $('[data-log]').innerHTML = journal.map(item => `<li>${number(item.timeSeconds)} с · ${content.events[item.type]}${item.type === 'swapping' || item.type === 'purification' ? item.success ? ' · успех' : ' · отказ' : ''}${item.type === 'pair-complete' ? ` · F ${percent(item.fidelity)}` : ''}</li>`).join('');
  }
  function render({controls = false, events = []} = {}) {
    if (destroyed) return;
    const {level, metrics: m, network, running, assessment} = snapshot;
    text('[data-title]', level.title); text('[data-task]', level.task);
    text('[data-target-fidelity]', `F ≥ ${percent(level.targets.fidelity)}`);
    text('[data-target-rate]', `≥ ${number(level.targets.effectiveRateHz)} пар/с`);
    text('[data-target-pairs]', `≥ ${level.targets.minimumPairs} пар`);
    $('[data-level-select]').value = level.id;
    text('[data-network-progress]', !network ? 'Построение сети · выбор трассы' : !m.rounds ? 'Сеть подготовлена · начните измерение' : snapshot.simulation.pending ? 'Текущий цикл · доставка инструкции' : snapshot.simulation.lastPair?.timeSeconds === snapshot.simulation.timeSeconds ? 'Пара доставлена · цикл завершён' : `Текущий цикл · раунд ${number(m.rounds)}`);
    const resumed = snapshot.run?.status === 'paused', finished = snapshot.run?.status === 'completed';
    const measure = $('[name=runMode]').value === 'measurement';
    text('[data-run-help]', `Измерение завершается после ${level.targets.minimumPairs} доставленных пар либо по лимиту 60 секунд модели / 100 000 переходов. Непрерывное наблюдение останавливается вручную.`);
    const passed = assessment.passed, lastLevel = level.id === REPEATER_LEVELS.at(-1).id;
    text('[data-next-title]', running ? 'Наблюдайте за сетью' : !network ? 'Соедините два города' : passed ? 'Сеть выполняет требования' : finished ? 'Измерение завершено' : 'Испытайте построенную сеть');
    text('[data-next-help]', running ? snapshot.run?.kind === 'measurement' ? `Собираем ${level.targets.minimumPairs} пар. После измерения сеть остановится сама; при неудаче сработает лимит времени.` : 'Непрерывное наблюдение. Остановите сеть кнопкой «Приостановить», когда будет достаточно данных.' : !network ? level.hints[0] : passed ? 'Сравните другую установку или переходите к следующей задаче.' : `Измерьте сеть до ${level.targets.minimumPairs} пар или лимита времени. Для разбора одного события используйте «Один шаг».`);
    text('[data-action=primary]', running ? 'Приостановить сеть' : !network ? 'Выбрать трассу →' : passed && !lastLevel ? 'Следующий уровень →' : resumed ? snapshot.run.kind === 'continuous' ? 'Продолжить наблюдение →' : 'Продолжить измерение →' : measure ? finished ? 'Повторить измерение →' : 'Измерить сеть →' : 'Запустить наблюдение →');
    text('[data-budget]', `${number(snapshot.budget.remaining)} ед.`);
    text('[data-budget-detail]', `Потрачено ${number(snapshot.budget.spent)} из ${number(snapshot.budget.limit)} ед.`);
    $('[data-budget-meter]').max = snapshot.budget.limit; $('[data-budget-meter]').value = snapshot.budget.remaining;
    all('[data-metric]').forEach(node => { node.textContent = node.dataset.metric === 'meanFidelity' ? percent(m?.meanFidelity) : number(m?.[node.dataset.metric] ?? (['meanLatencySeconds'].includes(node.dataset.metric) ? null : 0)); });
    text('[data-map-length]', network ? `${number(network.lengthKm)} км` : 'Трасса не выбрана');
    text('[data-map-note]', snapshot.simulation?.lastPair ? `Последняя доставленная пара: F ${percent(snapshot.simulation.lastPair.fidelity)}${snapshot.simulation.lastPair.entangled ? ' · F > 0,5' : ' · свидетель не пройден'}` : network ? 'Выберите площадку для настройки повторителя' : `Продолжите путь из ${siteTitle(level, draft.at(-1))}`);
    text('[data-goal-state]', passed ? running ? 'Предварительно: пороги соблюдены' : 'Цель уровня выполнена' : !network ? 'Сначала выберите трассу' : m.pairsDelivered < level.targets.minimumPairs ? `Получено ${m.pairsDelivered} пар. Для оценки нужно минимум ${level.targets.minimumPairs}.` : `Выборка готова: ${m.pairsDelivered} пар (минимум ${level.targets.minimumPairs}).`);
    $('[data-goal-state]').classList.toggle('rpt-success', passed && !running);
    const statusKey = JSON.stringify([running, passed, assessment.reasons, assessment.diagnostics, snapshot.run?.stopReason]);
    if (statusKey !== lastStatusKey || !running || performance.now() - lastAnnouncement > 1500) {
      const reasons = [];
      if (network) {
        if (m.meanFidelity !== null && m.meanFidelity < level.targets.fidelity) reasons.push(`Точность ${percent(m.meanFidelity)} ниже порога ${percent(level.targets.fidelity)}.`);
        if (m.effectiveRateHz < level.targets.effectiveRateHz && m.pairsDelivered >= level.targets.minimumPairs) reasons.push(`Скорость ${number(m.effectiveRateHz)} пары/с ниже нужных ${number(level.targets.effectiveRateHz)}.`);
        if (m.memoryTimeouts) reasons.push(`Сбросов памяти: ${number(m.memoryTimeouts)}. ${content.failures['memory-expired'].text}`);
        else if (assessment.diagnostics.includes('fiber-loss')) reasons.push(content.failures['fiber-loss'].text);
      }
      const stopText = finished ? snapshot.run.stopReason === 'sample-complete' ? 'Измерение завершено: выборка собрана.' : snapshot.run.stopReason === 'time-limit' ? 'Измерение остановлено: достигнут лимит 60 секунд модели.' : 'Измерение остановлено: достигнут лимит числа переходов.' : '';
      text('[data-status]', !network ? 'Продолжите трассу кнопками в разделе ниже или нажатием на соседнюю площадку. Для первого знакомства можно собрать рабочий пример.' : passed ? running ? 'Пока пороги соблюдены. Измерение продолжается: оценка скорости и точности может измениться.' : `${stopText} Сеть прошла пороги точности, скорости и размера выборки.` : [stopText, ...reasons, m.pairsDelivered < level.targets.minimumPairs ? 'Данных пока недостаточно для оценки цели.' : 'Измените установку и сравните новое измерение.'].filter(Boolean).join(' '));
      lastAnnouncement = performance.now();
      lastStatusKey = statusKey;
    }
    $('[data-error]').hidden = !errorText; text('[data-error]', errorText);
    const lastEvent = events.findLast(item => item.type === 'memory-timeout') ?? events.at(-1);
    if (lastEvent) text('[data-event-note]', `${content.events[lastEvent.type]} · ${number(lastEvent.timeSeconds)} с модели`);
    else if (!m?.durationSeconds) text('[data-event-note]', 'Ожидание запуска');
    if (controls) {
      drawRoute(); inspector(); $('[data-hints]').innerHTML = level.hints.map(hint => `<li>${hint}</li>`).join('');
      const guide = content.walkthroughs[level.id];
      text('[data-walkthrough-title]', guide.title);
      text('[data-walkthrough-cost]', `Стоимость ${number(guide.cost)} из ${number(level.budget)} ед. Все участки — standard.`);
      $('[data-walkthrough-steps]').innerHTML = guide.steps.map(step => `<li>${step}</li>`).join('');
    }
    updateMemory();
    if (controls) purchasePreview();
    all('[data-edit], [data-add-site], [name=repeater-type], [name=cable-type]').forEach(node => { node.disabled = running; });
    $('[data-action=step]').disabled = !network || running;
    $('[data-action=reset]').disabled = !network;
    $('[data-action=route-back]').disabled = running || draft.length <= 1;
    if ($('[name=purification]')) $('[name=purification]').disabled = running || $('[name=repeater-type]').value !== 'advanced';
    if ($('[data-statistics-panel]').open || controls) statistics();
    if (scene) scene.update(snapshot, {draft, selection, events});
    if (syncUrl) { const url = new URL(location.href); url.searchParams.set('level', level.id); window.history.replaceState(null, '', url); }
  }
  function flush(controls = false) {
    clearTimeout(flushTimer); flushTimer = null;
    const events = pendingEvents; pendingEvents = [];
    render({controls, events});
  }
  function addSite(site) {
    if (!nextSites(snapshot.level, draft).some(candidate => candidate.id === site)) {
      errorText = 'Выберите соседний пункт в продолжение текущей трассы.'; return;
    }
    draft.push(site);
    if (site === snapshot.level.endpoints[1]) {
      try { experiment.setRoute(draft); } catch (error) { draft.pop(); throw error; }
      selection = {kind: 'site', id: draft[1]};
    }
    render({controls: true});
    ($('[data-route-choices] button') ?? $('[name=repeater-type]') ?? $('[data-action=primary]')).focus({preventScroll: true});
  }
  function select(next) {
    if (!snapshot.network && next.kind === 'site' && nextSites(snapshot.level, draft).some(site => site.id === next.id)) {
      addSite(next.id); return;
    }
    if (!snapshot.network && next.kind === 'edge') {
      const edge = snapshot.level.edges.find(edge => edge.id === next.id);
      const end = edge.from === draft.at(-1) ? edge.to : edge.to === draft.at(-1) ? edge.from : null;
      if (end && !draft.includes(end)) { addSite(end); return; }
    }
    selection = next; render({controls: true});
    ($('[name=repeater-type]') ?? $('[name=cable-type]'))?.focus({preventScroll: true});
  }
  function setLevel(nextId) {
    stop(); experiment.setLevel(nextId); draft = [snapshot.level.endpoints[0]]; selection = null; journal = []; pendingEvents = [];
    view = 'overview'; all('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    render({controls: true});
  }
  const unsubscribe = experiment.subscribe(event => {
    snapshot = event.snapshot;
    if (event.type === 'step') {
      const events = snapshot.simulation.events.filter(item => item.type !== 'segment-failure');
      pendingEvents.push(...events); pendingEvents = pendingEvents.slice(-128);
      journal.push(...events); journal = journal.slice(-48);
      if (flushTimer === null) flushTimer = setTimeout(() => flush(), 80);
    } else {
      if (event.type === 'reset' || event.type === 'design' || event.type === 'level') { journal = []; pendingEvents = []; }
      if (event.type === 'run-complete') scene?.pause();
      if (event.type === 'error') errorText = 'Симуляция приостановлена из-за ошибки. Сбросьте измерение и повторите запуск.';
      flush();
    }
  });
  host.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button || !host.contains(button)) return;
    perform(() => {
      if (button.dataset.view) {
        view = button.dataset.view; scene?.setView(view, {immediate: event.detail === 0});
        all('[data-view]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.view === view))); return;
      }
      if (button.dataset.addSite) { addSite(button.dataset.addSite); return; }
      if (button.dataset.selectSite) { select({kind: 'site', id: button.dataset.selectSite}); return; }
      if (button.dataset.selectEdge) { select({kind: 'edge', id: button.dataset.selectEdge}); return; }
      switch (button.dataset.action) {
        case 'primary':
          if (!snapshot.network) { $('[data-route-panel]').open = true; $('[data-route-choices] button')?.focus(); }
          else if (snapshot.running) { experiment.pause(); scene?.pause(); }
          else if (snapshot.assessment.passed && snapshot.level.id !== REPEATER_LEVELS.at(-1).id) setLevel(REPEATER_LEVELS[REPEATER_LEVELS.findIndex(level => level.id === snapshot.level.id) + 1].id);
          else launch({resume: snapshot.run?.status === 'paused'});
          break;
        case 'example': {
          stop(); const design = snapshot.level.suggestedDesign;
          draft = [...design.route]; selection = {kind: 'site', id: draft[1]};
          experiment.applyDesign(design); render({controls: true}); break;
        }
        case 'step': active(); experiment.step(); break;
        case 'reset': experiment.reset(); errorText = ''; scene?.pause(); break;
        case 'route-new': stop(); experiment.reset({keepDesign: false}); draft = [snapshot.level.endpoints[0]]; selection = null; render({controls: true}); break;
        case 'route-back': {
          const previous = [...draft]; stop(); experiment.reset({keepDesign: false}); draft = previous.slice(0, -1); selection = null; render({controls: true}); break;
        }
        case 'apply-site': {
          const type = $('[name=repeater-type]').value;
          if (type === 'none') { if (snapshot.design.repeaters[selection.id]) experiment.removeRepeater(selection.id); }
          else experiment.placeRepeater(selection.id, type, {purification: $('[name=purification]').checked});
          render({controls: true}); break;
        }
        case 'apply-cable': experiment.setCable(selection.id, $('[name=cable-type]').value); render({controls: true}); break;
      }
    });
  }, {signal: lifecycle.signal});
  host.addEventListener('change', event => {
    if (event.target.matches('[data-level-select]')) { perform(() => setLevel(event.target.value)); return; }
    if (event.target.name === 'repeater-type') {
      $('[name=purification]').disabled = event.target.value !== 'advanced';
      if (event.target.value !== 'advanced') $('[name=purification]').checked = false;
    }
    if (event.target.name === 'repeater-type' || event.target.name === 'cable-type') purchasePreview();
    if (event.target.name === 'runMode') perform(() => { stop(); experiment.reset(); });
    if (event.target.name === 'speed' && snapshot.running) perform(() => { experiment.pause(); launch({resume: true}); });
  }, {signal: lifecycle.signal});
  host.addEventListener('keydown', event => {
    if (event.key === 'Escape' && event.target.closest('.qst-views')) {
      view = 'overview'; scene?.setView(view, {immediate: true});
      all('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
      $('[data-view=overview]').focus();
    }
  }, {signal: lifecycle.signal});
  $('[data-statistics-panel]').addEventListener('toggle', () => { if (!destroyed && $('[data-statistics-panel]').open) statistics(); }, {signal: lifecycle.signal});
  document.addEventListener('visibilitychange', () => { if (document.hidden && snapshot.running) { experiment.pause(); scene?.pause(); } }, {signal: lifecycle.signal});
  experiment.init();
  try { scene = sceneFactory($('[data-scene]'), {onSelect: next => perform(() => select(next))}); }
  catch {
    fallback = '3D недоступно. Трасса, оборудование, расчёты и статистика доступны через элементы управления ниже.';
    const note = document.createElement('p'); note.className = 'qst-fallback'; note.textContent = fallback; $('[data-scene]').append(note);
    all('[data-view]').forEach(button => { button.disabled = true; });
  }
  render({controls: true});
  return {
    get snapshot() { return experiment.snapshot; },
    destroy() {
      if (destroyed) return;
      destroyed = true; clearTimeout(flushTimer); lifecycle.abort(); unsubscribe(); experiment.destroy(); scene?.destroy();
      scene = null; journal = []; pendingEvents = []; host.replaceChildren();
    }
  };
}
