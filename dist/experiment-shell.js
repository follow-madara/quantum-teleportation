const percentFormat = new Intl.NumberFormat('ru-RU', {style: 'percent', maximumFractionDigits: 1});
const integerFormat = new Intl.NumberFormat('ru-RU');
const decimalFormat = new Intl.NumberFormat('ru-RU', {maximumFractionDigits: 2});
export const percent = value => value == null ? '—' : percentFormat.format(value);
export const integer = value => integerFormat.format(value);
export const decimal = value => decimalFormat.format(value);

export function mountExperiment({current, content, guide, bench}) {
  const links = [
    ['quantum-state-transfer.html', 'Передача состояния'],
    ['cv-teleportation.html', 'Телепортация изображения'],
    ['tomography.html', 'Томография'],
  ];
  document.querySelector('#experiment').innerHTML = `
    <a class="qst-skip" href="#experiment-action">К основному действию</a>
    <header class="qst-header">
      <a href="quantum-state-transfer.html" class="qst-brand"><span aria-hidden="true">Q</span>Quantum State Transfer</a>
      <a href="./" class="qst-legacy">Симулятор со сферами Блоха</a>
    </header>
    <nav class="lab-nav" aria-label="Эксперименты">
      ${links.map(([href, label]) => `<a href="${href}" ${href === current ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
    </nav>
    <main>
      <div class="qst-heading"><h1>${content.title}</h1><p>${content.intro}</p></div>
      <div class="qst-layout">
        <section class="qst-guide">${guide}</section>
        <section class="qst-workbench lab-bench" aria-label="Лабораторная установка">${bench}</section>
      </div>
      <div class="qst-explore">
        <details class="qst-disclosure">
          <summary><span>Разобраться в физике</span><span aria-hidden="true">+</span></summary>
          <div class="qst-panel-body qst-education">${content.physics}</div>
        </details>
      </div>
    </main>`;
  return id => document.getElementById(id);
}
