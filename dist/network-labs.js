import {decimal, percent} from './experiment-shell.js';
import {chshWin, repetitionError} from './network.js';
import {
  photonPacket, interceptPhoton, receivePhoton, chshRound, interference,
  sampleFlips, repetitionSyndrome, decodeSyndrome, recoverRepetition, compareRepetition,
  cnotTarget, classicalCnotFidelity, evaluateRemoteCnot
} from './network-lab-physics.js';

const dash = '—';
const basisName = basis => ['Z', 'X'][basis];
const polarization = (basis, bit) => [['↕', '↔'], ['↗', '↘']][basis][bit];
const optionList = (choices, selected) => choices.map(([key, label]) =>
  `<option value="${key}" ${String(key) === String(selected) ? 'selected' : ''}>${label}</option>`).join('');
const field = (name, label, choices, selected, locked = false) =>
  `<label>${label}<select id="${name}" name="${name}" ${locked ? 'disabled' : ''}>${optionList(choices, selected)}</select></label>`;
const button = (label, name, disabled = false) =>
  `<button id="practice-${name}" type="button" data-action="${name}" ${disabled ? 'disabled' : ''}>${label}</button>`;
const metric = (label, value) => `<div><span>${label}</span><strong>${value}</strong></div>`;
const station = (name, symbol, text, active = false) =>
  `<div class="practice-station" data-active="${active}"><div class="practice-device" aria-hidden="true">${symbol}</div><strong>${name}</strong><span>${text}</span></div>`;
const links = (content, extra = '') => `<div class="practice-schematic ${extra}">${content}</div>`;

function renderLab(host, title, make) {
  host.innerHTML = `<div class="qst-layout practice">
    <section class="qst-guide" aria-labelledby="practice-title">
      <h2 id="practice-title">${title}</h2>
      <p class="qst-next-help" id="practice-help"></p>
      <div id="practice-fields"></div>
      <button id="practice-next" type="button" data-action="next" class="qst-primary" aria-describedby="practice-help"></button>
      <div id="practice-secondary" class="practice-secondary"></div>
    </section>
    <section class="qst-workbench practice-board" aria-label="Установка и результаты">
      <div id="practice-view"></div>
      <p id="practice-result" class="practice-result" role="status" aria-atomic="true"></p>
    </section>
  </div>`;
  const $ = id => host.querySelector('#practice-' + id);
  const {view, action, change} = make();
  function render() {
    const state = view();
    $('help').textContent = state.help;
    $('fields').innerHTML = state.fields ?? '';
    $('next').textContent = state.next;
    $('next').disabled = state.disabled ?? false;
    $('secondary').innerHTML = state.secondary ?? '';
    $('view').innerHTML = state.board;
    $('result').textContent = state.result ?? '';
  }
  // These listeners belong to this instance. Replacing the layout drops them.
  const layout = host.firstElementChild;
  layout.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target || target.disabled) return;
    action(target.dataset.action, target.dataset.index);
    render();
    const replacement = target.id && layout.querySelector('#' + target.id);
    (replacement && !replacement.disabled ? replacement : $('next')).focus({preventScroll:true});
  });
  layout.addEventListener('change', event => {
    const input = event.target;
    if (!input.name) return;
    change(input.name, input.value);
    render();
    const replacement = layout.querySelector('#' + input.id);
    if (replacement && !replacement.disabled) replacement.focus({preventScroll:true});
  });
  render();
}

