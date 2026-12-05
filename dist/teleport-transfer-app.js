import { createTeleportController } from "./teleport-transfer-controller.js";
import {
  stages,
  template,
  resourceNames,
} from "./teleport-transfer-content.js";
const binary = (n) => n.toString(2).padStart(2, "0");
const gateNames = (g) =>
  [g.x ? "X" : "", g.z ? "Z" : ""].filter(Boolean).join(" → ") ||
  "I — без коррекции";
export function createTeleportExperiment({
  controller = createTeleportController(),
  managed = false,
} = {}) {
  let root = null,
    events = null,
    unsubscribe = null,
    raf = null,
    last = null,
    destroyed = false;
  const $ = (role) => root.querySelector(`[data-role="${role}"]`);
  function syncFrame() {
    if (managed) return;
    const s = controller.getState();
    if (root && s.running && !s.paused) {
      if (raf === null) raf = requestAnimationFrame(tick);
    } else {
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
      last = null;
    }
  }
  function tick(ts) {
    raf = null;
    const dt = last === null ? 0 : (ts - last) / 1000;
    last = ts;
    controller.advance(dt);
    syncFrame();
  }
  function render() {
    const s = controller.getState(),
      c = s.config,
      busy = s.running || (s.stage > 0 && s.stage < 6),
      copy = stages[s.stage];
    for (const role of [
      "resource",
      "quality",
      "noise",
      "strength",
      "mode",
      "count",
      "policy",
      "basis",
    ]) {
      $(role).value = c[role];
      $(role).disabled = busy;
    }
    $("channel").checked = c.channel;
    $("channel").disabled = busy;
    $("quality").disabled = busy || c.resource !== "bell";
    $("qualityValue").textContent = c.quality.toFixed(2);
    $("strengthLabel").hidden = c.noise === "none";
    $("strengthValue").textContent = c.strength.toFixed(2);
    $("countLabel").hidden = $("policyLabel").hidden = c.mode !== "series";
    const gateAllowed =
      !s.running &&
      (s.stage <= 2 || (s.stage === 4 && s.received !== null) || s.stage === 6);
    for (const gate of ["x", "z"]) {
      $(gate).checked = c[gate];
      $(gate).disabled =
        c.mode === "single"
          ? !gateAllowed
          : busy || (c.policy !== "fixed" && c.channel);
    }
    $("gateHint").textContent = !c.channel
      ? "Без канала выбор фиксируется до измерения. Порядок: X, затем Z."
      : s.stage === 4
        ? "Выберите нужные операции или оставьте неверные; затем примените."
        : "Порядок операций: X, затем Z. Ручной выбор доступен после доставки битов.";
    $("apparatus").dataset.stage = s.stage;
    $("apparatus").classList.toggle("channel-off", !c.channel);
    const active = [
      null,
      "source",
      "pair",
      "bell",
      "channel",
      "bob",
      "verifier",
    ][s.stage];
    root.querySelectorAll("[data-device]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.device === active);
      el.classList.toggle(
        "gate-applied",
        s.applied && s.applied[el.dataset.device] === true,
      );
    });
    $("source").textContent =
      s.stage === 0 ? "Ожидает" : "Кубит A₁ у Алисы · ?";
    $("resourceLabel").textContent = resourceNames[c.resource];
    $("pair").textContent =
      s.stage < 2 ? "Пара не подготовлена" : "A₂ у Алисы · B у Боба";
    $("alice").textContent =
      s.outcome === null
        ? "Измерение не выполнено"
        : `Результат ${binary(s.outcome)}`;
    $("packet").textContent = s.received === null ? "—" : binary(s.received);
    $("channelText").textContent = !c.channel
      ? "Канал отключён: биты Бобу недоступны"
      : s.received === null
        ? "Два обычных бита ещё не отправлены"
        : "Два обычных бита доставлены";
    $("bob").textContent =
      s.stage < 2
        ? "Половина пары ещё не получена"
        : s.received === null
          ? "Кубит B есть · запись Алисы недоступна"
          : `Получена инструкция ${binary(s.received)}`;
    $("applied").textContent = s.applied
      ? `Выполнено: ${gateNames(s.applied)}`
      : "Коррекция не выполнена";
    $("check").textContent = !s.check
      ? "—"
      : s.check.quantum.passed
        ? "✓ Пройдена"
        : "× Не пройдена";
    $("check").dataset.passed = s.check ? String(s.check.quantum.passed) : "";
    $("progress").textContent =
      c.mode === "series"
        ? `Парных испытаний: ${s.completed} из ${c.count}`
        : `Испытание ${s.stage === 6 ? s.completed : s.completed + 1} · шаг ${s.stage} из 6`;
    $("title").textContent = copy.title;
    $("text").textContent = copy.text;
    $("verdict").textContent =
      s.stage === 4 && !c.channel
        ? "Запись осталась у Алисы. Боб может выполнить лишь заранее выбранные операции."
        : s.check
          ? "Один успешный исход проверки сам по себе не доказывает идеального совпадения. Сравните результаты серии."
          : "";
    $("next").hidden = c.mode !== "single";
    $("next").disabled = s.paused || s.running;
    $("next").textContent =
      s.stage === 0 || s.stage === 6
        ? "Подготовить новый неизвестный кубит"
        : [
            "",
            "Создать и распределить пару",
            "Измерить в базисе Белла",
            "Отправить два бита",
            "Применить выбранные X/Z",
            "Проверить и сравнить",
          ][s.stage];
    $("play").hidden = c.mode !== "series" || s.running;
    $("pause").hidden = !s.running && !s.paused;
    $("pause").textContent = s.paused ? "Продолжить" : "Пауза";
    const indicators = $("indicators");
    if (indicators.dataset.completed !== String(s.completed)) {
      indicators.replaceChildren(
        ...s.records.map((record) => {
          const pair = root.ownerDocument.createElement("div");
          pair.className = "quantum-result-pair";
          for (const strategy of ["quantum", "classical"]) {
            const el = root.ownerDocument.createElement("span"),
              ok = record[strategy].passed;
            el.className = ok ? "transfer-pass" : "transfer-fail";
            el.textContent = ok ? "✓" : "×";
            el.title = `Пара ${record.number}, ${strategy === "quantum" ? "телепортация" : "классический способ"}: ${ok ? "проверка пройдена" : "проверка не пройдена"}`;
            el.setAttribute("aria-label", el.title);
            pair.append(el);
          }
          return pair;
        }),
      );
      indicators.dataset.completed = s.completed;
    }
    $("summary").textContent = s.completed
      ? `Испытаний каждого способа: ${s.completed}. Пройдено: телепортация ${s.quantum.passed}, классический способ ${s.classical.passed}.${s.completed > 300 ? " Показаны последние 300 пар." : ""}`
      : "Пока нет завершённых испытаний.";
    $("diagnostic").textContent = s.diagnostic
      ? `Чистота доступного описания Боба ${s.diagnostic.hasRecord ? "с доставленной записью" : "без записи Алисы"}: ${s.diagnostic.accessiblePurity.toFixed(4)}. Для I/2 чистота равна 0.5. Условная ветвь и усреднённое описание — разные состояния; скрытый вход не раскрывается.`
      : "Диагностика появится после операций Боба.";
    $("numbers").textContent = s.completed
      ? `Средняя fidelity: телепортация ${(s.quantum.fidelitySum / s.completed).toFixed(4)}, классический способ ${(s.classical.fidelitySum / s.completed).toFixed(4)}. Доля пройденных проверок: ${(s.quantum.passed / s.completed).toFixed(4)} и ${(s.classical.passed / s.completed).toFixed(4)}.${s.check ? ` В последней паре F: ${s.check.quantum.fidelity.toFixed(4)} и ${s.check.classical.fidelity.toFixed(4)}.` : ""}`
      : "Численные результаты появятся после проверки.";
    if (managed) $("pause").hidden = true;
    syncFrame();
  }
  function mount(container) {
    if (destroyed || root)
      throw new Error("Create a fresh experiment instance");
    root = container;
    root.classList.add("state-transfer", "quantum-transfer");
    root.innerHTML = template;
    events = new root.ownerDocument.defaultView.AbortController();
    const on = (role, type, fn) =>
      $(role).addEventListener(type, fn, { signal: events.signal });
    for (const role of [
      "resource",
      "quality",
      "noise",
      "strength",
      "mode",
      "count",
      "policy",
      "basis",
      "channel",
    ])
      on(role, "change", () =>
        controller.configure({
          [role]: role === "channel" ? $(role).checked : $(role).value,
        }),
      );
    for (const gate of ["x", "z"])
      on(gate, "change", () => {
        const gates = { x: $("x").checked, z: $("z").checked };
        if (controller.getState().config.mode === "series")
          controller.configure(gates);
        else controller.chooseGates(gates);
      });
    on("next", "click", () => controller.next());
    on("play", "click", () => controller.play());
    on("reset", "click", () => controller.reset());
    on("pause", "click", () =>
      controller.getState().paused ? controller.resume() : controller.pause(),
    );
    if (!managed) {
      let resumeWhenVisible = false;
      root.ownerDocument.addEventListener(
        "visibilitychange",
        () => {
          if (root.ownerDocument.hidden) {
            resumeWhenVisible = !controller.getState().paused;
            controller.pause();
          } else if (resumeWhenVisible) {
            resumeWhenVisible = false;
            controller.resume();
          }
        },
        { signal: events.signal },
      );
    }
    unsubscribe = controller.subscribe(render);
    render();
  }
  return {
    mount,
    pause: () => controller.pause(),
    resume: () => controller.resume(),
    reset: () => controller.reset(),
    getState: controller.getState,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      unsubscribe?.();
      events?.abort();
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
      if (!managed) controller.destroy();
      if (root) {
        root.replaceChildren();
        root.classList.remove("state-transfer", "quantum-transfer");
        root = null;
      }
    },
  };
}
