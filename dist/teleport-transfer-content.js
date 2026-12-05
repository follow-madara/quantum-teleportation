export const stages = [
  {
    title: "Соберите установку",
    text: "Выберите ресурс и подключите классический канал. Исходное состояние неизвестно всем участникам и пользователю.",
  },
  {
    title: "Источник подготовил неизвестное состояние",
    text: "Кубит находится у Алисы. Его закрытая настройка доступна только симулятору и независимой проверке.",
  },
  {
    title: "Ресурс распределён",
    text: "У Алисы и Боба теперь по одному кубиту выбранной пары. Распределение происходит до измерения и не передаёт исходное состояние.",
  },
  {
    title: "Алиса выполнила измерение Белла",
    text: "CNOT и H, затем измерения двух кубитов дали случайные два бита. У Алисы не остаётся независимой копии произвольного исходного состояния.",
  },
  {
    title: "Классический канал",
    text: "Если биты доставлены, выберите коррекции сами: 00 — ничего, 01 — X, 10 — Z, 11 — X, затем Z. Можно намеренно ошибиться или пропустить коррекцию.",
  },
  {
    title: "Операции Боба выполнены",
    text: "Операции применены к его половине ресурса. Теперь независимая установка проверит результат — без раскрытия исходного состояния.",
  },
  {
    title: "Проверка завершена",
    text: "В сравнении использованы два независимо подготовленных входа с одинаковой скрытой настройкой источника и одна процедура проективной проверки.",
  },
];
export const template = `
<header><p>Quantum State Transfer · квантовый способ</p><h1>Передать состояние с помощью общего ресурса</h1><p>Подготовьте пару, получите биты Алисы и самостоятельно выберите коррекцию Боба.</p></header>
<div class="transfer-controls quantum-settings">
 <label>Источник пары <select data-role="resource"><option value="bell">Bell-пара с белым шумом</option><option value="mixed">Без запутанности: I/4</option><option value="classical">Без запутанности: смесь 00 и 11</option><option value="product">Источник пары отключён: локальные |00⟩</option></select></label>
 <label>Доля Bell-компоненты v <input data-role="quality" type="range" min="0" max="1" step="0.01" value="1"><output data-role="qualityValue">1</output></label>
 <label><input data-role="channel" type="checkbox" checked> Подключить классический канал</label>
 <label>Шум на кубите Боба <select data-role="noise"><option value="none">Нет</option><option value="phase">Дефазирование</option><option value="damping">Амплитудное затухание</option><option value="depolarizing">Деполяризация</option></select></label>
 <label data-role="strengthLabel" hidden>Сила p <input data-role="strength" type="range" min="0" max="1" step="0.01" value="0.25"><output data-role="strengthValue">0.25</output></label>
 <label>Режим <select data-role="mode"><option value="single">Ручное испытание</option><option value="series">Серия и сравнение</option></select></label>
 <label data-role="countLabel" hidden>Испытаний для каждого способа <select data-role="count"><option>30</option><option selected>100</option><option>300</option></select></label>
 <label data-role="policyLabel" hidden>Коррекции в серии <select data-role="policy"><option value="received">По доставленным битам</option><option value="fixed">Фиксированные переключатели X/Z</option></select></label>
 <label>Базис классического сравнения <select data-role="basis"><option>X</option><option>Y</option><option selected>Z</option></select></label>
</div>
<div class="quantum-apparatus" data-role="apparatus" data-stage="0">
 <div class="transfer-device quantum-source" data-device="source"><b>Источник состояния</b><span>Закрытая настройка · неизвестный кубит</span><strong data-role="source">Ожидает</strong><small>Подача только в модуль Алисы ↓</small></div>
 <div class="transfer-device quantum-pair" data-device="pair"><b>Источник пары</b><span data-role="resourceLabel"></span><strong data-role="pair">Пара не подготовлена</strong><small>Распределение двух кубитов до измерения: A₂ → Алисе, B → Бобу</small></div>
 <div class="transfer-device quantum-alice" data-device="alice"><b>Модуль Алисы · A₁ и A₂</b><div class="quantum-bell" data-device="bell"><span>Измеритель Белла</span><strong data-role="alice">Не выполнено</strong></div><small>Исходный кубит остаётся у Алисы и измеряется</small></div>
 <div class="quantum-channel" data-device="channel"><b>Классический канал →</b><strong data-role="packet">—</strong><span data-role="channelText">Два обычных бита</span></div>
 <div class="transfer-device quantum-bob" data-device="bob"><b>Модуль Боба · B</b><span data-role="bob">Половина пары ещё не получена</span><div class="quantum-gates"><label data-device="x"><input data-role="x" type="checkbox">Устройство X</label><label data-device="z"><input data-role="z" type="checkbox">Устройство Z</label></div><strong data-role="applied">Коррекция не выполнена</strong><small data-role="gateHint">Порядок операций: X, затем Z.</small></div>
 <div class="transfer-device quantum-verifier" data-device="verifier"><b>Независимая проверка</b><span>Закрытая настройка источника</span><strong data-role="check">—</strong><small>Один исход проверки не раскрывает состояние</small></div>
</div>
<section class="transfer-explanation" aria-live="polite" data-role="explanation"><p data-role="progress"></p><h2 data-role="title"></h2><p data-role="text"></p><p data-role="verdict"></p></section>
<div class="transfer-controls"><button data-role="next">Подготовить неизвестный кубит</button><button data-role="play" hidden>Запустить серию</button><button data-role="pause" hidden>Пауза</button><button data-role="reset">Сбросить установку</button></div>
<section><h2>Сравнение на одинаковом ансамбле</h2><p>Каждый столбец — одна скрытая настройка источника, по одному испытанию для каждого способа. ✓ — проективная проверка пройдена, × — не пройдена.</p><div class="quantum-comparison"><div class="quantum-row-labels"><span>Телепортация</span><span>Измерить и подготовить</span></div><div class="quantum-pairs" data-role="indicators" aria-label="Парные результаты двух стратегий"></div></div><p data-role="summary">Пока нет завершённых испытаний.</p><p>Классический канал включён или отключён для обеих стратегий. Шум и источник пары относятся к квантовому ресурсу. При отсутствии бита классический Боб готовит заранее выбранное +состояние своего базиса.</p></section>
<section class="transfer-lesson"><h2>Что изменил общий ресурс?</h2><p>Классическое измерение не раскрывает неизвестное состояние. Общая запутанная пара позволяет восстановить его на кубите Боба после измерения Алисы и подходящей коррекции. При идеальной паре правильная коррекция даёт fidelity 1 для любого чистого входа.</p><p>Копии не возникает: после измерения Белла у Алисы не остаётся независимой копии произвольного исходного состояния. Исходная частица не летит к Бобу — операции выполняются над его собственной половиной пары.</p><p>Запутанность не заменяет обычную связь. Пока результат Алисы недоступен, Боб описывает идеальную половину пары максимально смешанным состоянием. Только полученные обычные биты позволяют выбирать нужную коррекцию, поэтому сверхсветового сигнала нет.</p><p>Неправильная коррекция может случайно сохранить конкретное состояние — например, Z не меняет |0⟩. Отсутствие запутанности тоже не задаёт одну универсальную fidelity: важны сам ресурс, выбранные операции и вход.</p></section>
<details class="transfer-details"><summary>Физика, доступное состояние Боба и численные результаты</summary><p>Используется прежнее ядро матриц плотности в базисе |A₁ A₂ B⟩: CNOT(A₁,A₂), H(A₁), проективные измерения, затем X на B по младшему биту и Z по старшему. Вероятности четырёх ветвей вычисляются по правилу Борна; исход не фиксирован для демонстрации.</p><p>В выбранной ветви состояние Боба условно на результат Алисы. Без доступной записи его состояние — сумма условных матриц с их вероятностями. Для идеальной Bell-пары эта сумма I/2, даже после любой заранее выбранной X/Z-коррекции. Векторы и исходные углы в интерфейс не передаются.</p><p>При отключённом канале переключатели блокируются после измерения: выбор по подсмотренным битам сам был бы дополнительным классическим каналом. Для серии можно выбрать коррекции по доставленным битам или фиксированные X/Z; при недоставленных битах всегда используются заранее установленные переключатели.</p><p>Ресурсы: v|Φ⁺⟩⟨Φ⁺|+(1−v)I/4 (запутан при v&gt;1/3), I/4, (|00⟩⟨00|+|11⟩⟨11|)/2 или |00⟩⟨00|. Последние три разделимы. Шум применяется к B перед операциями Алисы, как в существующей модели. Качество v — доля Bell-компоненты, не мера запутанности.</p><p>Обе стратегии получают независимо подготовленные кубиты с одинаковой скрытой настройкой в каждой паре испытаний. Это повторная подготовка источником в симуляции, а не физическое клонирование неизвестного кубита. Для обоих выходов используется одна функция проверки: F=⟨ψ|ρ|ψ⟩=(1+r·s)/2, P(✓)=F; случайные исходы проверок независимы.</p><p>Средний классический предел 2/3 относится к равномерному ансамблю неизвестных чистых кубитов при работающей классической связи и отсутствии запутанного ресурса. Он не ограничивает каждое состояние отдельно и не гарантирует 2/3 успехов в конечной серии.</p><p data-role="diagnostic">Диагностика появится после операций Боба.</p><p data-role="numbers">Численные результаты появятся после проверки.</p></details>`;
export const resourceNames = {
  bell: "Bell-пара с белым шумом",
  mixed: "Полностью смешанная пара I/4",
  classical: "Классическая смесь 00 и 11",
  product: "Локальные |00⟩, без источника запутанности",
};