function bb84() {
  let photons, resent, picked, basis, measurement, received;
  function reset() {
    photons = photonPacket(24);
    resent = new Map();
    picked = 0;
    basis = 0;
    measurement = null;
    received = null;
  }
  reset();
  const remaining = () => photons.map((_, i) => i).filter(i => !resent.has(i));
  return {
    change(name, value) {
      if (name === 'eve-basis') basis = Number(value);
    },
    action(name, index) {
      if (name === 'reset' || received && name === 'next') return reset();
      if (name === 'pick') {
        picked = Number(index);
      } else if (name === 'reveal') {
        received = photons.map((photon, i) => receivePhoton(photon, resent.get(i)));
      } else if (measurement) {
        resent.set(picked, measurement);
        measurement = null;
        picked = remaining()[0] ?? 0;
        if (!remaining().length) received = photons.map((photon, i) => receivePhoton(photon, resent.get(i)));
      } else {
        measurement = interceptPhoton(photons[picked], basis);
      }
    },
    view() {
      const kept = received?.filter(row => row.kept) ?? [];
      const errors = kept.filter(row => row.error).length;
      const number = picked + 1;
      const row = photons[picked];
      const channel = links(station('Алиса', received ? polarization(row.aliceBasis, row.bit) : '◇', received ? `Базис ${basisName(row.aliceBasis)}` : 'Посылает фотоны') +
        station('Ева', measurement ? polarization(measurement.basis, measurement.bit) : '◇', measurement ? `Бит ${measurement.bit} в базисе ${basisName(measurement.basis)}` : 'Точка перехвата', !received) +
        station('Боб', received ? polarization(row.bobBasis, received[picked].received) : '◇', received ? `Базис ${basisName(row.bobBasis)}` : 'Принимает фотоны'));
      const table = received ? `<table><caption>Сверка базисов и тестовых битов</caption>
        <thead><tr><th>Фотон</th><th>Алиса</th><th>Боб</th><th>Ева</th><th>Итог</th></tr></thead>
        <tbody>${received.map((item,i) => `<tr><td>${i+1}</td><td>${basisName(photons[i].aliceBasis)} · ${photons[i].bit}</td>
          <td>${basisName(photons[i].bobBasis)} · ${item.received}</td><td>${resent.has(i) ? basisName(resent.get(i).basis) : dash}</td>
          <td>${item.kept ? item.error ? 'Ошибка' : 'Совпало' : 'Отброшен'}</td></tr>`).join('')}</tbody></table>` : '';
      return {
        help: received ? 'Алиса и Боб сравнили базисы и открыли тестовые биты. Проверьте долю ошибок и повторите опыт с другой стратегией.'
          : measurement ? 'Измерение завершено. Отправьте Бобу фотон с поляризацией, которую получила Ева.'
            : 'Выберите номер фотона в канале и базис, в котором Ева попробует прочитать его бит.',
        fields: received ? '' : field('eve-basis', 'Базис Евы', [[0,'Z · вертикаль и горизонталь'],[1,'X · диагонали']], basis, Boolean(measurement)),
        next: received ? 'Новый пакет фотонов' : measurement ? 'Отправить фотон Бобу' : `Перехватить фотон № ${number}`,
        secondary: button('Сверить базисы', 'reveal', Boolean(received || measurement)) + button('Сбросить попытку', 'reset'),
        board: channel + `<div class="practice-photons" role="group" aria-label="Фотоны в канале">${photons.map((_, i) => {
          const sent = resent.has(i);
          const name = sent ? `Фотон ${i+1}, уже перехвачен` : `Фотон ${i+1}`;
          return `<button id="practice-photon-${i}" type="button" data-action="pick" data-index="${i}"
            aria-label="${name}" aria-pressed="${picked === i}" ${sent || measurement || received ? 'disabled' : ''}>${sent ? '✓' : i+1}</button>`;
        }).join('')}</div><div class="qst-metrics">${metric('Перехвачено', `${resent.size} / ${photons.length}`)}
          ${metric('Совпали базисы', received ? kept.length : dash)}${metric('Ошибки в совпавших', received ? errors : dash)}
          ${metric('QBER выборки', kept.length ? percent(errors / kept.length) : dash)}</div>${table}`,
        result: received ? kept.length ? `Обнаружено ${errors} ошибок среди ${kept.length} тестовых битов. Случайная выборка может не обнаружить каждый перехват.`
          : 'В этом пакете базисы не совпали. Начните новую попытку.'
          : measurement ? `Ева измерила фотон № ${number}. Исход ${measurement.bit}, базис ${basisName(measurement.basis)}.`
            : resent.size ? `Отправлено после перехвата: ${resent.size}. Продолжите или сверяйте базисы.` : 'Фотоны подготовлены. Базисы Алисы и Боба скрыты до сверки.'
      };
    }
  };
}

