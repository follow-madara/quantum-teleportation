import {sampleCvRun, sampleStroke} from './cv-experiment.js';
import {paintDrawing, samplePlanet} from './cv-drawing.js';
import {cvContent} from './experiment-content.js';
import {decimal, integer, mountExperiment, percent} from './experiment-shell.js';

const $ = mountExperiment({
  current: 'cv-teleportation.html',
  content: cvContent,
  guide: `
    <h2 id="step-title">Подготовьте рисунок</h2>
    <p id="step-help" class="qst-next-help"></p>
    <div class="lab-range">
      <label for="db">Сжатие ресурса</label><output id="db-value" for="db"></output>
      <input id="db" type="range" min="0" max="15" step=".5" value="6">
    </div>
    <div class="lab-range">
      <label for="noise">Добавочная дисперсия</label><output id="noise-value" for="noise"></output>
      <input id="noise" type="range" min="0" max="1" step=".05" value="0">
    </div>
    <button class="qst-primary" type="button" id="experiment-action"><span id="action-label"></span><span aria-hidden="true">→</span></button>
    <div class="lab-tools">
      <button id="sample" type="button">Загрузить пример</button>
      <button id="clear" type="button">Очистить</button>
    </div>`,
  bench: `
    <div class="lab-titlebar"><h2>Оптическая установка</h2><span>Протокол Браунштейна — Кимбла</span></div>
    <div class="cv-bench" id="cv-bench" data-phase="ready">
      <figure class="cv-station">
        <figcaption><strong>Алиса</strong><span>Входной контур</span></figcaption>
        <canvas id="alice" width="600" height="600" role="img" aria-label="Холст Алисы. Для готового контура нажмите «Загрузить пример»."></canvas>
      </figure>
      <div class="cv-optics" aria-label="Оптическая схема">
        <div class="cv-source">Источник двух мод</div>
        <div class="cv-resource-line" aria-hidden="true"></div>
        <div class="cv-instruments">
          <div><i class="cv-optical-part" aria-hidden="true"></i><span>Измерение<br>x и p</span></div>
          <div><i class="cv-optical-part" aria-hidden="true"></i><span>Смещение<br>у Боба</span></div>
        </div>
        <div class="cv-message"><span>Классический сигнал</span></div>
      </div>
      <figure class="cv-station cv-output">
        <figcaption><strong>Боб</strong><span id="bob-caption">Ожидание</span></figcaption>
        <div class="lab-canvas-frame">
          <canvas id="bob" width="600" height="600" role="img" aria-label="Холст Боба"></canvas>
          <span id="bob-empty" class="lab-canvas-empty">Ожидает измерения</span>
        </div>
      </figure>
    </div>
    <div class="qst-scene-caption" id="protocol-status" role="status"></div>
    <div class="qst-metrics">
      <div><span>Когерентные моды</span><strong id="modes">0</strong></div>
      <div><span>Дисперсия шума на квадратуру</span><strong id="variance">—</strong></div>
      <div><span>Точность состояния F</span><strong id="fidelity">—</strong></div>
      <div><span>Смещение RMS, доля стороны</span><strong id="rms">—</strong></div>
    </div>`,
});

const alice = $('alice');
const bob = $('bob');
const skip = document.querySelector('.qst-skip');
let strokes = [];
let draft = [];
let pointer = null;
let phase = 'ready';
let run = null;

function drawAlice() {
  paintDrawing(alice, [...strokes, draft]);
}

function render() {
  const [title, help, action] = cvContent[phase];
  const waiting = phase === 'waiting';
  const complete = phase === 'complete';
  const caption = waiting ? 'До коррекции' : complete ? 'После коррекции' : 'Ожидание';
  $('cv-bench').dataset.phase = phase;
  $('step-title').textContent = title;
  $('step-help').textContent = help;
  $('action-label').textContent = action;
  $('experiment-action').disabled = pointer !== null || strokes.length === 0;
  skip.href = $('experiment-action').disabled ? '#sample' : '#experiment-action';
  $('clear').disabled = pointer !== null || strokes.length === 0;
  $('sample').disabled = pointer !== null;
  $('sample').classList.toggle('qst-primary', strokes.length === 0);
  $('experiment-action').classList.toggle('qst-primary', strokes.length > 0);
  $('fidelity').parentElement.dataset.emphasis = String(complete);
  const dbLabel = `${decimal(+$('db').value)} дБ`;
  const noiseLabel = decimal(+$('noise').value);
  $('db-value').value = dbLabel;
  $('noise-value').value = noiseLabel;
  $('db').setAttribute('aria-valuetext', dbLabel);
  $('noise').setAttribute('aria-valuetext', noiseLabel);
  $('bob-caption').textContent = caption;
  bob.setAttribute('aria-label', `Холст Боба. ${caption}`);
  $('bob-empty').hidden = phase !== 'ready';
  $('protocol-status').textContent = waiting ? 'Без сообщения Боб видит только тепловой шум.' :
    complete ? 'Сообщение доставлено. Боб скорректировал состояние.' :
    'Каждая точка рисунка кодируется в отдельной моде света.';
  $('modes').textContent = integer(strokes.reduce((total, stroke) => total + stroke.length, 0));
  $('variance').textContent = complete ? decimal(run.quadratureVariance) : '—';
  $('fidelity').textContent = complete ? percent(run.fidelity) : '—';
  $('rms').textContent = complete ? percent(run.rms) : '—';
  paintDrawing(bob, waiting ? [run.before] : run?.after ?? [], !waiting);
}

function resetResult() {
  phase = 'ready';
  run = null;
  render();
}

function pointAt(event) {
  const box = alice.getBoundingClientRect();
  const clamp = value => Math.max(0, Math.min(1, value));
  return {x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height)};
}

// Drawing uses pointer events. Suppress the native touch gesture only on the drawing surface.
alice.addEventListener('touchstart', event => event.preventDefault(), {passive: false});
alice.addEventListener('pointerdown', event => {
  if (pointer !== null || event.button !== 0) return;
  pointer = event.pointerId;
  alice.setPointerCapture(pointer);
  draft = [pointAt(event)];
  resetResult();
  drawAlice();
});
alice.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer) return;
  draft.push(pointAt(event));
  drawAlice();
});
function finishStroke(event) {
  if (event.pointerId !== pointer) return;
  if (event.type === 'pointerup') draft.push(pointAt(event));
  strokes.push(sampleStroke(draft));
  pointer = null;
  draft = [];
  drawAlice();
  render();
}
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  alice.addEventListener(name, finishStroke);
}

$('sample').addEventListener('click', () => {
  strokes = samplePlanet();
  drawAlice();
  resetResult();
});
$('clear').addEventListener('click', () => {
  strokes = [];
  drawAlice();
  resetResult();
  $('sample').focus();
});
for (const field of ['db', 'noise']) $(field).addEventListener('input', resetResult);
$('experiment-action').addEventListener('click', () => {
  if (phase === 'waiting') {
    phase = 'complete';
  } else {
    run = sampleCvRun(strokes, {
      db: +$('db').value,
      extraVariance: +$('noise').value,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
    });
    phase = 'waiting';
  }
  render();
});

render();
