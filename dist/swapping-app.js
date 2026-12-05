import { createSwappingController } from "./swapping-controller.js";
import { stages, situations, template } from "./swapping-content.js";
const binary = (n) => n.toString(2).padStart(2, "0");
export function createSwappingExperiment({
  controller = createSwappingController(),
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
      copy = stages[s.stage];
    $("apparatus").dataset.stage = s.stage;
    const active =
      s.stage === 1
        ? ["C", "A", "B"]
        : s.stage === 2
          ? ["bell"]
          : s.stage === 3
            ? ["B"]
            : s.stage === 4
              ? ["B"]
              : [];
    root
      .querySelectorAll("[data-device]")
      .forEach((el) =>
        el.classList.toggle("is-active", active.includes(el.dataset.device)),
      );
    $("channel").checked = c.channel;
    $("channel").disabled = s.running || ![0, 5].includes(s.stage);
    const gateAllowed =
      !s.running &&
      (s.stage <= 1 || (s.stage === 3 && s.received !== null) || s.stage === 5);
    for (const gate of ["x", "z"]) {
      $(gate).checked = c[gate];
      $(gate).disabled = !gateAllowed;
    }
    $("pairStatus").textContent =
      s.stage === 0
        ? "Пары не подготовлены"
        : s.stage === 1
          ? "CA₁ и A₂B подготовлены"
          : "Кубиты A₁ и A₂ измерены";
    $("alice").textContent =
      s.outcome === null ? "Не выполнено" : `Результат ${binary(s.outcome)}`;
    $("message").textContent =
      s.received !== null
        ? `Классическая запись A → B: ${binary(s.received)} доставлено`
        : !c.channel
          ? "Классический канал отключён · коррекция фиксируется до измерения"
          : "Классическая запись A → B: ещё не доставлена";
    $("message").classList.toggle("message-delivered", s.received !== null);
    $("applied").textContent = s.applied
      ? `Выполнено: ${[s.applied.x ? "X" : "", s.applied.z ? "Z" : ""].filter(Boolean).join(" → ") || "I — без коррекции"}`
      : "Коррекция не выполнена";
    $("progress").textContent = `Ручной протокол · шаг ${s.stage} из 5`;
    $("title").textContent = copy.title;
    $("text").textContent = copy.text;
    $("witness").textContent = s.witness
      ? `Доступное состояние C–B: Bell fidelity ${s.witness.fidelity.toFixed(4)}. ${s.witness.detected ? "F > 1/2: запутанность подтверждена свидетелем модели." : "F ≤ 1/2: этот свидетель не выявил запутанность."}`
      : "Подготовьте систему для расчёта свидетеля.";
    $("next").disabled = s.running || s.paused;
    $("next").textContent =
      s.stage === 0 || s.stage === 5
        ? "Подготовить две новые Bell-пары"
        : [
            "",
            "Измерить A₁ и A₂ в базисе Белла",
            "Передать результат Бобу",
            "Применить выбранные X/Z",
            "Проверить корреляции C–B",
          ][s.stage];
    $("pause").hidden = !s.running && !s.paused;
    $("pause").textContent = s.paused ? "Продолжить" : "Пауза";
    for (const role of ["situation", "basisC", "basisB", "count"]) {
      $(role).value = c[role];
      $(role).disabled = s.running;
    }
    $("situation").querySelector('[value="unrecorded"]').disabled = s.stage < 2;
    $("situation").querySelector('[value="completed"]').disabled =
      !s.canComplete;
    $("start").disabled =
      s.running ||
      s.stage === 0 ||
      (c.situation === "unrecorded" && s.stage < 2) ||
      (c.situation === "completed" && !s.canComplete);
    const selected = s.runs[c.situation];
    $("start").textContent = s.running
      ? `Новых приготовлений: ${selected.prepared} / ${c.count}`
      : "Запустить совместные измерения";
    $("theory").textContent = s.theory
      ? `${situations[c.situation]}: теоретическая Bell fidelity ${s.theory.fidelity.toFixed(4)} (${s.theory.detected ? "свидетель подтверждает запутанность" : "свидетель не выявляет запутанность"}). Ожидаемая корреляция ${c.basisC}/${c.basisB}: ${s.theory.correlation.toFixed(2)}.`
      : "Теоретические вероятности появятся после подготовки.";
    const resultRoot = $("results"),
      signature = JSON.stringify([
        c.basisC,
        c.basisB,
        c.count,
        ...Object.values(s.runs).map((run) => run.prepared),
      ]);
    if (resultRoot.dataset.signature !== signature) {
      resultRoot.replaceChildren(
        ...Object.entries(s.runs).map(([name, run]) => {
          const panel = root.ownerDocument.createElement("section");
          panel.className = "swapping-result";
          const title = root.ownerDocument.createElement("h3");
          title.textContent = situations[name];
          panel.append(title);
          const grid = root.ownerDocument.createElement("div");
          grid.className = "swapping-sequences";
          const labels = root.ownerDocument.createElement("div");
          labels.className = "swapping-row-labels";
          for (const label of [`C · ${c.basisC}`, `B · ${c.basisB}`]) {
            const el = root.ownerDocument.createElement("span");
            el.textContent = label;
            labels.append(el);
          }
          grid.append(labels);
          const sequence = root.ownerDocument.createElement("div");
          sequence.className = "swapping-sequence";
          for (const [index, record] of run.records.entries()) {
            const pair = root.ownerDocument.createElement("div");
            pair.className = "swapping-sample";
            for (const who of ["c", "b"]) {
              const el = root.ownerDocument.createElement("span");
              el.textContent = record[who];
              el.dataset.bit = record[who];
              el.title = `Новое приготовление ${index + 1}, ${who.toUpperCase()}: ${record[who]}`;
              el.setAttribute("aria-label", el.title);
              pair.append(el);
            }
            sequence.append(pair);
          }
          grid.append(sequence);
          panel.append(grid);
          const summary = root.ownerDocument.createElement("p"),
            n = run.records.length;
          summary.textContent = n
            ? `Свежих приготовлений: ${run.prepared}. Совпали: ${run.same}, различаются: ${n - run.same}. Корреляция: ${run.correlation.toFixed(3)}. Локально единиц: C — ${run.cOnes}/${n}, B — ${run.bOnes}/${n}.`
            : "Серия ещё не запускалась.";
          panel.append(summary);
          return panel;
        }),
      );
      resultRoot.dataset.signature = signature;
    }
    $("branchDetails").textContent =
      s.stage === 0
        ? "Ветви ещё не вычислены."
        : `Вычисленные вероятности ветвей: ${s.branchProbabilities.map((p, i) => `${binary(i)} — ${p.toFixed(4)}`).join(", ")}.`;
    $("conditional").textContent =
      s.conditionalFidelity === null
        ? "Условное состояние появится после измерения Белла."
        : `Bell fidelity условной ветви текущего ручного опыта: ${s.conditionalFidelity.toFixed(4)}. До доставки записи эта ветвь не является доступным состоянием удалённых участников. Для выбранной серии P(00), P(01), P(10), P(11): ${s.theory.probabilities.map((p) => p.toFixed(4)).join(", ")}.`;
    if (managed) $("pause").hidden = true;
    syncFrame();
  }
  function mount(container) {
    if (destroyed || root)
      throw new Error("Create a fresh experiment instance");
    root = container;
    root.classList.add("state-transfer", "swapping-transfer");
    root.innerHTML = template;
    events = new root.ownerDocument.defaultView.AbortController();
    const on = (role, type, fn) =>
      $(role).addEventListener(type, fn, { signal: events.signal });
    on("next", "click", () => controller.next());
    on("reset", "click", () => controller.reset());
    on("start", "click", () => controller.start());
    on("pause", "click", () =>
      controller.getState().paused ? controller.resume() : controller.pause(),
    );
    on("channel", "change", () => controller.setChannel($("channel").checked));
    for (const gate of ["x", "z"])
      on(gate, "change", () =>
        controller.chooseGates({ x: $("x").checked, z: $("z").checked }),
      );
    for (const role of ["situation", "basisC", "basisB", "count"])
      on(role, "change", () =>
        controller.configureDetector({ [role]: $(role).value }),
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
        root.classList.remove("state-transfer", "swapping-transfer");
        root = null;
      }
    },
  };
}
