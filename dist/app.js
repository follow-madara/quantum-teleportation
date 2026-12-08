import { createController } from "./controller.js";
import { steps, descriptions } from "./content.js";
import { createGuided } from "./guided.js";
import { template } from "./template.js";

// The adapter owns DOM and rendering resources; the controller owns experiment state.
let nextInstance = 0;
export function createExperiment({
  sceneFactory = async (host) => (await import("./scene.js")).createScene(host),
} = {}) {
  const controller = createController(),
    prefix = `teleportation-${++nextInstance}-`;
  function scopeIds() {
    for (const el of container.querySelectorAll("[id]:not([data-local-id])")) {
      el.dataset.localId = el.id;
      el.id = prefix + el.id;
    }
    for (const label of container.querySelectorAll("label[for]")) {
      const name = label.getAttribute("for");
      if (!name.startsWith(prefix)) label.setAttribute("for", prefix + name);
    }
  }
  let container = null,
    scene = null,
    guide = null,
    raf = null,
    last = null,
    unsubscribe = null,
    events = null,
    observer = null,
    generation = 0,
    sweepData = [];
  const urls = new Set();
  const $ = (id) => container.querySelector(`[data-local-id="${id}"]`);
  function listen(target, type, fn) {
    target.addEventListener(type, fn, { signal: events.signal });
  }
  function settings() {
    return controller.getState().settings;
  }
  function setStep(n) {
    controller.setStep(n);
  }
  function update() {
    const { step, outcome, mode, result, settings: s } = controller.getState();
    container
      .querySelectorAll("[data-mode]")
      .forEach((button) => {
        const selected = button.dataset.mode === mode;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
    $("sweep").value = controller.getState().sweep;
    $("research").hidden = mode !== "research";
    $("pageTitle").textContent =
      mode === "learn"
        ? "Первая телепортация"
        : mode === "lab"
          ? "Свободный эксперимент"
          : "Точность передачи";
    $("intro").textContent =
      mode === "research"
        ? "Меняйте шум и качество пары. Исследуйте зависимости точности и сохраняйте результаты."
        : mode === "lab"
          ? "Выберите состояние, измените условия и проследите, что происходит на каждом шаге."
          : "Подготовьте запутанную пару, выполните измерение и помогите Бобу восстановить исходное состояние.";
    $("auto").textContent = controller.getState().auto ? "Ⅱ" : "▶";
    $("auto").setAttribute(
      "aria-label",
      controller.getState().auto
        ? "Остановить воспроизведение"
        : "Автоматическое воспроизведение",
    );
    for (const id of ["theta", "phi"]) $(id).value = (s[id] * 180) / Math.PI;
    $("quality").value = s.quality * 100;
    $("noise").value = s.noise;
    $("strength").value = s.strength * 100;
    $("correct").checked = s.correct;
    $("thetaValue").textContent = `${$("theta").value}°`;
    $("phiValue").textContent = `${$("phi").value}°`;
    $("qualityValue").textContent = `${$("quality").value}%`;
    $("strengthValue").textContent = `${$("strength").value}%`;
    $("strengthRow").hidden = s.noise === "none";
    $("formula").textContent =
      `|ψ⟩ = ${Math.cos(s.theta / 2).toFixed(2)}|0⟩ + eⁱφ ${Math.sin(s.theta / 2).toFixed(2)}|1⟩`;
    container.querySelector(".result-strip").hidden = false;
    $("remeasure").hidden = false;
    container.querySelector(".step-caption").lastChild.textContent = " / 06";
    container.querySelector(".qubit-labels").style.opacity = "1";
    container
      .querySelectorAll(".qubit-labels>div")
      .forEach((el) => (el.style.visibility = "visible"));
    const d = descriptions[step];
    $("stepNumber").textContent = String(step + 1).padStart(2, "0");
    $("stepTitle").textContent = d[0];
    $("stepText").textContent = d[1];
    $("insightTitle").textContent = d[2];
    $("insightText").textContent = d[3];
    $("measurement").hidden = step < 3;
    container.querySelectorAll("[data-outcome]").forEach((b) => {
      const i = Number(b.dataset.outcome);
      b.classList.toggle("active", i === outcome);
      b.disabled = result.branches[i].p < 1e-12;
      b.title = `Вероятность ${(result.branches[i].p * 100).toFixed(1)}%`;
    });
    const corrections = [
      "I — без изменения",
      "X — переворот",
      "Z — смена фазы",
      "X и Z",
    ];
    $("outcomeText").textContent =
      `Вероятность: ${(result.branches[outcome].p * 100).toFixed(1)}%. Коррекция: ${corrections[outcome]}.`;
    const f = Math.max(0, Math.min(1, result.fidelity)) * 100;
    $("fidelity").innerHTML = `${f.toFixed(f > 99.95 ? 0 : 1)}<span>%</span>`;
    $("fidelityBar").style.width = `${f}%`;
    $("resultText").textContent =
      f > 99.95
        ? "Исходное состояние восстанавливается точно."
        : !s.correct
          ? "Коррекция отключена. Показан средний результат по всем исходам."
          : "Шум или качество пары изменяют состояние. Показана средняя точность.";
    $("steps").innerHTML = steps
      .map(
        (name, i) =>
          `<button data-step="${i}" class="${i === step ? "active" : i < step ? "done" : ""}" aria-current="${i === step ? "step" : "false"}"><span><b>${String(i + 1).padStart(2, "0")}</b>${i < 5 ? "<i></i>" : ""}</span>${name}</button>`,
      )
      .join("");
    $("back").disabled = step === 0;
    $("next").textContent =
      step === 0
        ? "Начать передачу"
        : step === 5
          ? "Повторить"
          : "Следующий шаг";
    scene?.update(...controller.getFrame());
    $("challengeTitle").textContent = s.correct
      ? "А если убрать коррекцию?"
      : "Что изменит шум?";
    $("challengeText").textContent = s.correct
      ? "Сможет ли Боб восстановить любое состояние без инструкции Алисы?"
      : "Включите дефазирование и сравните передачу |0⟩ и |+⟩.";
    guide?.render(mode, s);
    if (mode === "research") drawChart();
  }
  function drawChart() {
    const kind = controller.getState().sweep;
    sweepData = controller.getSweep();
    const c = $("chart"),
      w = c.clientWidth || 900,
      h = c.clientHeight || 280,
      dpr = Math.min(devicePixelRatio, 2);
    c.width = w * dpr;
    c.height = h * dpr;
    const ctx = c.getContext("2d");
    ctx.scale(dpr, dpr);
    const l = 52,
      r = w - 22,
      t = 24,
      b = h - 40;
    ctx.font = "12px Segoe UI";
    ctx.fillStyle = "#a9aaac";
    ctx.strokeStyle = "#343537";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = b - ((b - t) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(l, y);
      ctx.lineTo(r, y);
      ctx.stroke();
      ctx.fillText(`${i * 25}%`, 9, y + 4);
    }
    for (let i = 0; i <= 5; i++) {
      const x = l + ((r - l) * i) / 5;
      ctx.fillText(`${i * 20}%`, x - 10, b + 22);
    }
    const g = ctx.createLinearGradient(0, t, 0, b);
    g.addColorStop(0, "#c4c6c82a");
    g.addColorStop(1, "#c4c6c802");
    ctx.beginPath();
    ctx.moveTo(l, b);
    for (const [x, y] of sweepData)
      ctx.lineTo(l + x * (r - l), b - y * (b - t));
    ctx.lineTo(r, b);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    for (const [x, y] of sweepData)
      ctx.lineTo(l + x * (r - l), b - y * (b - t));
    ctx.strokeStyle = "#e4e5e6";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    $("chartNote").textContent =
      `По горизонтали: ${kind === "quality" ? "параметр качества пары v" : "сила выбранного канала p"}. По вертикали: fidelity. ${kind === "quality" ? "Остальные настройки сохранены." : "Шум действует на кубит Боба до операций Алисы. Качество пары сохранено."}`;
  }
  function tick(ts) {
    raf = null;
    if (!container || controller.getState().paused) return;
    const dt = last === null ? 0 : (ts - last) / 1000;
    last = ts;
    controller.advance(dt);
    raf = requestAnimationFrame(tick);
  }
  function pause() {
    if (!container) return;
    controller.pause();
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    last = null;
    scene?.pause?.();
  }
  function resume() {
    if (!container) return;
    controller.resume();
    last = null;
    scene?.resume?.();
    if (raf === null) raf = requestAnimationFrame(tick);
  }
  function reset() {
    if (!container) return;
    controller.reset();
    scene?.reset();
  }
  function destroy() {
    if (!container) return;
    generation++;
    pause();
    events.abort();
    observer.disconnect();
    unsubscribe();
    guide.destroy();
    scene?.dispose();
    scene = null;
    guide = null;
    for (const url of urls) URL.revokeObjectURL(url);
    urls.clear();
    $("helpDialog").close();
    container.replaceChildren();
    container.classList.remove("guided", "cinema", "teleportation-experiment");
    container = null;
    controller.destroy();
  }
  async function mount(host) {
    if (container) throw new Error("Experiment already mounted");
    if (disposed)
      throw new Error("Experiment was destroyed; create a new instance");
    container = host;
    container.classList.add("teleportation-experiment");
    container.innerHTML = template;
    scopeIds();
    events = new AbortController();
    const version = ++generation;
    for (const id of [
      "theta",
      "phi",
      "quality",
      "noise",
      "strength",
      "correct",
    ])
      listen($(id), "input", () =>
        controller.configure({
          theta: (Number($("theta").value) * Math.PI) / 180,
          phi: (Number($("phi").value) * Math.PI) / 180,
          quality: Number($("quality").value) / 100,
          noise: $("noise").value,
          strength: Number($("strength").value) / 100,
          correct: $("correct").checked,
        }),
      );
    container.querySelectorAll("[data-preset]").forEach((b) =>
      listen(b, "click", () => {
        const p = b.dataset.preset;
        controller.configure({
          theta: p === "0" ? 0 : p === "1" ? Math.PI : Math.PI / 2,
          phi: p === "i" ? Math.PI / 2 : 0,
        });
      }),
    );
    listen($("steps"), "click", (e) => {
      const b = e.target.closest("[data-step]");
      if (b) setStep(Number(b.dataset.step));
    });
    listen($("back"), "click", () => setStep(controller.getState().step - 1));
    listen($("next"), "click", () =>
      setStep((controller.getState().step + 1) % 6),
    );
    listen($("auto"), "click", () => controller.toggleAuto());
    container
      .querySelectorAll("[data-outcome]")
      .forEach((b) =>
        listen(b, "click", () =>
          controller.selectOutcome(Number(b.dataset.outcome)),
        ),
      );
    listen($("remeasure"), "click", () => controller.measure());
    listen($("reset"), "click", reset);
    listen($("challenge"), "click", () => {
      if (settings().correct) controller.configure({ correct: false });
      else
        controller.configure({
          correct: true,
          noise: "phase",
          strength: 0.7,
          theta: Math.PI / 2,
          phi: 0,
        });
      setStep(5);
    });
    container
      .querySelectorAll("[data-mode]")
      .forEach((b) =>
        listen(b, "click", () => controller.setMode(b.dataset.mode)),
      );
    for (const id of ["help", "details"])
      listen($(id), "click", () => $("helpDialog").showModal());
    listen($("closeDialog"), "click", () => $("helpDialog").close());
    listen($("helpDialog"), "click", (e) => {
      if (e.target === $("helpDialog")) {
        const r = e.target.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          e.target.close();
      }
    });
    listen($("sweep"), "change", () => controller.setSweep($("sweep").value));
    listen($("export"), "click", () => {
      drawChart();
      const s = settings(),
        csv =
          `# theta_deg=${(s.theta * 180) / Math.PI}, phi_deg=${(s.phi * 180) / Math.PI}, quality=${s.quality}, correction=${s.correct}, sweep=${$("sweep").value}, fixed_noise=${s.noise}, fixed_strength=${s.strength}\nparameter,fidelity\n` +
          sweepData.map((v) => v.join(",")).join("\n");
      for (const previous of urls) URL.revokeObjectURL(previous);
      urls.clear();
      const u = URL.createObjectURL(
        new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
      );
      urls.add(u);
      const a = document.createElement("a");
      a.href = u;
      a.download = "teleportation-experiment.csv";
      a.click();
    });
    listen($("cameraReset"), "click", () => scene?.reset());
    let resumeWhenVisible = false;
    listen(container.ownerDocument, "visibilitychange", () => {
      if (container.ownerDocument.hidden) {
        resumeWhenVisible = !controller.getState().paused;
        pause();
      } else if (resumeWhenVisible) {
        resumeWhenVisible = false;
        resume();
      }
    });
    observer = new ResizeObserver(() => {
      if (container && controller.getState().mode === "research") drawChart();
    });
    observer.observe(container);
    guide = createGuided({
      container,
      controller,
      scopeIds,
      openLab: () => controller.setMode("lab"),
    });
    unsubscribe = controller.subscribe(update);
    update();
    resume();
    try {
      const created = await sceneFactory($("scene"));
      if (!container || version !== generation) {
        created.dispose();
        return;
      }
      scene = created;
      if (controller.getState().paused) scene.pause?.();
      update();
    } catch (e) {
      if (container && version === generation) {
        console.error("3D scene unavailable:", e);
        $("sceneFallback").hidden = false;
        $("cameraReset").disabled = true;
      }
    }
  }
  let disposed = false;
  return {
    mount,
    pause,
    resume,
    reset,
    destroy() {
      if (disposed) return;
      destroy();
      disposed = true;
    },
    getState: controller.getState,
  };
}
