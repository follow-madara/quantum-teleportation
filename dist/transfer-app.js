import { createTransferController } from "./transfer-controller.js";
import { stages, template } from "./transfer-content.js";
export function createTransferExperiment({
  controller = createTransferController(),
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
      copy = stages[s.stage],
      busy = s.running || (s.stage > 0 && s.stage < 5);
    $("basis").value = s.basis;
    $("mode").value = s.mode;
    $("count").value = s.count;
    for (const role of ["basis", "mode", "count"]) $(role).disabled = busy;
    $("countLabel").hidden = s.mode !== "series";
    $("apparatus").dataset.stage = s.stage;
    root
      .querySelectorAll("[data-device]")
      .forEach((el, i) =>
        el.classList.toggle("is-active", i === [0, 1, 1, 2, 2, 3][s.stage]),
      );
    $("source").textContent = s.stage === 0 ? "?" : "● ?";
    $("qubit").hidden = s.stage !== 1;
    $("aliceBasis").textContent = `Измеритель ${s.basis}`;
    $("aliceBit").textContent = s.bit === null ? "—" : s.bit;
    $("packet").textContent = s.receivedBit === null ? "—" : s.receivedBit;
    $("bob").textContent =
      s.bobState === null
        ? "—"
        : `${s.receivedBit === 0 ? "+" : "−"}${s.basis} · новый кубит`;
    $("check").textContent = s.check
      ? s.check.passed
        ? "✓ Пройдена"
        : "× Не пройдена"
      : "—";
    $("check").dataset.passed = s.check ? String(s.check.passed) : "";
    $("title").textContent = copy.title;
    $("text").textContent = copy.text;
    $("progress").textContent =
      s.mode === "series"
        ? `Серия: ${s.completed} из ${s.count} завершено`
        : `Испытание ${s.stage === 5 ? s.completed : s.completed + 1} · операция ${s.stage} из 5`;
    $("verdict").textContent = s.check
      ? s.check.passed
        ? "Проверка пройдена. Это случайный исход проверки, а не доказательство точного восстановления."
        : "Проверка не пройдена: этот запуск обнаружил отличие от исходного состояния."
      : "";
    $("next").hidden = s.mode !== "single";
    $("next").disabled = s.running || s.paused;
    $("next").textContent =
      s.stage === 0 || s.stage === 5
        ? "Подать новый кубит"
        : [
            "",
            "Измерить",
            "Передать бит",
            "Подготовить кубит Боба",
            "Проверить",
          ][s.stage];
    $("play").hidden = s.running;
    $("play").textContent =
      s.mode === "series" ? "Запустить новую серию" : "Показать автоматически";
    $("pause").hidden = !s.running && !s.paused;
    $("pause").textContent = s.paused ? "Продолжить" : "Пауза";
    // The sequence, rather than a chart, is the main view of accumulated results.
    const indicators = $("indicators");
    if (
      indicators.children.length !== s.records.length ||
      indicators.dataset.completed !== String(s.completed)
    ) {
      indicators.replaceChildren(
        ...s.records.map((r) => {
          const el = root.ownerDocument.createElement("span");
          el.className = r.passed ? "transfer-pass" : "transfer-fail";
          el.textContent = r.passed ? "✓" : "×";
          el.title = `Испытание ${r.number}: ${r.passed ? "проверка пройдена" : "проверка не пройдена"}`;
          el.setAttribute("aria-label", el.title);
          return el;
        }),
      );
      indicators.dataset.completed = s.completed;
    }
    $("summary").textContent = s.completed
      ? `Завершено: ${s.completed}. Пройдено: ${s.passed}. Не пройдено: ${s.completed - s.passed}.${s.completed > 300 ? " Показаны последние 300 индикаторов." : ""}`
      : "Пока нет завершённых испытаний.";
    $("numbers").textContent = s.completed
      ? `Средняя fidelity: ${(s.fidelitySum / s.completed).toFixed(4)}. Доля пройденных проверок: ${(s.passed / s.completed).toFixed(4)}. Ориентир для большого равномерного ансамбля: 2/3 ≈ 0.6667.${s.check ? ` Fidelity последнего испытания и вероятность пройти проверку: ${s.check.fidelity.toFixed(4)}.` : ""}`
      : "Численные результаты появятся после проверки.";
    if (managed) $("pause").hidden = true;
    syncFrame();
  }
  function mount(container) {
    if (destroyed || root)
      throw new Error("Create a fresh experiment instance to mount");
    root = container;
    root.classList.add("state-transfer");
    root.innerHTML = template;
    events = new root.ownerDocument.defaultView.AbortController();
    const on = (role, type, fn) =>
      $(role).addEventListener(type, fn, { signal: events.signal });
    for (const role of ["basis", "mode", "count"])
      on(role, "change", () => controller.configure({ [role]: $(role).value }));
    on("next", "click", () => controller.next());
    on("play", "click", () => controller.play());
    on("pause", "click", () =>
      controller.getState().paused ? controller.resume() : controller.pause(),
    );
    on("reset", "click", () => controller.reset());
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
        root.classList.remove("state-transfer");
        root = null;
      }
    },
  };
}
