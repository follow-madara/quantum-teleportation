const percentFormat = new Intl.NumberFormat('ru-RU', {style: 'percent', maximumFractionDigits: 1});
const integerFormat = new Intl.NumberFormat('ru-RU');
const decimalFormat = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});
export const percent = value => value == null ? '—' : percentFormat.format(value);
export const integer = value => integerFormat.format(value);
export const decimal = value => decimalFormat.format(value);

export const experimentPages = [
  ['quantum-state-transfer.html', 'Передача состояния'],
  ['quantum-repeaters.html', 'Квантовые повторители'],
  ['cv-teleportation.html', 'Телепортация изображения'],
  ['tomography.html', 'Квантовая томография'],
];

export function experimentHeader(current) {
  return `<header class="qst-header lab-header">
    <a href="./" class="qst-brand"><span class="lab-mark" aria-hidden="true">Q</span>Quantum State Transfer</a>
    <nav class="qst-experiment-nav" aria-label="Эксперименты">
      ${experimentPages.map(([href, label]) => href === current
        ? `<span aria-current="page">${label}</span>`
        : `<a href="${href}">${label}</a>`).join('')}
    </nav>
  </header>`;
}

export const legacySimulatorLink = '<a class="qst-legacy" href="bloch-simulator.html">Прежний симулятор со сферами Блоха</a>';

export function mountExperiment({current, content, guide, bench}) {
  document.querySelector('#experiment').innerHTML = `
    <a class="qst-skip" href="#experiment-action">К основному действию</a>
    ${experimentHeader(current)}
    <main>
      <div class="qst-heading"><h1>${content.title}</h1><p>${content.intro}</p></div>
      <div class="qst-layout">
        <section class="qst-guide" aria-label="Ход опыта">${guide}</section>
        <section class="qst-workbench lab-bench" aria-label="Лабораторная установка">${bench}</section>
      </div>
      <div class="qst-explore">
        <details class="qst-disclosure">
          <summary><span>Разобраться в физике</span><span aria-hidden="true">+</span></summary>
          <div class="qst-panel-body qst-education">${content.physics}</div>
        </details>
      </div>
    </main>
    <footer class="qst-footer">${legacySimulatorLink}</footer>`;
  return id => document.getElementById(id);
}
