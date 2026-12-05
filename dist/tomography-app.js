import {tomographyContent} from './experiment-content.js';
import {integer, mountExperiment, percent} from './experiment-shell.js';
import {createZExperiment} from './tomography-physics.js';
import {columns, createProbabilityMap, rows} from './tomography-source.js';

const $ = mountExperiment({
  current: 'tomography.html',
  content: tomographyContent,
  guide: `
    <h2>Запустите измерение</h2>
    <p class="qst-next-help">Каждый пиксель получает свою серию независимо подготовленных копий кубита.</p>
    <label class="qst-quick-basis" for="batch">Копий на пиксель за запуск
      <select id="batch">
        <option value="1">1</option><option value="8">8</option><option value="32">32</option>
        <option value="128">128</option><option value="512">512</option>
      </select>
    </label>
    <button class="qst-primary" type="button" id="experiment-action"><span>Измерить в базисе Z</span><span aria-hidden="true">→</span></button>
    <div class="lab-tools">
      <button type="button" id="reset">Сбросить измерения</button>
    </div>`,
  bench: `
    <div class="lab-titlebar"><h2>Карта вероятностей</h2><span>${columns} × ${rows} пикселей</span></div>
    <div class="tomo-bench">
      <div class="tomo-image">
        <div class="lab-canvas-frame tomo-frame" id="exposure" tabindex="0" role="group" aria-label="Карта пикселей" aria-describedby="pixel-help">
          <canvas id="plate" width="${columns}" height="${rows}" role="img" aria-label="Реконструкция вероятностей"></canvas>
          <span id="plate-empty" class="lab-canvas-empty">Ожидает первой серии</span>
          <span id="pixel-mark" aria-hidden="true" hidden></span>
        </div>
        <div class="tomo-scale" aria-label="Шкала вероятности от 0 до 100 процентов"><span>0%</span><i aria-hidden="true"></i><span>100%</span></div>
      </div>
      <aside class="tomo-inspector">
        <div class="tomo-inspector-head">
          <h3>Данные пикселя</h3><span id="pixel-coordinate"></span>
        </div>
        <p id="pixel-help" class="qst-muted">Укажите пиксель на карте или выберите его клавишами со стрелками.</p>
        <dl>
          <div><dt>Исход 0</dt><dd id="outcome-zero">—</dd></div>
          <div><dt>Исход 1</dt><dd id="outcome-one">—</dd></div>
          <div><dt>Оценка P(1)</dt><dd id="pixel-estimate">—</dd></div>
          <div id="reference-row" hidden><dt>Эталон P(1)</dt><dd id="pixel-reference">—</dd></div>
        </dl>
        <p id="pixel-announcement" class="qst-sr-only" role="status"></p>
        <button id="reference" type="button" aria-pressed="false">Показать эталон</button>
      </aside>
    </div>
    <div class="qst-scene-caption" id="exposure-status" role="status"></div>
    <div class="qst-metrics">
      <div><span>Копий на пиксель</span><strong id="copies">0</strong></div>
      <div><span>Всего измерений</span><strong id="total">0</strong></div>
      <div><span>Верхняя граница σ частоты</span><strong id="uncertainty">—</strong></div>
      <div><span>Базис</span><strong>Z</strong></div>
    </div>`,
});

const probabilities = createProbabilityMap();
const experiment = createZExperiment(probabilities);
const ctx = $('plate').getContext('2d');
const image = ctx.createImageData(columns, rows);
let showingReference = false;
let selectedX = Math.floor(columns / 2);
let selectedY = Math.floor(rows / 2);

function renderPixel() {
  const pixel = selectedY * columns + selectedX;
  const copies = experiment.copiesPerPixel;
  const ones = experiment.count(pixel);
  const estimate = percent(experiment.estimate(pixel));
  const truth = percent(probabilities[pixel]);
  $('pixel-coordinate').textContent = `${selectedX + 1}, ${selectedY + 1}`;
  $('outcome-zero').textContent = copies ? integer(copies - ones) : '—';
  $('outcome-one').textContent = copies ? integer(ones) : '—';
  $('pixel-estimate').textContent = estimate;
  $('pixel-reference').textContent = truth;
  $('reference-row').hidden = !showingReference;
  $('pixel-mark').hidden = !copies;
  $('pixel-mark').style.insetInlineStart = `${100 * selectedX / columns}%`;
  $('pixel-mark').style.insetBlockStart = `${100 * selectedY / rows}%`;
  $('pixel-mark').style.width = `${100 / columns}%`;
  $('pixel-mark').style.height = `${100 / rows}%`;
  $('pixel-announcement').textContent = copies ?
    `Пиксель ${selectedX + 1}, ${selectedY + 1}. Оценка ${estimate}.${showingReference ? ` Эталон ${truth}.` : ''}` : '';
}

function render(status) {
  const copies = experiment.copiesPerPixel;
  $('copies').textContent = integer(copies);
  $('total').textContent = integer(copies * probabilities.length);
  $('uncertainty').textContent = percent(experiment.maxStandardError);
  $('reference').disabled = copies === 0;
  $('reference').setAttribute('aria-pressed', showingReference);
  $('reset').disabled = copies === 0;
  $('plate-empty').hidden = copies > 0;
  $('plate').setAttribute('aria-label', showingReference ? 'Эталон вероятностей' : 'Реконструкция вероятностей');
  $('exposure-status').textContent = status;

  if (copies) {
    for (let pixel = 0; pixel < probabilities.length; pixel += 1) {
      const p = showingReference ? probabilities[pixel] : experiment.estimate(pixel);
      const offset = pixel * 4;
      image.data[offset] = 15 + 217 * p;
      image.data[offset + 1] = 22 + 217 * p;
      image.data[offset + 2] = 22 + 205 * p;
      image.data[offset + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  } else {
    ctx.clearRect(0, 0, columns, rows);
  }
  renderPixel();
}

$('experiment-action').addEventListener('click', () => {
  experiment.measure(+$('batch').value);
  showingReference = false;
  render(`Серия завершена. Копий на пиксель: ${integer(experiment.copiesPerPixel)}.`);
});
$('reset').addEventListener('click', () => {
  experiment.reset();
  showingReference = false;
  render('Результаты измерений сброшены.');
  $('experiment-action').focus();
});
$('reference').addEventListener('click', () => {
  showingReference = !showingReference;
  render(showingReference ? 'Показаны вероятности, заданные источником.' : 'Показаны частоты исхода 1 из накопленных измерений.');
});
$('exposure').addEventListener('click', event => {
  const box = event.currentTarget.getBoundingClientRect();
  selectedX = Math.max(0, Math.min(columns - 1, Math.floor((event.clientX - box.left) * columns / box.width)));
  selectedY = Math.max(0, Math.min(rows - 1, Math.floor((event.clientY - box.top) * rows / box.height)));
  renderPixel();
});
$('exposure').addEventListener('keydown', event => {
  const moves = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  selectedX = Math.max(0, Math.min(columns - 1, selectedX + move[0]));
  selectedY = Math.max(0, Math.min(rows - 1, selectedY + move[1]));
  renderPixel();
});
render('У каждого пикселя своя вероятность исхода 1.');