function chsh() {
  let strategy = [0,0,0,0], noise = 0, rounds = 0, classicalWins = 0, quantumWins = 0, last;
  function advance(count) {
    for (let i = 0; i < count; i++) {
      last = chshRound(strategy, noise / 100);
      classicalWins += Number(last.classicalWin);
      quantumWins += Number(last.quantumWin);
    }
    rounds += count;
  }
  return {
    change(name, value) {
      if (name === 'chsh-noise') noise = Number(value);
      else strategy[Number(name.at(-1))] = Number(value);
    },
    action(name) {
      if (name === 'reset') {
        rounds = classicalWins = quantumWins = 0;
        last = undefined;
      } else advance(name === 'series' ? 128 : 1);
    },
    view() {
      const classicalExact = strategy.reduce((wins, _, i) => {
        const x = Math.floor(i / 2), y = i % 2;
        return wins + Number((strategy[x] ^ strategy[y+2]) === x * y);
      }, 0) / 4;
      const room = (name, question, offset) => `<section class="practice-room">
        <h3>${name}</h3><p>Вопрос ${question} = ${last ? offset ? last.y : last.x : dash}</p>
        <div class="practice-room-fields">${[0,1].map((q) =>
          field('chsh-answer-' + (offset + q), `Ответ на ${question} = ${q}`, [[0,0],[1,1]], strategy[offset + q], rounds > 0)).join('')}</div>
        <p>Ответ стратегии: ${last ? last.classical[offset / 2] : dash} · квантовый: ${last ? last.quantum[offset / 2] : dash}</p></section>`;
      return {
        help: rounds ? 'Стратегии зафиксированы. Сравните доли побед на одних и тех же случайных вопросах или сбросьте серию.'
          : 'Задайте ответы Алисы и Боба в их комнатах. Для каждого раунда вопросы генерируются отдельно от ответов.',
        fields: field('chsh-noise', 'Белый шум ресурса', [[0,'Нет'],[15,'15 %'],[30,'30 %'],[60,'60 %'],[100,'100 %']], noise, rounds > 0),
        next: 'Провести раунд',
        secondary: button('Серия из 128 раундов', 'series') + button('Сбросить серию', 'reset', !rounds),
        board: `<div class="practice-rooms">${room('Комната Алисы','x',0)}${room('Комната Боба','y',2)}</div>
          <div class="qst-metrics">${metric('Раундов', rounds)}${metric('Локальная стратегия', rounds ? percent(classicalWins / rounds) : dash)}
          ${metric('Квантовая стратегия', rounds ? percent(quantumWins / rounds) : dash)}${metric('Классический предел', '75 %')}</div>`,
        result: `${last ? `В последнем раунде цель a ⊕ b = ${last.x * last.y}. Локальная стратегия: ${last.classicalWin ? 'победа' : 'проигрыш'}. Квантовая: ${last.quantumWin ? 'победа' : 'проигрыш'}. ` : ''}Средние по модели: ${percent(classicalExact)} и ${percent(chshWin(noise / 100))}. Результат конечной серии может отклоняться от этих значений.`
      };
    }
  };
}

