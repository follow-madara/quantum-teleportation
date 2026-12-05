import { createLimitationsController } from "./limitations-controller.js";
import { resolveEquipment } from "./limitations-physics.js";
import { equipmentNames, phases, template } from "./limitations-content.js";
const binary = (n) => n.toString(2).padStart(2, "0");
const ms = (t) => (Number.isFinite(t) ? `${(t * 1000).toFixed(3)} мс` : "∞");
const number = (n) => (Number.isFinite(n) ? n.toFixed(3) : "∞");
const statusNames = {
  "photon-loss": "потеря фотона",
  "bell-failure": "обнаружен отказ измерителя",
  delivered: "выход получен",
};
export function createLimitationsExperiment({
  controller = createLimitationsController(),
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
      p = resolveEquipment(c),
      m = s.metrics,
      copy = phases[s.phase];
    for (const role of [
      "channel",
      "memory",
      "source",
      "bell",
      "count",
      "seed",
    ]) {
      $(role).value =
        c.mode === "ideal" && ["memory", "source", "bell"].includes(role)
          ? "ideal"
          : c[role];
      $(role).disabled =
        s.running ||
        (c.mode === "ideal" && ["memory", "source", "bell"].includes(role));
    }
    root.querySelectorAll("[data-mode]").forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(c.mode === button.dataset.mode),
      );
      button.disabled = s.running;
    });
    $("modeNote").textContent =
      c.mode === "ideal"
        ? "Идеальный режим: нет потерь и дефазирования, ресурс чистый, измерение всегда заключительно. Конечная скорость сигнала и выбранное расстояние сохранены."
        : "Учебный режим: независимые потери, конечная память, смешанный ресурс и обнаруживаемые отказы. Значения компонентов условны; это не описание современной лаборатории.";
    $("apparatus").dataset.phase = s.phase;
    root
      .querySelectorAll("[data-device]")
      .forEach((el) =>
        el.classList.toggle(
          "is-active",
          (el.dataset.device === "alice" &&
            ["resource-ready", "bell"].includes(s.phase)) ||
            (el.dataset.device === "bob" &&
              ["waiting", "correction"].includes(s.phase)) ||
            (el.dataset.device === "verifier" && s.phase === "verification"),
        ),
      );
    $("photon").hidden = !["launch", "photon-loss", "resource-ready"].includes(
      s.phase,
    );
    $("photon").style.setProperty(
      "--flight",
      String(s.phase === "launch" ? s.phaseProgress : 1),
    );
    $("fibre").textContent =
      s.photon === null
        ? "Наличие фотона ещё не подтверждено"
        : s.photon
          ? "Ресурсный фотон прибыл"
          : "Фотон потерян · ресурса нет";
    $("alice").textContent =
      s.outcome === null
        ? s.phase === "bell-failure"
          ? "Обнаружен отказ, битов нет"
          : "Два бита ещё не получены"
        : `У Алисы: ${binary(s.outcome)}`;
    const delivered =
      ["correction", "verification"].includes(s.phase) ||
      (s.phase === "finished" && s.last?.status === "delivered");
    $("bob").textContent =
      s.photon === false
        ? "Ресурс не получен"
        : s.phase === "finished" && s.last?.status === "bell-failure"
          ? "Ресурс отброшен после уведомления об отказе"
          : delivered
            ? `Доставлено ${binary(s.outcome)}`
            : s.photon
              ? "Ресурс в памяти; результат Алисы недоступен"
              : "Кубит ресурса ещё не получен";
    $("memoryBar").style.width = `${100 * (s.coherence ?? 0)}%`;
    $("coherence").textContent =
      s.coherence === null
        ? "Фазовая когерентность: —"
        : `Фазовый множитель памяти: ${s.coherence.toFixed(3)}`;
    $("gates").textContent = delivered
      ? `Выполнено: ${[s.outcome & 1 ? "X" : "", s.outcome & 2 ? "Z" : ""].filter(Boolean).join(" → ") || "I"}`
      : "Коррекция не выполнена";
    $("messageBar").style.width =
      `${delivered ? 100 : s.phase === "waiting" ? 100 * s.phaseProgress : 0}%`;
    $("message").textContent =
      s.phase === "waiting"
        ? `Ожидание последних двух битов: ${ms(s.messageElapsedSeconds)} из ${ms(m.messageSeconds)} физического времени`
        : delivered
          ? `Классическая запись доставлена за ${ms(m.messageSeconds)}`
          : s.phase === "bell-failure"
            ? "Уведомление об отказе идёт к Бобу; корректировать нечего"
            : "Подтверждение и финальное сообщение идут по обычному каналу";
    $("check").textContent = !s.last
      ? "Пока нет проверенного выходного состояния"
      : s.last.status !== "delivered"
        ? "Выхода нет — fidelity и проверка не определены"
        : s.last.checkPassed
          ? "✓ Проверка пройдена"
          : "× Проверка не пройдена; выход был получен";
    $("progress").textContent = s.running
      ? `Попытка ${s.attempts} · ${s.runKind === "until-success" ? `до первого выхода, максимум ${c.count} новых попыток` : s.runKind === "series" ? `серия ${s.runCompleted + 1} / ${c.count}` : "одиночный запуск"}`
      : `Завершено попыток: ${s.completed}`;
    $("title").textContent = copy[0];
    $("text").textContent = copy[1];
    $("lastResult").textContent = s.last
      ? `Последняя попытка: ${statusNames[s.last.status]}.${s.last.status === "delivered" ? ` Проверка ${s.last.checkPassed ? "пройдена" : "не пройдена"}; доставка всё равно состоялась.` : ""}${s.stopReason === "attempt-limit" ? " Предел повторов достигнут, выход не получен." : ""}`
      : "";
    for (const role of ["once", "retry", "series"])
      $(role).disabled = s.running;
    $("pause").hidden = !s.running && !s.paused;
    $("pause").textContent = s.paused ? "Продолжить" : "Пауза";
    $("attempts").textContent = s.completed;
    $("delivered").textContent = s.delivered;
    $("fidelity").textContent = s.delivered
      ? (s.fidelitySum / s.delivered).toFixed(4)
      : "—";
    $("counts").textContent =
      `Потеряно фотонов: ${s.losses}. Отказов измерителя: ${s.bellFailures}. Проверок пройдено: ${s.checksPassed} из ${s.delivered} полученных выходов.`;
    $("time").textContent =
      `Физическое время завершённых попыток: ${ms(s.physicalSeconds)}. Время последнего сообщения при доставке: ${ms(m.messageSeconds)}. Полное хранение успешной попытки: ${ms(m.memorySeconds)}.`;
    const indicators = $("indicators");
    if (indicators.dataset.completed !== String(s.completed)) {
      indicators.replaceChildren(
        ...s.records.map((r) => {
          const el = root.ownerDocument.createElement("span");
          el.className =
            r.status === "delivered"
              ? "limits-delivered"
              : r.status === "photon-loss"
                ? "limits-loss"
                : "limits-bell-failure";
          el.textContent =
            r.status === "delivered"
              ? "●"
              : r.status === "photon-loss"
                ? "×"
                : "!";
          el.title = `Попытка ${r.number}: ${statusNames[r.status]}${r.status === "delivered" ? `; F=${r.fidelity.toFixed(4)}, проверка ${r.checkPassed ? "пройдена" : "не пройдена"}` : ""}`;
          el.setAttribute("aria-label", el.title);
          return el;
        }),
      );
      indicators.dataset.completed = s.completed;
    }
    $("parameters").textContent =
      `${equipmentNames.channel[c.channel]}: L=${p.distanceKm} км, α=${p.alphaDbPerKm} дБ/км, c=${p.signalKmPerSecond} км/с. T₂=${p.t2Seconds === Infinity ? "∞" : ms(p.t2Seconds)}; v=${p.quality}; ηБелл=${p.bellEfficiency}. Учебные времена: подготовка ${ms(p.preparationSeconds)}, измерение ${ms(p.bellSeconds)}.`;
    $("predictions").textContent =
      `Вероятность выживания фотона: ${m.photonProbability.toFixed(6)}. Вероятность получить выход за попытку: ${m.successProbability.toFixed(6)}. Ожидается попыток до выхода: ${number(m.expectedAttempts)}. Теоретическая средняя условная fidelity равномерного ансамбля: ${m.meanConditionalFidelity.toFixed(4)}.`;
    $("timing").textContent =
      `Последнее сообщение τ=${ms(m.messageSeconds)}; распределение с подтверждением 2τ=${ms(m.distributionSeconds)}; память до последнего сообщения ${ms(m.memoryBeforeMessageSeconds)}; память всего ${ms(m.memorySeconds)}. exp(−t/T₂)=${m.coherence.toFixed(6)}. Среднее время до первого выхода: ${ms(m.expectedWaitSeconds)}.`;
    $("rates").textContent =
      `Ожидаемая скорость последовательных попыток: ${number(m.ratePerSecond)} выходов/с. По завершённым попыткам: ${s.physicalSeconds > 0 ? number(s.delivered / s.physicalSeconds) : "—"} выходов/с. Скорость не равна частоте кадров анимации и не учитывает порог полезного качества.`;
    if (managed) $("pause").hidden = true;
    syncFrame();
  }
  function mount(container) {
    if (destroyed || root)
      throw new Error("Create a fresh experiment instance");
    root = container;
    root.classList.add("state-transfer", "limits-transfer");
    root.innerHTML = template;
    events = new root.ownerDocument.defaultView.AbortController();
    const on = (role, type, fn) =>
      $(role).addEventListener(type, fn, { signal: events.signal });
    for (const role of ["channel", "memory", "source", "bell", "count"])
      on(role, "change", () => controller.configure({ [role]: $(role).value }));
    on("seed", "change", () => {
      const seed = Number($("seed").value);
      if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
        $("error").textContent =
          "Seed должен быть целым числом от 0 до 4294967295.";
        return;
      }
      $("error").textContent = "";
      controller.configure({ seed });
    });
    root
      .querySelectorAll("[data-mode]")
      .forEach((button) =>
        button.addEventListener(
          "click",
          () => controller.configure({ mode: button.dataset.mode }),
          { signal: events.signal },
        ),
      );
    on("once", "click", () => controller.start("once"));
    on("retry", "click", () => controller.start("until-success"));
    on("series", "click", () => controller.start("series"));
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
        root.classList.remove("state-transfer", "limits-transfer");
        root = null;
      }
    },
  };
}
