import { chapters } from "./content.js";
export function createGuided({ container, controller, scopeIds, openLab }) {
  const $ = (id) => container.querySelector(`[data-local-id="${id}"]`);
  let latest = null,
    active = false;
  const panel = container.querySelector(".scene-panel");
  const tools = document.createElement("div");
  tools.id = "filmTools";
  tools.className = "film-only";
  tools.innerHTML =
    '<div class="film-state"><span>Передать</span><div><button data-film-state="up">↑ Вверх</button><button data-film-state="side">→ В сторону</button><button data-film-state="tilted">↗ Под углом</button></div></div><div class="film-noise"><label><input id="filmNoiseToggle" type="checkbox">Фазовый шум</label><div id="filmNoiseAmount" hidden><input id="filmNoise" aria-label="Сила фазового шума" class="purple" type="range" min="0" max="100" value="70"><span id="filmNoiseValue">70%</span></div></div>';
  panel.prepend(tools);
  const operation = document.createElement("div");
  operation.id = "filmOperation";
  operation.className = "film-only";
  $("scene").append(operation);
  const packet = document.createElement("div");
  packet.id = "filmBits";
  packet.className = "film-only";
  packet.textContent = "11";
  $("scene").append(packet);
  const caption = document.createElement("div");
  caption.id = "filmCaption";
  caption.className = "film-only";
  caption.setAttribute("aria-live", "off");
  caption.innerHTML = '<span id="filmChapter"></span><p id="filmSubtitle"></p>';
  panel.append(caption);
  const player = document.createElement("div");
  player.id = "filmPlayer";
  player.className = "film-only";
  player.innerHTML =
    '<button id="filmPlay" class="primary" aria-label="Воспроизвести анимацию">Смотреть</button><button id="filmReplay" class="quiet" aria-label="Повторить с начала">↺</button><input id="filmSeek" aria-label="Позиция воспроизведения" type="range" min="0" max="52" step="0.1" value="0"><span id="filmClock">0:00 / 0:52</span><select id="filmSpeed" aria-label="Скорость воспроизведения"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>';
  panel.append(player);
  const navigation = document.createElement("div");
  navigation.id = "filmChapters";
  navigation.className = "film-only";
  navigation.innerHTML = [
    ["Подготовка", 0],
    ["Операции", 14],
    ["Измерение", 28],
    ["Классические биты", 36],
    ["Результат", 43],
  ]
    .map(([name, t]) => `<button data-film-time="${t}">${name}</button>`)
    .join("");
  panel.append(navigation);
  const end = document.createElement("div");
  end.id = "filmResult";
  end.className = "film-only";
  end.innerHTML =
    '<div><span>Исходное состояние</span><canvas id="filmInput" width="180" height="120"></canvas></div><div><span>Состояние Боба</span><canvas id="filmOutput" width="180" height="120"></canvas></div><div class="film-score"><strong id="filmFidelity">100%</strong><span>Средняя точность передачи</span><button id="filmTryNoise" class="text-button">Повторить с шумом</button></div>';
  panel.append(end);
  const note = document.createElement("details");
  note.id = "filmDetails";
  note.className = "film-only";
  note.innerHTML =
    '<summary>Что именно показывает анимация</summary><p>Это интерактивная визуализация расчётной модели. Плавные переходы иллюстрируют дискретные операции протокола, а не физическое движение кубитов.</p><p>Для непрерывного рассказа выбран исход измерения 11. В этой модели он имеет вероятность 25%. После измерения сцена показывает состояние, условное на этот исход. До получения битов Боб не знает эту ветвь.</p><p>Шум действует на кубит Боба до операций Алисы. Короткая стрелка означает смешанное состояние. Точность усреднена по всем четырём исходам.</p><button id="filmOpenLab" class="text-button">Открыть свободный эксперимент</button>';
  panel.append(note);
  scopeIds();
  function pause() {
    controller.filmPause();
  }
  function seek(t) {
    controller.filmSeek(t);
  }
  function vector(canvas, b) {
    const c = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height,
      x = w / 2,
      y = h / 2,
      r = 40;
    c.clearRect(0, 0, w, h);
    c.strokeStyle = "#e0dcea";
    c.lineWidth = 1;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.ellipse(x, y, r, 12, 0, 0, Math.PI * 2);
    c.stroke();
    const dx = b[0] * r * 0.85 - b[1] * r * 0.32,
      dy = -b[2] * r * 0.85 + b[1] * r * 0.14;
    c.strokeStyle = "#7740d4";
    c.fillStyle = "#7740d4";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + dx, y + dy);
    c.stroke();
    if (Math.hypot(dx, dy) > 3) {
      const a = Math.atan2(dy, dx);
      c.beginPath();
      c.moveTo(x + dx, y + dy);
      c.lineTo(
        x + dx - 8 * Math.cos(a - 0.45),
        y + dy - 8 * Math.sin(a - 0.45),
      );
      c.lineTo(
        x + dx - 8 * Math.cos(a + 0.45),
        y + dy - 8 * Math.sin(a + 0.45),
      );
      c.closePath();
      c.fill();
    } else {
      c.beginPath();
      c.arc(x, y, 3, 0, Math.PI * 2);
      c.fill();
    }
  }
  function paint() {
    if (!latest || !active) return;
    const {
        film: { time, playing, chosen },
        result,
      } = controller.getState(),
      c = chapters.filter((c) => time >= c.start).at(-1),
      done = c.step === 5;
    tools.hidden = false;
    caption.hidden = player.hidden = navigation.hidden = note.hidden = false;
    end.hidden = !done;
    $("filmPlay").textContent = playing
      ? "Пауза"
      : time >= 52
        ? "Повторить"
        : time > 0
          ? "Продолжить"
          : "Смотреть";
    $("filmPlay").setAttribute(
      "aria-label",
      playing ? "Приостановить анимацию" : "Воспроизвести анимацию",
    );
    $("filmSeek").value = time;
    $("filmClock").textContent =
      `0:${Math.floor(time).toString().padStart(2, "0")} / 0:52`;
    $("filmChapter").textContent = c.name;
    $("filmSubtitle").textContent =
      done && $("filmNoiseToggle").checked
        ? "Боб выполнил коррекцию, но шум изменил состояние. Сравните результат с исходным или уменьшите шум."
        : c.text;
    operation.textContent =
      time < 6
        ? ""
        : time < 14
          ? "Запутанная пара"
          : c.step === 1
            ? "CNOT · A₁ и A₂"
            : c.step === 2
              ? "H · A₁"
              : c.step === 3
                ? "Измерение · 11"
                : c.step === 4
                  ? "Классический канал"
                  : "X, затем Z · B";
    packet.hidden = c.step !== 4;
    packet.style.left = `${36 + 43 * Math.max(0, Math.min(1, (time - 36) / 7))}%`;
    container.querySelectorAll(".qubit-labels>div").forEach((el, i) => {
      el.style.visibility = time < 6 && i > 0 ? "hidden" : "visible";
      el.lastChild.textContent =
        c.step >= 3
          ? i < 2
            ? " Измерен"
            : done
              ? " Восстановлен"
              : " До коррекции"
          : [" Исходное состояние", " Половина пары", " Кубит Боба"][i];
    });
    navigation.querySelectorAll("button").forEach((b) => {
      const n = Number(b.dataset.filmTime);
      b.classList.toggle(
        "active",
        n ===
          (time >= 43
            ? 43
            : time >= 36
              ? 36
              : time >= 28
                ? 28
                : time >= 14
                  ? 14
                  : 0),
      );
    });
    tools
      .querySelectorAll("[data-film-state]")
      .forEach((b) =>
        b.classList.toggle("active", b.dataset.filmState === chosen),
      );
    $("filmNoiseAmount").hidden = !$("filmNoiseToggle").checked;
    $("filmNoiseValue").textContent = `${$("filmNoise").value}%`;
    if (done) {
      vector($("filmInput"), result.target);
      vector($("filmOutput"), controller.getState().outputBloch);
      $("filmFidelity").textContent =
        `${(result.fidelity * 100).toFixed(result.fidelity > 0.9995 ? 0 : 1)}%`;
    }
  }
  $("filmPlay").onclick = () => controller.filmPlay();
  $("filmReplay").onclick = () => {
    seek(0);
    if (!controller.getState().film.playing) controller.filmPlay();
  };
  $("filmSeek").oninput = () => {
    const t = Number($("filmSeek").value);
    pause();
    seek(t);
  };
  $("filmSpeed").onchange = () =>
    controller.filmSpeed(Number($("filmSpeed").value));
  navigation.querySelectorAll("button").forEach(
    (b) =>
      (b.onclick = () => {
        pause();
        seek(Number(b.dataset.filmTime));
      }),
  );
  tools
    .querySelectorAll("[data-film-state]")
    .forEach(
      (b) => (b.onclick = () => controller.filmChoose(b.dataset.filmState)),
    );
  function noiseChanged() {
    const noise = $("filmNoiseToggle").checked ? "phase" : "none",
      strength = Number($("filmNoise").value) / 100;
    pause();
    controller.configure({ noise, strength });
  }
  $("filmNoiseToggle").onchange = noiseChanged;
  $("filmNoise").oninput = noiseChanged;
  $("filmTryNoise").onclick = () => {
    controller.configure({ noise: "phase", strength: 0.7 });
    seek(0);
    if (!controller.getState().film.playing) controller.filmPlay();
  };
  $("filmOpenLab").onclick = () => {
    pause();
    openLab();
  };
  return {
    destroy() {
      for (const node of [
        tools,
        operation,
        packet,
        caption,
        player,
        navigation,
        end,
        note,
      ]) {
        for (const el of [node, ...node.querySelectorAll("*")]) {
          el.onclick = null;
          el.oninput = null;
          el.onchange = null;
        }
        node.remove();
      }
    },
    render(mode, s) {
      active = mode === "learn";
      latest = true;
      $("filmNoiseToggle").checked = s.noise === "phase";
      $("filmNoise").value = s.strength * 100;
      container.classList.toggle("guided", active);
      container.classList.toggle("cinema", active);
      panel
        .querySelectorAll(".film-only")
        .forEach((el) => (el.hidden = !active));
      if (!active) return;
      $("pageTitle").textContent = "Как телепортировать состояние кубита";
      $("intro").textContent = "";
      container.querySelector(".result-strip").hidden = true;
      $("measurement").hidden = true;
      paint();
    },
  };
}