function memory() {
  let phase = 0, probe = 0, time = 5, t2 = 1, step = 0;
  return {
    change(name, value) {
      if (name === 'memory-phase') phase = Number(value);
      else if (name === 'memory-probe') probe = Number(value);
      else if (name === 'memory-time') time = Number(value);
      else if (name === 'memory-coherence') t2 = Number(value);
    },
    action(name) {
      step = name === 'reset' || step === 3 ? 0 : step + 1;
    },
    view() {
      const stored = interference(time, t2, phase + probe);
      const other = interference(time, t2 === 1 ? 10 : 1, phase + probe);
      const initial = interference(0, t2, phase + probe);
      const state = step === 3 ? stored : initial;
      const fringe = (storage, label) => {
        const probeIndex = Math.round(((probe + 180) % 360) / 9);
        const bars = Array.from({length: 41}, (_, i) => {
          const x = (i - 20) * 9;
          return `<i data-probe="${i === probeIndex}" style="--level:${interference(storage, t2, phase + x).detector0}"></i>`;
        }).join('');
        return `<figure class="practice-fringe"><figcaption>${label}</figcaption><div aria-hidden="true">${bars}</div></figure>`;
      };
      return {
        help: ['Установите относительную фазу двух путей. Подготовьте состояние с равными вероятностями в обоих плечах.',
          'Поместите состояние в память. Выберите её тип и время хранения.',
          'Измените фазу анализатора и сведите пути на втором делителе. Посмотрите, как изменится сигнал детекторов.',
          'Изменяйте фазу анализатора, чтобы просканировать интерференционную картину. Для новой выдержки подготовьте состояние заново.'][step],
        fields: field('memory-phase','Фаза при подготовке', [[0,'0°'],[90,'90°'],[180,'180°'],[270,'270°']], phase, step > 0) +
          field('memory-coherence','Время когерентности T₂', [[1,'1 мс'],[10,'10 мс']], t2, step > 1) +
          field('memory-time','Время хранения', [[0,'0 мс'],[.5,'0,5 мс'],[1,'1 мс'],[5,'5 мс'],[10,'10 мс'],[20,'20 мс']], time, step > 1) +
          field('memory-probe','Фаза анализатора', [[0,'0°'],[90,'90°'],[180,'180°'],[270,'270°']], probe),
        next: ['Подготовить состояние','Сохранить в памяти','Свести пути и измерить','Начать новый опыт'][step],
        secondary: button('Сбросить', 'reset', step === 0),
        board: `<div class="practice-interferometer">
          ${station('Делитель','◇','Два равных пути', step === 1)}
          <div class="practice-arms"><div><strong>Верхнее плечо</strong><span>Фаза ${phase}°</span></div><div><strong>Нижнее плечо</strong><span>Память · T₂ = ${t2} мс</span></div></div>
          ${station('Делитель','◇','Анализатор', step === 3)}</div>
          <div class="practice-fringes">${fringe(0, 'D₀ до хранения')}${step === 3 ? fringe(time, 'D₀ после хранения') : ''}</div>
          <div class="qst-metrics">${metric('Детектор D₀', step === 3 ? percent(state.detector0) : dash)}
          ${metric('Детектор D₁', step === 3 ? percent(state.detector1) : dash)}
          ${metric('Видность', step === 3 ? percent(state.visibility) : dash)}
          ${metric(`Видность при T₂ = ${t2 === 1 ? 10 : 1} мс`, step === 3 ? percent(other.visibility) : dash)}</div>`,
        result: step === 3 ? `После ${decimal(time)} мс: видность ${percent(stored.visibility)}. Вероятности путей до сведения остаются 50/50, а контраст зависит от сохранённой фазы.`
          : step === 2 ? `Состояние выдержано ${decimal(time)} мс. Сведите плечи для проверки фазы.` : ''
      };
    }
  };
}

const logicalCodewords = {
  '0': '|000⟩', '1': '|111⟩', '+': '(|000⟩ + |111⟩) / √2', '−': '(|000⟩ − |111⟩) / √2'
};

