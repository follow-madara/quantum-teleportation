import { steps, labNames, sources, shell } from "./journey-content.js";
import { createTransferExperiment } from "./transfer-app.js";
import { createTeleportExperiment } from "./teleport-transfer-app.js";
import { createSwappingExperiment } from "./swapping-app.js";
import { createLimitationsExperiment } from "./limitations-app.js";
export function createJourneyView({ container, controller }) {
  const doc = container.ownerDocument,
    events = new doc.defaultView.AbortController(),
    adapters = [];
  let unsubscribe = () => {},
    disposed = false;
  function cleanup() {
    if (disposed) return;
    disposed = true;
    unsubscribe();
    events.abort();
    for (const adapter of adapters) adapter.destroy();
    container.replaceChildren();
    container.classList.remove("qst-experiment", "qst-paused");
  }
  try {
    container.classList.add("qst-experiment");
    container.innerHTML = shell;
    const $ = (role) => container.querySelector(`[data-qst="${role}"]`);
    const navButtons = steps.map((step, i) => {
      const button = doc.createElement("button");
      button.textContent = `${i + 1}. ${step.title}`;
      button.dataset.step = step.id;
      button.addEventListener("click", () => controller.goTo(step.id), {
        signal: events.signal,
      });
      $("navigation").append(button);
      return button;
    });
    const hosts = {};
    for (const [key, factory] of Object.entries({
      classical: createTransferExperiment,
      quantum: createTeleportExperiment,
      swapping: createSwappingExperiment,
      limitations: createLimitationsExperiment,
    })) {
      const host = doc.createElement("fieldset");
      host.className = "qst-lab";
      host.dataset.lab = key;
      const legend = doc.createElement("legend");
      legend.textContent = labNames[key];
      host.append(legend);
      const body = doc.createElement("div");
      host.append(body);
      $("labs").append(host);
      hosts[key] = host;
      const adapter = factory({
        controller: controller.lab(key),
        managed: true,
      });
      adapters.push(adapter);
      adapter.mount(body);
    }
    for (const [title, url] of sources) {
      const li = doc.createElement("li"),
        a = doc.createElement("a");
      a.textContent = title;
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      li.append(a);
      $("sources").append(li);
    }
    const on = (role, fn) =>
      $(role).addEventListener("click", fn, { signal: events.signal });
    on("previous", () => controller.previous());
    on("next", () => controller.next());
    on("continue", () => controller.next());
    on("pause", () =>
      controller.getState().paused ? controller.resume() : controller.pause(),
    );
    on("reset", () => controller.reset());
    on("restart", () => controller.restart());
    let displayed = null;
    function render() {
      const s = controller.getState(),
        chapter = steps[s.index];
      container.classList.toggle("qst-paused", s.paused);
      if (displayed !== s.step) {
        $("body").innerHTML = chapter.body;
        displayed = s.step;
      }
      $("title").textContent = `${s.index + 1}. ${chapter.title}`;
      $("goal").textContent = chapter.goal;
      $("hint").textContent = s.paused
        ? "Общая пауза. Навигация доступна; для работы приборов нажмите «Продолжить»."
        : s.ready
          ? "Этап можно завершить кнопкой «Далее»."
          : chapter.hint;
      $("progress").textContent =
        `Этап ${s.index + 1} / ${steps.length} · выполнено заданий ${s.completed.length} / ${steps.length}`;
      $("completion").textContent = s.finished
        ? "Весь сценарий пройден. Можно повторить опыт или открыть любой этап."
        : "";
      $("previous").disabled = s.index === 0;
      for (const role of ["next", "continue"]) {
        $(role).disabled =
          !s.ready ||
          (s.index === steps.length - 1 && s.completed.includes(chapter.id));
        $(role).textContent =
          s.index === steps.length - 1 ? "Завершить этап" : "Далее";
      }
      $("pause").textContent = s.paused ? "Продолжить" : "Пауза";
      for (const [i, button] of navButtons.entries()) {
        button.setAttribute("aria-current", i === s.index ? "step" : "false");
        button.dataset.completed = String(s.completed.includes(steps[i].id));
      }
      for (const [key, host] of Object.entries(hosts)) {
        host.hidden = key !== s.activeLab;
        host.disabled = s.paused;
        host.inert = s.paused;
      }
    }
    unsubscribe = controller.subscribe(render);
    render();
    return { destroy: cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}
