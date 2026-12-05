export const stages = [
  {
    title: "Две пары, три модуля",
    text: "C и A₁ образуют одну Bell-пару, A₂ и B — другую. Подготовьте обе пары. Между удалёнными C и B пока нет запутанности.",
  },
  {
    title: "Две независимые пары готовы",
    text: "У A два кубита из разных пар. Измерьте A₁ и A₂ в базисе Белла, чтобы перенести квантовые корреляции к C и B.",
  },
  {
    title: "Измерение Белла выполнено",
    text: "Получены случайные два бита. В выбранной ветви C и B образуют одно из состояний Белла, но без записи измерения удалённым участникам доступна их смесь.",
  },
  {
    title: "Классическое сообщение",
    text: "По полученным битам выберите коррекцию B: 00 — ничего, 01 — X, 10 — Z, 11 — X, затем Z. При отключённом канале доступны только заранее выбранные операции.",
  },
  {
    title: "Коррекции применены",
    text: "Проверьте Bell fidelity относительно Φ⁺ и затем запустите совместные измерения на свежих приготовлениях системы.",
  },
  {
    title: "Сравните удалённые корреляции",
    text: "Для Φ⁺ в X и Z результаты совпадают, а в Y противоположны. Каждый участник по отдельности по-прежнему видит случайные биты.",
  },
];
export const situations = {
  before: "До протокола",
  unrecorded: "После измерения, без записи",
  completed: "После протокола с коррекцией",
};
export const template = `
<header><p>Quantum State Transfer · перенос запутанности</p><h1>Передать квантовые корреляции</h1><p>Две независимые Bell-пары, измерение в центральном модуле и проверка двух удалённых кубитов.</p></header>
<div class="transfer-controls"><label><input data-role="channel" type="checkbox" checked> Подключить классический канал A → B</label><button data-role="reset">Сбросить</button></div>
<div class="swapping-scene" data-role="apparatus" data-stage="0">
 <div class="swapping-pair-label">Исходная пара: C ↔ A₁</div><div class="swapping-pair-label">Исходная пара: A₂ ↔ B</div>
 <div class="transfer-device" data-device="C"><b>Модуль C</b><strong class="swapping-qubit">C</strong><span>Удалённый кубит</span><span data-role="localC">Локально — случайный бит</span></div>
 <div class="transfer-device" data-device="A"><b>Модуль A</b><div class="swapping-qubits"><strong class="swapping-qubit">A₁</strong><strong class="swapping-qubit">A₂</strong></div><div class="swapping-bell" data-device="bell"><span>Измеритель Белла</span><strong data-role="alice">Не выполнено</strong></div><span data-role="pairStatus">Пары не подготовлены</span></div>
 <div class="transfer-device" data-device="B"><b>Модуль B</b><strong class="swapping-qubit">B</strong><span>Удалённый кубит</span><div class="swapping-gates"><label><input data-role="x" type="checkbox">X</label><label><input data-role="z" type="checkbox">Z</label></div><span data-role="applied">Коррекция не выполнена</span></div>
 <div class="swapping-message" data-role="message">Классическая запись A → B: —</div>
 <div class="swapping-detector"><b>Детектор C</b><span>Один свежий кубит → один результат</span></div><div class="swapping-comparator">Сравнение записей после обычного обмена данными</div><div class="swapping-detector"><b>Детектор B</b><span>Один свежий кубит → один результат</span></div>
</div>
<section class="transfer-explanation" aria-live="polite"><p data-role="progress"></p><h2 data-role="title"></h2><p data-role="text"></p><p data-role="witness">Подготовьте систему для расчёта свидетеля.</p></section>
<div class="transfer-controls"><button data-role="next">Подготовить две Bell-пары</button><button data-role="pause" hidden>Пауза</button></div>
<section><h2>Проверка корреляций C и B</h2><div class="transfer-controls"><label>Ситуация <select data-role="situation"><option value="before">До протокола</option><option value="unrecorded" disabled>После измерения, без записи</option><option value="completed" disabled>После протокола с коррекцией</option></select></label><label>Базис C <select data-role="basisC"><option>X</option><option>Y</option><option selected>Z</option></select></label><label>Базис B <select data-role="basisB"><option>X</option><option>Y</option><option selected>Z</option></select></label><label>Свежих приготовлений <select data-role="count"><option>30</option><option selected>100</option><option>300</option></select></label><button data-role="start" disabled>Запустить совместные измерения</button></div>
<p>Каждое испытание начинает с двух новых пар. В режиме «после протокола» установка автоматически повторяет доставку новых случайных битов и нужную коррекцию; это доступно после правильного ручного прохождения протокола. В режиме без записи результат Белла не используется для коррекции.</p>
<p data-role="theory">Теоретические вероятности появятся после подготовки.</p><div data-role="results"></div></section>
<section class="transfer-lesson"><h2>Что именно было перенесено?</h2><p>Первоначально C был запутан с A₁. Телепортация A₁ на кубит B переносит также его квантовые корреляции с C. Ни C, ни B не перемещаются друг к другу и не взаимодействуют непосредственно.</p><p>Без результата центрального измерения удалённая пара описывается усреднённым состоянием I/4. Условные состояния в отдельных ветвях запутаны, но для выделения ветви и нужной коррекции обязательна классическая запись. Это не мгновенная передача сигнала.</p><h2>Одного совпадающего базиса недостаточно</h2><p>Классическая смесь (|00⟩⟨00| + |11⟩⟨11|)/2 тоже даёт полное совпадение в Z, хотя не запутана. Для Φ⁺ нужны также квантовые корреляции X и Y. Корректный свидетель: Bell fidelity F&gt;1/2 гарантирует запутанность. Если F≤1/2, этот свидетель её не выявил — это не доказательство отсутствия запутанности.</p><p>Показанный свидетель рассчитан из матрицы модели. Одна конечная серия в одном базисе не измеряет Bell fidelity и сама по себе не доказывает запутанность. В оценке по разным базисам нужно учитывать статистическую неопределённость.</p></section>
<details class="transfer-details"><summary>Модель, ветви и вероятности</summary><p>Порядок кубитов: |C A₁ A₂ B⟩. Начальное состояние |Φ⁺⟩CA₁ ⊗ |Φ⁺⟩A₂B; редуцированная матрица CB равна I/4. Ядро применяет CNOT(A₁,A₂), затем H(A₁) и проективные измерения A₁,A₂.</p><p>В каждой идеальной ветви вероятность 1/4. Младший бит задаёт X на B, старший — Z. При правильной коррекции ρCB=|Φ⁺⟩⟨Φ⁺| и F=1. Без записи ρCB=ΣₘpₘρCB|ₘ=I/4 и F=1/4.</p><p>Для собственных значений s,t ∈ {+1,−1}: P(s,t|a,b)=[1+s⟨σa⊗I⟩+t⟨I⊗σb⟩+st⟨σa⊗σb⟩]/4. Бит 0 означает +1, бит 1 — −1. У Φ⁺: ⟨XX⟩=1, ⟨YY⟩=−1, ⟨ZZ⟩=1; для разных осей совместные исходы равновероятны. Все локальные маргинальные вероятности равны 1/2.</p><p>Bell fidelity F=(1+⟨XX⟩−⟨YY⟩+⟨ZZ⟩)/4. Для разделимых состояний F≤1/2; W=I/2−|Φ⁺⟩⟨Φ⁺| — свидетель с отрицательным ожиданием при F&gt;1/2.</p><p data-role="branchDetails">Ветви ещё не вычислены.</p><p data-role="conditional">Условное состояние появится после измерения Белла.</p></details>`;
