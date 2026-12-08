# Обновлённый интерфейс лаборатории

## Практические опыты на стенде

Сравнение с состоянием стенда на коммите `90ee525`. В старой версии были графики и таблицы. Теперь каждый из пяти сценариев можно пройти пошагово. Графики доступны в раскрываемом разделе под установкой. Снимки результатов сделаны в Chromium с воспроизводимой случайной выборкой.

| Опыт и маршрут | Состояние | Десктоп, 1440 × 1000 | Телефон, 390 × 844 |
| --- | --- | --- | --- |
| BB84 · `/network.html#bb84` | Сверка базисов и доля ошибок после ручного перехвата | [До](network-labs/bb84-desktop-before.png) · [После](network-labs/bb84-desktop.png) | [До](network-labs/bb84-mobile-before.png) · [После](network-labs/bb84-mobile.png) |
| CHSH · `/network.html#chsh` | Сравнение двух стратегий на 129 раундах | [До](network-labs/chsh-desktop-before.png) · [После](network-labs/chsh-desktop.png) | [До](network-labs/chsh-mobile-before.png) · [После](network-labs/chsh-mobile.png) |
| Квантовая память · `/network.html#memory` | Интерференция до хранения и после выдержки 5 мс | [До](network-labs/memory-desktop-before.png) · [После](network-labs/memory-desktop.png) | [До](network-labs/memory-mobile-before.png) · [После](network-labs/memory-mobile.png) |
| Коррекция ошибок · `/network.html#correction` | Синдром, исправление и сравнение 512 испытаний | [До](network-labs/correction-desktop-before.png) · [После](network-labs/correction-desktop.png) | [До](network-labs/correction-mobile-before.png) · [После](network-labs/correction-mobile.png) |
| Remote CNOT · `/network.html#gate` | Доставка двух битов и сравнение с классической командой | [До](network-labs/gate-desktop-before.png) · [После](network-labs/gate-desktop.png) | [До](network-labs/gate-mobile-before.png) · [После](network-labs/gate-mobile.png) |

## Актуальные маршруты лаборатории

Главная и четыре основных эксперимента используют общую навигацию.
Стенд квантовой сети открывается с главной и из раздела повторителей.
Снимки показывают исходное состояние каждого экрана, скруглённый стык линий у панели действий и ссылки внизу страницы.

| Экран и маршрут | Десктоп, 1440 × 1000 | Телефон, 390 × 844 |
| --- | --- | --- |
| Главная · `/` | [До](current-nav/home-desktop-before.png) · [После](current-nav/home-desktop-after.png) | [До](current-nav/home-mobile-before.png) · [После](current-nav/home-mobile-after.png) |
| Передача состояния · `/quantum-state-transfer.html?stage=3` | [До](current-nav/transfer-desktop-before.png) · [После](current-nav/transfer-desktop-after.png) | [До](current-nav/transfer-mobile-before.png) · [После](current-nav/transfer-mobile-after.png) |
| Повторители · `/quantum-repeaters.html` | [До](current-nav/repeaters-desktop-before.png) · [После](current-nav/repeaters-desktop-after.png) | [До](current-nav/repeaters-mobile-before.png) · [После](current-nav/repeaters-mobile-after.png) |
| Телепортация изображения · `/cv-teleportation.html` | [До](current-nav/image-desktop-before.png) · [После](current-nav/image-desktop-after.png) | [До](current-nav/image-mobile-before.png) · [После](current-nav/image-mobile-after.png) |
| Томография · `/tomography.html` | [До](current-nav/tomography-desktop-before.png) · [После](current-nav/tomography-desktop-after.png) | [До](current-nav/tomography-mobile-before.png) · [После](current-nav/tomography-mobile-after.png) |
| Стенд квантовой сети · `/network.html` | [До](current-nav/network-desktop-before.png) · [После](current-nav/network-desktop-after.png) | [До](current-nav/network-mobile-before.png) · [После](current-nav/network-mobile-after.png) |

[Скруглённый стык у панели повторителей крупным планом](current-nav/repeaters-rounded-corner.png).

Ниже сохранены снимки предыдущих версий. Упоминания симулятора Блоха и режима SVG
относятся к историческим снимкам.

## Стыки линий, шаги протокола и меню

Сравнение с `main` на коммите `5cae314`. Вертикальная линия колонки
стыкуется с верхним разделителем, линии шагов проходят через центры
маркеров, галочки выровнены в кружках. Для экранов с выпадающими списками
исходный снимок показывает закрытое поле, итоговый — раскрытое меню Chromium.