function repetition() {
  let logical = '0', probability = 10, chosen = 0, step = 0, flips = [0,0,0], repaired, comparison;
  const trials = 512;
  return {
    change(name, value) {
      if (name === 'code-input') logical = value;
      else if (name === 'code-noise') probability = Number(value);
      else chosen = Number(value);
    },
    action(name) {
      if (name === 'reset' || step === 5) {
        step = chosen = 0;
        repaired = comparison = undefined;
      } else {
        if (step === 1) flips = sampleFlips(probability / 100);
        if (step === 3) repaired = recoverRepetition(flips, chosen);
        if (step === 4) comparison = compareRepetition(probability / 100, trials);
        step++;
      }
    },
    view() {
      const syndrome = repetitionSyndrome(flips);
      const suggested = decodeSyndrome(syndrome);
      const correct = repaired?.every(value => value === 0);
      return {
        help: ['Выберите логическое состояние. Код распределит его между тремя физическими кубитами.',
          'Каждый из трёх кубитов может получить независимый X-флип. Положение ошибки скрыто.',
          'Снимите два синдрома чётности. Они сравнивают соседние кубиты, не измеряя логическое состояние.',
          'Выберите коррекцию. Синдромы 10, 11 и 01 указывают на кубиты 1, 2 и 3 при одиночной ошибке.',
          'Сравните частоту ошибок без кода и с автоматическим исправлением большинства на одной серии.',
          'Сравните выборку с расчётными вероятностями. Попробуйте другой уровень шума.'][step],
        fields: field('code-input','Логическое состояние', [['0','|0⟩'],['1','|1⟩'],['+','|+⟩'],['−','|−⟩']], logical, step > 0) +
          field('code-noise','Вероятность X-ошибки', [[0,'0 %'],[10,'10 %'],[25,'25 %'],[50,'50 %'],[70,'70 %']], probability, step > 1) +
          (step === 3 ? field('code-correction','Применить X', [[0,'Ничего не менять'],[1,'Кубит 1'],[2,'Кубит 2'],[3,'Кубит 3']], chosen) : ''),
        next: ['Закодировать состояние','Пропустить через шум','Измерить чётность','Применить коррекцию',
          `Сравнить на ${trials} испытаниях`,'Новая попытка'][step],
        secondary: button('Сбросить', 'reset', !step),
        board: links([1,2,3].map(n => station(`Кубит ${n}`, String(n), step >= 4 && flips[n-1] ? 'Был X-флип' : step === 0 ? 'Ожидание' : 'Физический кубит', step === 4 && chosen === n)).join(''), 'practice-code') +
          `${step ? `<p class="practice-goal">Кодирование |${logical}⟩ → ${logicalCodewords[logical]}</p>` : ''}
          <div class="practice-syndromes"><div>Датчик Z₁Z₂ <strong>${step >= 3 ? syndrome[0] : dash}</strong></div><div>Датчик Z₂Z₃ <strong>${step >= 3 ? syndrome[1] : dash}</strong></div></div>
          <div class="qst-metrics">${metric('Логический вход', step ? `|${logical}⟩` : dash)}
          ${metric('Состояние кода', step >= 4 ? correct ? 'Восстановлен' : 'Есть ошибка' : dash)}
          ${metric('Без кода · выборка', comparison ? percent(comparison.physicalErrors/trials) : dash)}
          ${metric('С кодом · выборка', comparison ? percent(comparison.logicalErrors/trials) : dash)}</div>`,
        result: step === 5 ? `В среднем без кода ${percent(probability/100)}, с кодом ${percent(repetitionError(probability/100))}. Этот код исправляет одиночный X-флип. От Z-ошибки он не защищает.`
          : step === 4 ? `${correct ? 'Кодовое состояние восстановлено.' : 'После выбранной операции осталась ошибка.'} Синдром указывал ${suggested ? 'на кубит ' + suggested : 'на отсутствие одиночной ошибки'}.`
          : step === 3 ? `Получен синдром ${syndrome.join('')}. При двух X-флипах он может выглядеть как одиночная ошибка.`
          : step === 2 ? 'Шум применён. Его действие можно определить по чётности соседних кубитов.'
          : step === 1 ? 'Кодирование завершено. Примените шум.' : ''
      };
    }
  };
}

