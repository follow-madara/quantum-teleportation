import { seededRandom } from "./network.js";
import {
  resolveEquipment,
  modelMetrics,
  samplePhysicalAttempt,
  coherenceAt,
} from "./limitations-physics.js";
const config = () => ({
  mode: "limited",
  channel: "long",
  memory: "short",
  source: "imperfect",
  bell: "partial",
  seed: 42,
  count: 100,
});
const initial = (c = config(), paused = false) => ({
  config: c,
  paused,
  running: false,
  runKind: null,
  runCompleted: 0,
  phase: "idle",
  phaseProgress: 0,
  photon: null,
  outcome: null,
  coherence: null,
  messageElapsedSeconds: 0,
  last: null,
  attempts: 0,
  completed: 0,
  losses: 0,
  bellFailures: 0,
  delivered: 0,
  checksPassed: 0,
  fidelitySum: 0,
  physicalSeconds: 0,
  records: [],
  stopReason: null,
  metrics: modelMetrics(resolveEquipment(c)),
});
export function createLimitationsController() {
  let state = initial(),
    random = seededRandom(state.config.seed),
    pending = null,
    elapsed = 0,
    destroyed = false;
  const listeners = new Set(),
    emit = () => {
      for (const fn of listeners) fn();
    };
  function begin() {
    pending = samplePhysicalAttempt(resolveEquipment(state.config), random);
    state.attempts++;
    Object.assign(state, {
      phase: "launch",
      phaseProgress: 0,
      photon: null,
      outcome: null,
      coherence: null,
      messageElapsedSeconds: 0,
      last: null,
    });
  }
  function duration() {
    if (state.runKind === "series")
      return state.phase === "waiting" ? 0.06 : 0.03;
    if (state.runKind === "until-success")
      return state.phase === "waiting" ? 0.6 : 0.22;
    return state.phase === "waiting" ? 1.2 : 0.55;
  }
  function enter(phase) {
    state.phase = phase;
    state.phaseProgress = 0;
  }
  function finish() {
    const r = pending;
    state.completed++;
    state.runCompleted++;
    state.physicalSeconds += r.physicalSeconds;
    if (r.status === "photon-loss") state.losses++;
    else if (r.status === "bell-failure") state.bellFailures++;
    else {
      state.delivered++;
      state.fidelitySum += r.fidelity;
      state.checksPassed += Number(r.checkPassed);
    }
    state.phaseProgress = 1;
    state.coherence = r.coherence;
    state.last = { ...r, number: state.completed };
    state.records.push(state.last);
    if (state.records.length > 300) state.records.shift();
    pending = null;
    const successStop =
      state.runKind === "until-success" && r.status === "delivered";
    if (
      state.runKind === "once" ||
      successStop ||
      state.runCompleted >= state.config.count
    ) {
      state.running = false;
      state.phase = "finished";
      state.stopReason = successStop
        ? "delivered"
        : state.runKind === "until-success"
          ? "attempt-limit"
          : "finished";
    } else begin();
  }
  function transition() {
    if (state.phase === "launch") {
      state.photon = pending.status !== "photon-loss";
      enter(state.photon ? "resource-ready" : "photon-loss");
    } else if (state.phase === "photon-loss") finish();
    else if (state.phase === "resource-ready") {
      state.coherence = coherenceAt(
        state.metrics.memoryBeforeMessageSeconds,
        resolveEquipment(state.config).t2Seconds,
      );
      enter("bell");
    } else if (state.phase === "bell") {
      if (pending.status === "bell-failure") enter("bell-failure");
      else {
        state.outcome = pending.outcome;
        enter("waiting");
      }
    } else if (state.phase === "bell-failure") finish();
    else if (state.phase === "waiting") {
      state.coherence = pending.coherence;
      state.messageElapsedSeconds = state.metrics.messageSeconds;
      enter("correction");
    } else if (state.phase === "correction") enter("verification");
    else if (state.phase === "verification") finish();
  }
  return {
    getState: () => structuredClone(state),
    subscribe(fn) {
      if (destroyed) return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    configure(patch) {
      if (destroyed || state.running) return;
      const c = { ...state.config, ...patch };
      c.seed = Number(c.seed);
      c.count = Number(c.count);
      resolveEquipment(c);
      if (
        !Number.isInteger(c.seed) ||
        c.seed < 0 ||
        c.seed > 0xffffffff ||
        ![30, 100, 300].includes(c.count)
      )
        throw new RangeError("Invalid seed or attempt count");
      state = initial(c, state.paused);
      random = seededRandom(c.seed);
      pending = null;
      elapsed = 0;
      emit();
    },
    start(kind = "once") {
      if (destroyed || state.running) return;
      if (!["once", "series", "until-success"].includes(kind))
        throw new RangeError("Unknown run");
      state.running = true;
      state.paused = false;
      state.runKind = kind;
      state.runCompleted = 0;
      state.stopReason = null;
      elapsed = 0;
      begin();
      emit();
    },
    advance(dt) {
      if (
        destroyed ||
        state.paused ||
        !state.running ||
        !Number.isFinite(dt) ||
        dt <= 0
      )
        return;
      elapsed += Math.min(0.25, dt);
      while (state.running && elapsed >= duration()) {
        elapsed -= duration();
        transition();
      }
      if (state.running) {
        state.phaseProgress = elapsed / duration();
        if (state.phase === "waiting") {
          state.messageElapsedSeconds =
            state.metrics.messageSeconds * state.phaseProgress;
          state.coherence = coherenceAt(
            state.metrics.memoryBeforeMessageSeconds +
              state.messageElapsedSeconds,
            resolveEquipment(state.config).t2Seconds,
          );
        }
      }
      emit();
    },
    pause() {
      if (destroyed) return;
      state.paused = true;
      emit();
    },
    resume() {
      if (destroyed) return;
      state.paused = false;
      emit();
    },
    reset() {
      if (destroyed) return;
      state = initial({ ...state.config }, state.paused);
      random = seededRandom(state.config.seed);
      pending = null;
      elapsed = 0;
      emit();
    },
    destroy() {
      destroyed = true;
      pending = null;
      listeners.clear();
    },
  };
}