| Экран и маршрут | Состояние | Десктоп, 1440 × 1000 | Телефон, 390 × 844 |
| --- | --- | --- | --- |
| Главная · `/` | Первые два шага пройдены, активна отправка | [До](lab-polish/home-desktop-before.png) · [После](lab-polish/home-desktop-after.png) | [До](lab-polish/home-mobile-before.png) · [После](lab-polish/home-mobile-after.png) |
| Повторители · `/quantum-repeaters.html` | Первый уровень, меню выбора уровня | [До](lab-polish/repeaters-desktop-before.png) · [После](lab-polish/repeaters-desktop-after.png) | [До](lab-polish/repeaters-mobile-before.png) · [После](lab-polish/repeaters-mobile-after.png) |
| Передача состояния · `/quantum-state-transfer.html?stage=3` | Меню выбора сценария | [До](lab-polish/transfer-desktop-before.png) · [После](lab-polish/transfer-desktop-after.png) | [До](lab-polish/transfer-mobile-before.png) · [После](lab-polish/transfer-mobile-after.png) |
| Томография · `/tomography.html` | Меню выбора картинки | [До](lab-polish/tomography-desktop-before.png) · [После](lab-polish/tomography-desktop-after.png) | [До](lab-polish/tomography-mobile-before.png) · [После](lab-polish/tomography-mobile-after.png) |
| Симулятор Блоха · `/bloch-simulator.html` | Меню скорости воспроизведения | [До](lab-polish/bloch-desktop-before.png) · [После](lab-polish/bloch-desktop-after.png) | [До](lab-polish/bloch-mobile-before.png) · [После](lab-polish/bloch-mobile-after.png) |
| Телепортация изображения · `/cv-teleportation.html` | Стык линии колонки с разделителем | [До](lab-polish/image-desktop-before.png) · [После](lab-polish/image-desktop-after.png) | [До](lab-polish/image-mobile-before.png) · [После](lab-polish/image-mobile-after.png) |
| Стенд квантовой сети · `/network.html` | Стык линии колонки с разделителем | [До](lab-polish/network-desktop-before.png) · [После](lab-polish/network-desktop-after.png) | [До](lab-polish/network-mobile-before.png) · [После](lab-polish/network-mobile-after.png) |

## Единый дизайн лаборатории