const cnotTasks = [
  {title:'Создать Bell-пару · |+⟩ и |0⟩', input:[Math.SQRT1_2,0,Math.SQRT1_2,0], goal:'Целевой результат (|00⟩ + |11⟩) / √2. Для него нужна когерентность между модулями.'},
  {title:'Перевернуть цель · |1⟩ и |0⟩', input:[0,0,1,0], goal:'Целевой результат |11⟩. На этом входе классическая инструкция даёт те же биты.'},
  {title:'Сохранить цель · |0⟩ и |1⟩', input:[0,1,0,0], goal:'Целевой результат |01⟩. Нулевой контроль оставляет цель без изменений.'}
];

const gateSteps = [
  {node:'Алиса', label:'CNOT(A,a), измерение a в Z', action:'Измерить у Алисы'},
  {node:'Алиса', label:'Передать m к Бобу и применить Xᵐ', action:'Отправить бит m'},
  {node:'Боб', label:'CNOT(b,B), измерение b в X', action:'Измерить у Боба'},
  {node:'Боб', label:'Передать n к Алисе и применить Zⁿ', action:'Отправить бит n'}
];

function gate() {
  let task = 0, noise = 0, hop = 1, coherenceMs = Infinity, node = 'Алиса', mode = 'remote';
  let step = 0, used = 0, pair = 0, notice = '', result;
  const storageTime = () => 2 * hop;
  const finished = () => mode === 'remote' ? step === 5 : step === 1;
  return {
    change(name, value) {
      if (name === 'gate-task') task = Number(value);
      else if (name === 'gate-noise') noise = Number(value);
      else if (name === 'gate-route') hop = Number(value);
      else if (name === 'gate-memory') coherenceMs = Number(value);
      else if (name === 'gate-node') node = value;
      else if (name === 'gate-mode') mode = value;
      notice = '';
    },
    action(name) {
      notice = '';
      if (name === 'reset' || finished()) {
        step = used = pair = 0;
        result = undefined;
        return;
      }
      if (mode === 'classical') {
        used = hop;
        step++;
        return;
      }
      if (step === 0) {
        result = evaluateRemoteCnot(cnotTasks[task].input, noise / 100, Math.random, {
          storageMs: storageTime(), coherenceMs
        });
        pair = 1;
        step++;
        return;
      }
      const operation = gateSteps[step - 1];
      if (node !== operation.node) {
        notice = `Для операции «${operation.label}» выберите модуль «${operation.node}».`;
        return;
      }
      if (step === 2 || step === 4) used += hop;
      step++;
    },
    view() {
      const {goal,input,title} = cnotTasks[task];
      const operation = gateSteps[step - 1];
      const complete = finished();
      const classical = classicalCnotFidelity(input);
      const command = operation && !complete;
      const output = complete ? mode === 'remote' ? result.sample.output : cnotTarget(input) : null;
      const probabilities = output?.map((amplitude, index) => {
        const state = index.toString(2).padStart(2,'0');
        return metric(`|${state}⟩`, percent(amplitude ** 2));
      }).join('');
      const scene = links(station('Процессор Алисы','A', node === 'Алиса' && command ? 'Выбран для операции' : 'Контроль A · интерфейс a', command && node === 'Алиса') +
        station(hop === 1 ? 'Прямой канал' : 'Релейный маршрут', '···', pair ? 'Bell-пара выдана' : 'Классическая связь') +
        station('Процессор Боба','B', node === 'Боб' && command ? 'Выбран для операции' : 'Цель B · интерфейс b', command && node === 'Боб'));
      return {
        help: complete ? 'Сравните точность и число передач. Для этой схемы можно сократить обмен до двух передач прямым маршрутом.'
          : mode === 'classical' ? 'Измерьте контроль в Z и отправьте Бобу бит, чтобы он условно перевернул цель.'
            : command ? `Распределите операцию между процессорами. Следующая операция: ${operation.label}.`
              : 'Выберите задачу, маршрут и способ работы. У каждого процессора есть один кубит данных и один интерфейсный кубит.',
        fields: complete ? `<p class="qst-muted">${title} · ${hop === 1 ? 'Прямой маршрут' : 'Через реле'}</p>` : field('gate-task','Задача', cnotTasks.map(({title},i) => [i,title]), task, step > 0) +
          field('gate-mode','Способ', [['remote','Удалённый CNOT с Bell-парой'],['classical','Измерение и обычная команда']], mode, step > 0) +
          field('gate-route','Маршрут сообщений', [[1,'Прямой · один участок'],[2,'Через реле · два участка']], hop, step > 0) +
          (mode === 'remote' ? field('gate-noise','Белый шум Bell-пары', [[0,'Нет'],[20,'20 %'],[50,'50 %']], noise, step > 0) +
            field('gate-memory','Когерентность памяти', [[Infinity,'Идеальная'],[10,'10 мс'],[1,'1 мс']], coherenceMs, step > 0) : '') +
          (command ? field('gate-node','Модуль операции', [['Алиса','Алиса'],['Боб','Боб']], node) : ''),
        next: complete ? 'Новый запуск' : mode === 'classical' ? 'Измерить и передать команду'
          : command ? operation.action : 'Подготовить Bell-пару',
        secondary: button('Сбросить запуск', 'reset', !step),
        board: scene + `<p class="practice-goal">${goal}</p>
          ${pair ? `<p class="practice-goal">Bell-пара хранится ${storageTime()} мс до подтверждения. Память: ${coherenceMs === Infinity ? 'идеальная' : 'T₂ = ' + coherenceMs + ' мс'}.</p>` : ''}
          <ol class="practice-gate-steps">${mode === 'remote' ? gateSteps.map(({node,label},i) => `<li ${command && i === step - 1 ? 'aria-current="step"' : ''}>
          ${step > i + 1 ? '✓ ' : ''}<strong>${node}</strong> · ${label}</li>`).join('') : '<li>Алиса измеряет A в Z</li><li>Боб применяет X по полученному биту</li>'}</ol>
          <div class="qst-metrics">${metric('Расход Bell-пар', pair)}${metric('Передач по участкам', used)}
          ${metric('Средняя точность', complete ? percent(mode === 'remote' ? result.meanFidelity : classical) : dash)}
          ${metric('Классическая схема', complete ? percent(classical) : dash)}</div>
          ${probabilities ? `<h3 class="practice-output-title">Вероятности исходов в базисе Z</h3><div class="qst-metrics">${probabilities}</div>` : ''}`,
        result: notice || (complete ? (mode === 'classical'
          ? 'Обычная команда передаёт значение измерения. Измерение убирает когерентность контроля.'
          : `Ветвь m=${result.sample.m}, n=${result.sample.n}. Точность ветви: ${percent(result.sample.fidelity)}. ${used === 2 ? 'Использован минимум передач для выбранного протокола.' : 'Через реле каждое сообщение занимает два участка.'}`)
          : step === 2 ? `Алиса получила m=${result.sample.m}.` : step === 4 ? `Боб получил n=${result.sample.n}.` : '')
      };
    }
  };
}

const labs = {
  bb84: ['Перехват фотонов BB84', bb84],
  chsh: ['Игра CHSH', chsh],
  memory: ['Проверка квантовой памяти', memory],
  correction: ['Исправление квантовой ошибки', repetition],
  gate: ['Удалённый CNOT', gate]
};

export function mountNetworkLab(id, host) {
  const lab = Object.hasOwn(labs, id) ? labs[id] : null;
  if (lab) renderLab(host, ...lab);
  else host.replaceChildren();
  return Boolean(lab);
}
