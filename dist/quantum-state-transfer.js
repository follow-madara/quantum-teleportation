import { createJourneyController } from "./journey-controller.js";
import { createJourneyView } from "./journey-view.js";
const owners = new WeakMap();
// One mount session owns one controller tree, one RAF, one visibility listener.
// destroy() ends that session; the same facade can mount a fresh one elsewhere.
export function createQuantumStateTransfer({
  seed = 42,
  viewFactory = createJourneyView,
} = {}) {
  let root = null,
    controller = null,
    view = null,
    events = null,
    unsubscribe = null,
    raf = null,
    last = null,
    generation = 0,
    snapshot = { mounted: false };
  function syncFrame() {
    if (!controller) return;
    if (controller.getState().running) {
      if (raf === null) {
        const session = generation;
        raf = root.ownerDocument.defaultView.requestAnimationFrame((time) =>
          tick(time, session),
        );
      }
    } else {
      if (raf !== null)
        root.ownerDocument.defaultView.cancelAnimationFrame(raf);
      raf = null;
      last = null;
    }
  }
  function tick(ts, session) {
    if (session !== generation || !controller) return;
    raf = null;
    const dt = last === null ? 0 : (ts - last) / 1000;
    last = ts;
    controller?.advance(dt);
    syncFrame();
  }
  function destroy() {
    if (!root) return;
    generation++;
    const host = root,
      win = host.ownerDocument.defaultView;
    if (raf !== null) win.cancelAnimationFrame(raf);
    raf = null;
    last = null;
    events?.abort();
    unsubscribe?.();
    try {
      view?.destroy();
    } finally {
      controller?.destroy();
      snapshot = { ...controller?.getState(), mounted: false };
      host.replaceChildren();
      host.classList.remove("qst-experiment", "qst-paused");
      owners.delete(host);
      root = controller = view = events = unsubscribe = null;
    }
  }
  function mount(container) {
    if (root)
      throw new Error(
        "Already mounted: destroy before moving to another container",
      );
    if (
      !container?.ownerDocument?.defaultView ||
      typeof container.replaceChildren !== "function"
    )
      throw new TypeError("Expected a DOM container");
    if (owners.has(container))
      throw new Error("This container already hosts Quantum State Transfer");
    root = container;
    generation++;
    owners.set(root, true);
    try {
      controller = createJourneyController({ seed });
      events = new root.ownerDocument.defaultView.AbortController();
      view = viewFactory({ container: root, controller });
      if (!view || typeof view.destroy !== "function")
        throw new TypeError("A view must provide destroy()");
      unsubscribe = controller.subscribe(syncFrame);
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
      if (root.ownerDocument.hidden) controller.pause();
      syncFrame();
    } catch (error) {
      destroy();
      throw error;
    }
    return api;
  }
  const api = {
    mount,
    destroy,
    pause() {
      controller?.pause();
    },
    resume() {
      controller?.resume();
    },
    reset() {
      controller?.reset();
    },
    restart() {
      controller?.restart();
    },
    goTo(step) {
      controller?.goTo(step);
    },
    next() {
      return controller?.next() ?? false;
    },
    previous() {
      return controller?.previous() ?? false;
    },
    getState() {
      return controller
        ? { ...controller.getState(), mounted: true }
        : structuredClone(snapshot);
    },
  };
  return api;
}