Сравнение с `test/changelog-monochrome` на коммите `ce6f4e7`. Референс
[Linear Changelog](https://linear.app/changelog) изучен по настольным и
мобильным снимкам пользователя. На широком экране действие идёт слева от
установки, на телефоне оно предшествует ей. Тонкая линия под текущим
пунктом меню и светлый край актуального результата показывают, где
пользователь находится и куда смотреть после шага.

| Экран и маршрут | Состояние | Десктоп, 1440 × 1120 | Телефон, 390 × 844 |
| --- | --- | --- | --- |
| Главная · `/` | Проверка состояния Боба | [До](lab-redesign/home-before-desktop-result.png) · [После](lab-redesign/home-after-desktop-result.png) | [До](lab-redesign/home-before-mobile-result.png) · [После](lab-redesign/home-after-mobile-result.png) |
| Передача состояния · `/quantum-state-transfer.html?stage=4` | Завершён перенос запутанности | [До](lab-redesign/transfer-before-desktop-result.png) · [После](lab-redesign/transfer-after-desktop-result.png) | [До](lab-redesign/transfer-before-mobile-result.png) · [После](lab-redesign/transfer-after-mobile-result.png) |
| Повторители · `/quantum-repeaters.html?level=terrain` | Горный уровень после доставки 30 пар | [До](lab-redesign/repeaters-before-desktop-result.png) · [После](lab-redesign/repeaters-after-desktop-result.png) | [До](lab-redesign/repeaters-before-mobile-result.png) · [После](lab-redesign/repeaters-after-mobile-result.png) |
| Телепортация изображения · `/cv-teleportation.html` | Контуры после доставки сообщения | [До](lab-redesign/image-before-desktop-result.png) · [После](lab-redesign/image-after-desktop-result.png) | [До](lab-redesign/image-before-mobile-result.png) · [После](lab-redesign/image-after-mobile-result.png) |
| Томография · `/tomography.html` | Карта после 128 измерений на пиксель | [До](lab-redesign/tomography-before-desktop-result.png) · [После](lab-redesign/tomography-after-desktop-result.png) | [До](lab-redesign/tomography-before-mobile-result.png) · [После](lab-redesign/tomography-after-mobile-result.png) |
| Симулятор Блоха · `/bloch-simulator.html` | Конец демонстрации, сравнение состояний | [До](lab-redesign/bloch-before-desktop-result.png) · [После](lab-redesign/bloch-after-desktop-result.png) | [До](lab-redesign/bloch-before-mobile-result.png) · [После](lab-redesign/bloch-after-mobile-result.png) |
| Режим SVG · `/teleportation.html` | Импорт контура, результат Боба и график | [До](lab-redesign/legacy-cv-before-desktop-result.png) · [После](lab-redesign/legacy-cv-after-desktop-result.png) | [До](lab-redesign/legacy-cv-before-mobile-result.png) · [После](lab-redesign/legacy-cv-after-mobile-result.png) |
| Стенд квантовой сети · `/network.html` | Томография после увеличения числа копий | [До](lab-redesign/network-before-desktop-result.png) · [После](lab-redesign/network-after-desktop-result.png) | [До](lab-redesign/network-before-mobile-result.png) · [После](lab-redesign/network-after-mobile-result.png) |

| Начальное состояние | Десктоп, 1440 × 1120 | Телефон, 390 × 844 |
| --- | --- | --- |
| Главная | [До](lab-redesign/home-before-desktop-start.png) · [После](lab-redesign/home-after-desktop-start.png) | [До](lab-redesign/home-before-mobile-start.png) · [После](lab-redesign/home-after-mobile-start.png) |
| Передача состояния | [До](lab-redesign/transfer-before-desktop-start.png) · [После](lab-redesign/transfer-after-desktop-start.png) | [До](lab-redesign/transfer-before-mobile-start.png) · [После](lab-redesign/transfer-after-mobile-start.png) |
| Повторители | [До](lab-redesign/repeaters-before-desktop-start.png) · [После](lab-redesign/repeaters-after-desktop-start.png) | [До](lab-redesign/repeaters-before-mobile-start.png) · [После](lab-redesign/repeaters-after-mobile-start.png) |
| Телепортация изображения | [До](lab-redesign/image-before-desktop-start.png) · [После](lab-redesign/image-after-desktop-start.png) | [До](lab-redesign/image-before-mobile-start.png) · [После](lab-redesign/image-after-mobile-start.png) |
| Томография | [До](lab-redesign/tomography-before-desktop-start.png) · [После](lab-redesign/tomography-after-desktop-start.png) | [До](lab-redesign/tomography-before-mobile-start.png) · [После](lab-redesign/tomography-after-mobile-start.png) |
| Симулятор Блоха | [До](lab-redesign/bloch-before-desktop-start.png) · [После](lab-redesign/bloch-after-desktop-start.png) | [До](lab-redesign/bloch-before-mobile-start.png) · [После](lab-redesign/bloch-after-mobile-start.png) |
| Стенд квантовой сети | [До](lab-redesign/network-before-desktop-start.png) · [После](lab-redesign/network-after-desktop-start.png) | [До](lab-redesign/network-before-mobile-start.png) · [После](lab-redesign/network-after-mobile-start.png) |

На главной сравнили три компоновки показателей после прохождения протокола.
При ширине 1440 px строка занимает 78 px по высоте, сетка 2 × 2 — 156 px,
вертикальный список — 219 px. Оставили строку на широких экранах и сетку
2 × 2 на телефоне, где длинные подписи делят ширину пополам.

Снимки сделаны в Chromium с работающими моделями. В случайных опытах
числа и ветви на снимках могут различаться между запусками. Штатные
проверки прошли, включая 76 тестов из `npm test` и четыре браузерных набора.
Режимы Блоха и SVG и семь сценариев сетевого стенда дополнительно
проверены на ширинах 1440, 390 и 320 px.

## Проверка Unslop Anything

На узком экране подписи пяти шагов помещаются в два ряда. В эксперименте
«Передача состояния» сообщение об ошибке видно рядом с числом попыток,
а ползунки шума легче задеть пальцем.

| Маршрут и состояние | Снимки |
| --- | --- |
| `/`, подготовка системы, 320 × 844 | [До](unslop-home-320-before.png) · [После](unslop-home-320.png) |
| `/`, подготовка системы | [1440 × 900](unslop-home-desktop.png) · [390 × 844](unslop-home-mobile.png) |
| `/quantum-state-transfer.html?stage=3`, введено 0 попыток | [До, 390 × 844](unslop-series-before-mobile.png) · [После, 390 × 844](unslop-series-mobile.png) · [После, 1440 × 900](unslop-series-desktop.png) |
| `/quantum-state-transfer.html?stage=3`, открыты параметры шума | [390 × 844](unslop-noise-mobile.png) |

## Монохромный вариант по референсу Linear Changelog

Графитовые поверхности, компактные заголовки и светлый контур основного действия
переносят визуальный акцент на установку. Состояние приборов читается по светлоте
и подписям. Сплошная линия показывает корреляции, пунктирная — классическую связь.

| Маршрут и состояние | Десктоп, 1440 × 1120 | Телефон, 390 × 844 |
| --- | --- | --- |
| `/`, подготовка системы | [Десктоп](changelog-home-desktop.png) | [Телефон](changelog-home-mobile.png) |
| `/`, после измерения Алисы | [Десктоп](changelog-home-measured-desktop.png) | [Телефон](changelog-home-measured-mobile.png) |
| `/`, проверка восстановленного состояния | [Десктоп](changelog-home-result.png) | |
| `/quantum-state-transfer.html?stage=4`, перенос запутанности | [Десктоп](changelog-transfer-desktop.png) | [Телефон](changelog-transfer-mobile.png) |
| `/quantum-repeaters.html?level=terrain`, готовая трасса | [Десктоп](changelog-repeaters-desktop.png) | [Телефон](changelog-repeaters-mobile.png) |
| `/cv-teleportation.html`, изображение после отправки | [Десктоп](changelog-image-desktop.png) | [Телефон](changelog-image-mobile.png) |
| `/tomography.html`, после накопления 128 копий на пиксель | [Десктоп](changelog-tomography-desktop.png) | [Телефон](changelog-tomography-mobile.png) |
| `/bloch-simulator.html`, первый опыт | [Десктоп](changelog-bloch-desktop.png) | [Телефон](changelog-bloch-mobile.png) |
| `/teleportation.html`, режим кубитов | [Десктоп](changelog-legacy-qubits-desktop.png) | [Телефон](changelog-legacy-qubits-mobile.png) |
| `/teleportation.html`, режим CV с графиком | [Десктоп](changelog-legacy-cv-desktop.png) | |
| `/network.html`, график томографии | [Десктоп](changelog-network-desktop.png) | |

[Главная до обновления на десктопе](design-test-home-desktop.png) ·
[Главная до обновления на телефоне](design-test-home-mobile.png)

## Черновик 3D Craft

Локальная ветка `feat/linear-3d-craft` основана на свежем `main`. Для подготовки
перенесены два готовых коммита графитового дизайна из тестовой ветки. Снимки ниже
показывают последующую доработку приборов и ландшафта.

| Экран | Десктоп | Мобильная версия |
| --- | --- | --- |
| Главная, новая система до измерения | [1440×1120](design-test-home-desktop.png) | [390×844](design-test-home-mobile.png) |
| Передача состояния, перенос запутанности | [1440×1120](design-test-transfer-desktop.png) | [390×844](design-test-transfer-mobile.png) |
| Повторители, обход горного уровня с продвинутыми узлами | [1440×1120](design-test-repeaters-desktop.png) | [390×844](design-test-repeaters-mobile.png) |
| Сеть в непрерывной работе | [Ландшафт и статистика](repeaters-network-running-desktop.png) | [Память и результаты](repeaters-network-mobile.png) |
| Прежний симулятор со сферами Блоха | [1440×1120](design-test-bloch-desktop.png) | [390×844](design-test-bloch-mobile.png) |

Матовые подиумы, апертуры, фаски, студийное освещение, затухающий фон, ядро и ореол
квантовых связей заменяют прежний каркас. Модель повторителей получила террасы,
изолинии, архитектурные хабы и углублённую реку. Подписи используют прозрачную
подложку с blur. Все изображения сняты в Chromium с действующими контроллерами.

Проверки запускаются стандартными командами `npm test`, `test:design`,
`test:navigation`, `test:usability`, `test:browser`. Браузерные снимки обновляются
флагом `-- --screenshots`. Физические функции и правила испытаний используются
из существующих модулей проекта.

Для этого черновика все пять проверок прошли: 76 unit-тестов, браузерные сценарии,
навигация назад, доступность, адаптивность, reduced motion и освобождение WebGL.
Сохранённые настольные и мобильные изображения открыты и проверены визуально.


## Тестовый дизайн лаборатории

На главной работает полный протокол телепортации одного кубита на существующей
3D-установке. На страницах экспериментов используются та же шапка, рамка установки,
панель действий и выделение главной кнопки. Текущая версия использует локальный Inter, нейтральный
графит и акцент индиго. Для сравнения сохранился [предыдущий вариант главной
с зелёным оттенком](design-test-home-sage.png). На момент съёмки прежний симулятор открывался по `/bloch-simulator.html` и использовал ту же тёмную палитру.

| Экран и состояние | До изменений | Новый экран, 1440 px | Новый экран, 390 px |
| --- | --- | --- | --- |
| Главная `/`, подготовка системы | [Прежняя главная](design-test-home-before.png) | [Десктоп](design-test-home-desktop.png) | [Мобильный](design-test-home-mobile.png) |
| Передача состояния, сценарий переноса запутанности | [Исходный экран протокола](design-test-transfer-before.png) | [Десктоп](design-test-transfer-desktop.png) | [Мобильный](design-test-transfer-mobile.png) |
| Повторители, горный уровень с рабочей трассой | [Исходный горный уровень](design-test-repeaters-before.png) | [Десктоп](design-test-repeaters-desktop.png) | [Мобильный](design-test-repeaters-mobile.png) |
| Телепортация изображения после отправки результата | [Исходная установка](design-test-image-before.png) | [Десктоп](design-test-image-desktop.png) | [Мобильный](design-test-image-mobile.png) |
| Томография после накопления 128 копий на пиксель | [Исходная установка](design-test-tomography-before.png) | [Десктоп](design-test-tomography-desktop.png) | [Мобильный](design-test-tomography-mobile.png) |
| Прежний симулятор со сферами Блоха, первый опыт | [Светлое оформление](design-test-home-before.png) | [Десктоп](design-test-bloch-desktop.png) | [Мобильный](design-test-bloch-mobile.png) |

![Новая главная с интерактивной установкой](design-test-home-desktop.png)

[Итог телепортации на главной](design-test-home-result.png). Показатели исхода, доставки
и точности получены из контроллера. Снимки сделаны в Chromium при окнах 1440×1120 и
390×844, новые снимки показывают всю страницу. Проверка `npm run test:design`
проходит по маршрутам проекта, проверяет протокол и сброс на главной, ракурсы,
навигацию и шесть ширин от 320 до 1920 px. Axe запускается на главной и четырёх
основных экспериментах и в симуляторе со сферами Блоха на настольной и мобильной ширинах.

## Эксперимент 2. Телепортация изображения

Маршрут `/cv-teleportation.html`. На настольных снимках окно 1440×1000, сжатие 6 дБ и нулевая добавочная дисперсия. До доставки сообщения холст Боба показывает выборку из теплового распределения. После коррекции на холсте Боба виден восстановленный контур.

![Данные Боба до доставки сообщения](experiment-2-cv-before-message.png)

![Контуры Алисы и Боба после коррекции](experiment-2-cv-desktop.png)

Мобильный снимок показывает результат передачи штриха, нарисованного сенсорным вводом. Окно 390×844, полная страница.

![Телепортация нарисованного штриха на мобильном экране](experiment-2-cv-mobile.png)

## Эксперимент 6. Квантовая томография

Маршрут `/tomography.html`. На настольных снимках показана обсерватория после 1 и 521 измерения на пиксель и маяк после 512 измерений на пиксель. Окно 1440×1000, полная страница. На мобильном экране показан Сатурн после 128 измерений на пиксель. Окно 390×844, полная страница.

![Бинарная карта после первого измерения](experiment-6-tomography-first-shot.png)

![Карта частот после 521 измерения на пиксель](experiment-6-tomography-desktop.png)

![Маяк после 512 измерений на пиксель](experiment-6-tomography-lighthouse.png)

![Сатурн и данные выбранного пикселя на мобильном экране](experiment-6-tomography-mobile.png)

В Chromium дополнительно проверены три встроенные картинки, повторный случайный выбор, загрузка PNG, JPEG и WebP с сохранением пропорций, обработка повреждённого файла и сброс статистики при смене картинки.

## Навигация лаборатории

Маршрут `/quantum-state-transfer.html`. На всех трёх страницах одна шапка с указанием текущего эксперимента. На странице передачи состояния виден выбор сценария и номер шага текущей попытки. Окна 1440×1000 и 390×844. [Исходная шапка](redesign-overview-desktop.png).

![Общая навигация, выбор сценария и шаг текущей попытки](experiments-links-desktop.png)

![Навигация, выбор сценария и ссылка на прежний симулятор на мобильном экране](experiments-links-mobile.png)

В Chromium проверены переходы между страницами, пять сценариев передачи состояния, прямой адрес сценария, возврат кнопкой браузера и все пять действий одной попытки. Также проверены рисование, оба шага CV, изменение сжатия и шума, накопление исходов Z, переключение на эталон, выбор пикселя и сброс. На ширинах 320, 390, 768, 1024, 1440 и 1920 px проверены компоновка, увеличение до 200%, клавиатура и эмуляция сенсорного ввода. Проверки axe на проверенных экранах не выявили нарушений.

## Прежние снимки лаборатории

Вариант в ветке `lab-design-refresh`. Снимки получены из работающего приложения в Chromium. Использованы тёмное контурное оформление, одна основная кнопка текущего действия и раскрываемые разделы для оборудования, ручного управления, серий и научных пояснений. Расчётные протоколы проходят существующие тесты.




## Понятное измерение и восстановление после «Назад»

Исправлены жалобы на неограниченный запуск, обозначение выборки как «66 / 30»,
неясные отказы сети и пустую главную страницу после возврата из кэша истории.
Снимки получены в Chromium, настольное окно 1440×1100 и мобильное 390×844,
с сохранением полной страницы. Снимки обновлены на версии с четырьмя экспериментами в общей шапке.

| Изображение | Состояние |
| --- | --- |
| [До переноса исправлений](usability-before-upstream.png) | Исходный `/quantum-repeaters.html` на основном `main`, окно 1440×1100 |
| [Измерение завершено](usability-measurement-complete.png) | `/quantum-repeaters.html?level=plain`, рабочий пример за 490 из 600, естественные исходы с seed 147, автоматическая остановка ровно на 30 доставках |
| [Мобильный вид](usability-measurement-mobile.png) | То же завершённое измерение на ширине 390 px |
| [Сбросы памяти](usability-memory-timeout.png) | `/quantum-repeaters.html?level=terrain`, прямая дорогая трасса, два basic и один optical, потрачено 1650 из 1700; измерение остановлено по ограничению, видны причины и цена замены |
| [Восстановленный симулятор](usability-history-restored.png) | `/index.html`, после трёх реальных возвратов BFCache и трёх повторных persisted-событий, выбран режим «Эксперимент» |

![Конечное измерение с сохранённым результатом](usability-measurement-complete.png)

![Неудачная сеть остановлена и объясняет сбросы памяти](usability-memory-timeout.png)

![Мобильное завершённое измерение](usability-measurement-mobile.png)

![Прежний симулятор работает после возврата](usability-history-restored.png)

Проверены `npm test` (76 проверок node:test и прежний набор Physics),
`npm run test:usability -- --screenshots`, `npm run test:navigation` и `npm run test:browser`.
Проверены отсутствие превышения размера выборки при большом числе переходов
за такт, остановка по времени и числу переходов без доставок, пауза/продолжение
с прежними лимитами, явный непрерывный режим, бюджет и возврат стоимости.
Браузерный прогон зарегистрировал три настоящих `pageshow.persisted` при
переходах назад; симулятор восстановился без обновления страницы.
Предыдущий интерфейс и сравнение навигации сохранены ниже в галерее.


## Общая шапка и локальный выбор сценария

Изменения по новому стандарту `experiment-shell.js`. Передача состояния
после изменения открыта на `/quantum-state-transfer.html?stage=3`, повторители — на
`/quantum-repeaters.html?level=terrain`. До изменения показаны исходные экраны
без параметров URL: классическая передача и уровень равнины. После изменения текущий эксперимент
выделен в общей шапке, сценарий/уровень выбирается возле заголовка, а ход
попытки расположен у главной кнопки. Прежний симулятор доступен внизу.
Снимки «до» сделаны на исходных экранах ветки, до переноса стандарта.

| Страница | Настольный вид, 1440×1100 | Мобильный вид, 390×844 |
| --- | --- | --- |
| Передача состояния — до | [PNG](navigation-transfer-before-desktop.png) | [PNG](navigation-transfer-before-mobile.png) |
| Передача состояния — после | [PNG](navigation-transfer-desktop.png) | [PNG](navigation-transfer-mobile.png) |
| Повторители — до | [PNG](navigation-repeaters-before-desktop.png) | [PNG](navigation-repeaters-before-mobile.png) |
| Повторители — после | [PNG](navigation-repeaters-desktop.png) | [PNG](navigation-repeaters-mobile.png) |

![Передача состояния — общий заголовок, выбор сценария и шаг попытки](navigation-transfer-desktop.png)

![Повторители — общий заголовок и выбор уровня](navigation-repeaters-desktop.png)

![Передача состояния на узком экране](navigation-transfer-mobile.png)

![Повторители на узком экране](navigation-repeaters-mobile.png)

Снимки получены в headless Chromium через `tests/navigation.browser.mjs` и открыты
для визуальной проверки. Проверены ширины 320, 390, 768, 1024, 1440 и 1920 px,
единый порядок пунктов, единственный `aria-current`, доступная высота пунктов,
отсутствие горизонтального переполнения и нарушений axe на широком и узком экранах.
Проверены все прямые ссылки `stage`, переключения пяти сценариев и четырёх уровней,
пять шагов попытки и сброс, освобождение прежнего WebGL-контекста, смена уровня
во время работы, переходы между лабораториями, прежний симулятор и обратные ссылки.
Повторно выполнен полный браузерный набор повторителей. Встроенные расчёты,
память, очистка и жизненный цикл продолжают проверяться существующими тестами.


## Квантовые повторители — финальный интерфейс

Новая страница `/quantum-repeaters.html`. Снимки получены из работающего приложения
в headless Chromium через `tests/repeaters-ui.browser.mjs --screenshots` и открыты
для визуальной проверки. Настольное окно 1440×1100, мобильное 390×844; кроме снимков
навигации, сохранена полная страница. До интеграции окно было 1440×1000.

| Снимок | Маршрут и состояние |
| --- | --- |
| [Обзор ландшафта](repeaters-landscape-desktop.png) | `?level=terrain`, трасса ещё не выбрана, видны горы, река и доступные площадки |
| [Сеть в работе](repeaters-network-running-desktop.png) | `?level=terrain`, обход 180 км по равнине, три advanced без очистки, потрачено 1620 из 1700, непрерывная серия и открытая статистика |
| [Мобильный вид](repeaters-network-mobile.png) | Та же сеть после паузы, 390×844, выбран последний промежуточный узел, видны ячейки памяти |
| [Очистка запутанности](repeaters-purification-desktop.png) | `?level=purification`, 480 км, пять advanced с очисткой, 3240 из 3300, больше 50 доставленных пар, открыты журнал и таблицы |
| [Главная до интеграции](repeaters-navigation-before-legacy.png) | `/`, исходная страница из `main`, ещё без общей навигации |
| [Главная после интеграции](repeaters-navigation-legacy.png) | `/`, симулятор запущен существующим bootstrap, добавлены ссылки на три эксперимента |
| [Передача состояния до интеграции](repeaters-navigation-before-transfer.png) | `/quantum-state-transfer.html`, исходная шапка |
| [Передача состояния после интеграции](repeaters-navigation-transfer.png) | `/quantum-state-transfer.html`, общая навигация; установка продолжает работать |

В сериях используется естественный вероятностный выбор с воспроизводимым RNG
(seed 147), переданным в публичный конструктор. Состояния и метрики не подменяются.
Настольный снимок сделан во время работы, мобильный позже после паузы, поэтому
числа доставок различаются. При повторном захвате точное число переходов до
скриншота зависит от выполнения браузера.

![Изометрический ландшафт с горами и рекой](repeaters-landscape-desktop.png)

![Построенная сеть во время непрерывной симуляции](repeaters-network-running-desktop.png)

![Сеть на мобильном экране](repeaters-network-mobile.png)

![Магистраль с очисткой и статистикой ресурсов](repeaters-purification-desktop.png)

Проверены `npm test` (65 node:test проверок и прежний набор ядра), отдельные проверки
прежнего controller, HTTP 200 локальных ресурсов, все четыре уровня, сборка пути
с клавиатуры и через 3D raycasting, смена кабеля и всех типов узлов, отклонение
покупки по бюджету, пошаговая доставка, естественные серии с очисткой, пауза,
сброс, смена уровня, обработчик скрытия вкладки, повторный destroy с потерей
шести WebGL-контекстов, отсутствие RAF при reduced-motion и работа без WebGL.
Axe не выявил нарушений в свёрнутых/раскрытых панелях, работающей статистике
и мобильном виде. На ширинах 320, 390, 768, 1024, 1440 и 1920 px нет горизонтального
переполнения страницы, выходящих за сцену или пересекающихся видимых подписей.


## Основной экран

Маршрут `/quantum-state-transfer.html`, первый этап, новая система. Окно 1440×1000, снимок видимой области. [Исходный интерфейс](stage-1-classical-desktop.png) сохранён ниже.

![Основной экран обновлённой лаборатории](redesign-overview-desktop.png)

## Классическая серия

Первый этап, 400 равномерно распределённых входов, раскрыта статистика серии. Полная страница, окно 1440×1000. Совпадает сценарий с [исходной классической серией](stage-1-classical-desktop.png).

![Статистика классической серии в новом интерфейсе](redesign-classical-series-desktop.png)

## Ручная телепортация

Третий этап, вход |+⟩, ветвь 11, автоматическая коррекция, все пять ручных действий выполнены. Окно 1440×1000.

![Результат ручной телепортации](redesign-teleportation-desktop.png)

## Ракурс Алисы

Тот же опыт с выбранным ракурсом Алисы. Камерой управляет единый реестр ракурсов. Окно 1440×1000.

![Фокус камеры на модуле Алисы](redesign-camera-alice.png)

## Перенос запутанности

Четвёртый этап, 100 независимых приготовлений, случайные исходы Белла, автоматическая коррекция и совместные измерения Y/Y. Полная страница, окно 1440×1000.

![Совместная статистика C–B](redesign-swapping-desktop.png)

## Мобильный экран

Первый этап, окно 390×844, полная страница. Основное действие предшествует сцене в DOM и визуальном порядке. Настройки по умолчанию свёрнуты, второстепенные подписи сцены скрываются на узкой ширине.

![Мобильная компоновка нового интерфейса](redesign-overview-mobile.png)

## Раскрытые настройки

Пятый этап, телепортация, профиль «С потерями». Показаны оборудование, настройки шумов и ручные действия. Полная страница, окно 1440×1000.

![Раскрытые настройки оборудования и измерений](redesign-controls-desktop.png)

## Использованные навыки

Deft был недоступен в облачной среде. Прочитаны исходные материалы авторов на GitHub. Навык `clarify` в актуальном репозитории автора находится в составе Impeccable.

| Навык | Применение в проекте | Исходный материал |
| --- | --- | --- |
| 3d-virtual-tour | Общий реестр ракурсов для сцены и кнопок, единый владелец камеры, прерываемый переход, Escape для возврата к обзору | [MengTo](https://github.com/MengTo/Skills/blob/main/agent-skills/3d/3d-virtual-tour/SKILL.md) |
| threejs | Ограничение pixel ratio, перерисовка по необходимости, статичный reduced-motion, освобождение ресурсов | [MengTo](https://github.com/MengTo/Skills/blob/main/agent-skills/web-design/threejs/SKILL.md) |
| better-layout | Один основной следующий шаг, совпадение DOM и визуального порядка, отступы и раскрываемые группы, адаптивная компоновка | [Jakub Krehel](https://github.com/jakubkrehel/skills/blob/main/skills/better-layout/SKILL.md) |
| technical-wireframe-info-layout | Тёмное техническое оформление, контурные приборы, пространственная схема и редкие подписи с выносками | [MengTo](https://github.com/MengTo/Skills/blob/main/agent-skills/web-design/technical-wireframe-info-layout/SKILL.md) |
| web-design-guidelines | Семантические кнопки и формы, видимый фокус, локализованные числа, адрес этапа в URL, уменьшенная анимация | [Vercel](https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md) |
| accessibility | Skip link, именованная сцена, клавиатурные альтернативы, уникальные ID, умеренная частота live-объявлений, проверка axe | [Addy Osmani](https://github.com/addyosmani/web-quality-skills/blob/main/skills/accessibility/SKILL.md) |
| find-animation-opportunities | Отбор целевых анимаций и отклонение декоративного движения. Результаты оценки ниже | [Emil Kowalski](https://github.com/emilkowalski/skills/blob/main/skills/find-animation-opportunities/SKILL.md) |
| clarify | Конкретные глаголы следующего действия, короткие вопросы этапов, контекстные подсказки и раскрываемая подробная справка | [pbakaus / Impeccable](https://github.com/pbakaus/impeccable/blob/main/skill/reference/clarify.md) |

## Оценка анимации

| Место | Назначение | Частота | Решение |
| --- | --- | --- | --- |
| Кнопка следующего действия | Подтвердить нажатие | Несколько раз за опыт | Масштаб 0,98, 160 мс, `cubic-bezier(.23, 1, .32, 1)`. При reduced-motion переход отключён |
| Выбор ракурса | Показать пространственную связь модулей | По запросу пользователя | Прерываемый переход 280 мс. Клавиатурный выбор и reduced-motion дают статичный ракурс |
| Доставка сообщения | Объяснить передачу обычных битов | Один раз за одиночный опыт | Маркер на классическом канале, 1100 мс. Скорость анимации учебная. При reduced-motion достаточно текстового подтверждения |

Отклонены постоянное вращение установки, анимированные числовые счётчики, декоративные фоновые эффекты и анимация перехода клавиатурного фокуса. Они мешают чтению состояния либо повторяют слишком частые действия. Для этой лаборатории достаточно обратной связи на нажатие и движения с объяснимой пространственной ролью.

## Проверки

- `npm test` завершился успешно, прошли прежние проверки и 31 unit-тест.
- В Chromium проверены все пять этапов, ручная последовательность, доступность сообщения, телепортация, статистика Y/Y, пауза и новое приготовление после серии.
- Проверены ширины 320, 390, 768, 1024, 1440 и 1920 px. Горизонтальное переполнение и пересечение подписей отсутствуют.
- Проверены клавиатурный skip link, Enter, возврат камеры через Escape и RTL-компоновка. Ширина 720 px использована для проверки сжатой компоновки.
- Axe проверил основной экран и раскрытые панели по наборам WCAG 2 A/AA, 2.1 AA и 2.2 AA. Автоматических нарушений не обнаружено. Работа с настоящим экранным диктором и физическим сенсорным устройством не проверена.
- При reduced-motion новых циклов requestAnimationFrame не создаётся. При повторном уничтожении экземпляров освобождаются WebGL-контексты. Проверены нажатия на 3D-оборудование, отсутствие перерисовки в покое и работа основного протокола без WebGL.
- Проверен прежний симулятор со сферами Блоха.

---

# Исходный интерфейс до обновления

Изображения получены из работающего приложения в Chromium. Интерфейс соответствует `main` на коммите `93622a8ec3790eb8e4cd4cfbd05af0ba300f3261`. Сохранены полные страницы. Размер окна для настольных снимков составляет 1440×1000, для мобильного — 390×844.

## Классическая передача

Маршрут `/quantum-state-transfer.html`. Этап 1, идеальное оборудование, базис Z, серия из 400 равномерно распределённых чистых входных состояний. Показаны средняя fidelity, исходы измерений и результаты проверок.

![Классическая передача и статистика серии](stage-1-classical-desktop.png)

## Сборка установки

Маршрут `/quantum-state-transfer.html`. Этап 2, включённые источник пар, измеритель Белла, классический канал и устройства X/Z. Система подготовлена, измерение ещё не выполнено.

![Оборудование установки телепортации](stage-2-equipment-desktop.png)

## Ручная телепортация

Маршрут `/quantum-state-transfer.html`. Этап 3, вход |+⟩, выбранная ветвь 11, автоматическая коррекция, сообщение доставлено. Выполнены все ручные действия и проверка. Fidelity равна 100%.

![Ручная телепортация выбранной ветви](stage-3-teleportation-desktop.png)

## Перенос запутанности

Маршрут `/quantum-state-transfer.html`. Этап 4, идеальные пары, серия из 100 попыток, случайные исходы Белла и автоматическая коррекция. Совместные измерения C и B проведены в базисах Y/Y. Наблюдаются исходы 01 и 10, fidelity пары относительно Φ+ равна 100%.

![Перенос запутанности и совместная статистика](stage-4-swapping-desktop.png)

## Мобильная компоновка

Тот же опыт переноса запутанности в окне 390×844. Проверено отсутствие горизонтального переполнения страницы. На этой ширине некоторые подписи оборудования в 3D пересекаются. Снимок фиксирует текущую компоновку, которая требует визуальной доработки.

![Перенос запутанности на мобильной ширине](stage-4-swapping-mobile.png)

## Физические ограничения

Маршрут `/quantum-state-transfer.html`. Этап 5, режим телепортации, профиль «С потерями», серия из 200 попыток. Качество ресурса 0,85, дефазирование 0,2, потери фотона 25%, два детектора с эффективностью 80%. Вероятность регистрации по модели составляет 48%. Показаны фактическая доля регистраций, потери и fidelity полученных состояний.

![Телепортация с шумом и потерями](stage-5-limitations-desktop.png)

## Прежний симулятор

Маршрут `/`. Начальное состояние режима «Первый опыт» со сферами Блоха и ссылкой на Quantum State Transfer.

![Прежний симулятор со сферами Блоха](legacy-simulator-desktop.png)
