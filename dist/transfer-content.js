export const stages = [
  {
    title: "Выберите измеритель",
    text: "Источник приготовит неизвестный кубит. Выберите, в каком базисе Алиса проведёт единственное измерение.",
  },
  {
    title: "Кубит поступил к Алисе",
    text: "Источник выбрал новое случайное состояние. Его направление скрыто от Алисы, Боба и вас.",
  },
  {
    title: "Получен один бит",
    text: "Измеритель дал 0 или 1. Одно измерение не раскрывает произвольное исходное состояние.",
  },
  {
    title: "Бит доставлен Бобу",
    text: "По обычному каналу передан только результат измерения. Базис заранее известен обеим установкам.",
  },
  {
    title: "Боб подготовил новый кубит",
    text: "Боб выбрал собственное состояние измерителя по полученному биту. Это новый кубит, а не перенесённый оригинал.",
  },
  {
    title: "Независимая проверка",
    text: "Установка проверки использует скрытую настройку источника. Даже успешная проверка не доказывает точного совпадения состояний.",
  },
];
export const template = `
<header><p>Quantum State Transfer · первый опыт</p><h1>Можно ли передать неизвестное состояние одним битом?</h1><p>Измерьте кубит, отправьте результат и попробуйте восстановить состояние на другой установке.</p></header>
<div class="transfer-controls"><label>Измеритель Алисы <select data-role="basis"><option>X</option><option>Y</option><option selected>Z</option></select></label><label>Режим <select data-role="mode"><option value="single">Одиночное испытание</option><option value="series">Серия испытаний</option></select></label><label data-role="countLabel" hidden>Испытаний <select data-role="count"><option>30</option><option selected>100</option><option>300</option></select></label></div>
<div class="transfer-apparatus" data-role="apparatus" data-stage="0" aria-label="Источник, измеритель Алисы, классический канал, установка Боба и проверка">
 <div class="transfer-device" data-device="source"><b>Источник</b><span>Скрытое состояние</span><strong data-role="source">?</strong></div>
 <div class="transfer-link transfer-quantum"><span>Кубит →</span><i data-role="qubit">●</i></div>
 <div class="transfer-device" data-device="alice"><b>Алиса</b><span data-role="aliceBasis">Измеритель Z</span><strong data-role="aliceBit">—</strong></div>
 <div class="transfer-link transfer-classical"><span>Классический канал →</span><strong data-role="packet">—</strong></div>
 <div class="transfer-device" data-device="bob"><b>Боб</b><span>Подготовка нового кубита</span><strong data-role="bob">—</strong></div>
 <div class="transfer-link"><span>→</span></div>
 <div class="transfer-device" data-device="verifier"><b>Проверка</b><span>Независимая установка</span><strong data-role="check">—</strong></div>
</div>
<section class="transfer-explanation" aria-live="polite" data-role="explanation"><p data-role="progress"></p><h2 data-role="title"></h2><p data-role="text"></p><p data-role="verdict"></p></section>
<div class="transfer-controls"><button data-role="next">Подать новый кубит</button><button data-role="play">Показать автоматически</button><button data-role="pause" hidden>Пауза</button><button data-role="reset">Сбросить</button></div>
<section><h2>Результаты проверок</h2><p>✓ — проверка пройдена, × — проверка не пройдена. Каждый индикатор относится к новому кубиту.</p><div class="transfer-indicators" data-role="indicators" aria-label="Последовательность проверок"></div><p data-role="summary" aria-live="polite">Пока нет завершённых испытаний.</p></section>
<section class="transfer-lesson"><h2>Почему одного бита недостаточно?</h2><p>Одно измерение даёт лишь один из двух результатов и в общем случае меняет состояние кубита. Разные исходные состояния могут дать тот же бит, поэтому Боб не знает, какое из них было подготовлено.</p><p>Для равномерно распределённых неизвестных чистых состояний одного кубита лучший способ «измерить и подготовить» без общего запутанного ресурса даёт среднюю fidelity 2/3. Выбранный здесь протокол достигает этого предела в среднем по ансамблю.</p><p>Это не точность каждого отдельного состояния. Для некоторых состояний восстановление идеально, для других — хуже. Доля успешных проверок в конечной серии случайна и не обязана равняться 2/3.</p></section>
<details class="transfer-details"><summary>Формулы, параметры и смысл проверки</summary><p>Источник равномерно выбирает z ∈ [−1, 1] и φ ∈ [0, 2π). Вектор Блоха r = (√(1−z²) cos φ, √(1−z²) sin φ, z) имеет единичную длину.</p><p>Для оси n выбранного базиса: P(0) = (1 + r·n)/2, P(1) = (1 − r·n)/2. Боб готовит s = n для бита 0 и s = −n для бита 1. Для чистых состояний F = (1 + r·s)/2.</p><p>При фиксированном r средняя по исходам fidelity равна (1 + (r·n)²)/2. На равномерной сфере ⟨(r·n)²⟩ = 1/3, поэтому ⟨F⟩ = 2/3 для X, Y и Z. Это также оптимальный средний предел для передачи одного экземпляра неизвестного чистого кубита методом measure-and-prepare при указанных условиях.</p><p>Проверка — проективное измерение { |ψ⟩⟨ψ|, I−|ψ⟩⟨ψ| } над новым кубитом Боба; вероятность пройти равна F. Проверяющий модуль знает настройку источника, но не передаёт её участникам. Совпадение F=1 означает одинаковые состояния; один результат ✓ этого не гарантирует.</p><p data-role="numbers">Численные результаты появятся после проверки.</p></details>`;
