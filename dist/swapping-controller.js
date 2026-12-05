import {
  simulateSwapping,
  correctRemotePair,
  bellFidelity,
  jointProbabilities,
  expectation,
  sampleSwappingTrial,
} from "./swapping-physics.js";
import { sampleBranch } from "./teleport-transfer-physics.js";
const config = () => ({
  basisC: "Z",
  basisB: "Z",
  count: 100,
  situation: "before",
  channel: true,
  x: false,
  z: false,
});
const emptyRun = () => ({
  records: [],
  same: 0,
  cOnes: 0,
  bOnes: 0,
  prepared: 0,
});
const runs = () => ({
  before: emptyRun(),
  unrecorded: emptyRun(),
  completed: emptyRun(),
});
const initial = (c = config(), paused = false) => ({
  config: c,
  paused,
  stage: 0,
  running: false,
  outcome: null,
  received: null,
  applied: null,
  witness: null,
  conditionalFidelity: null,
  canComplete: false,
  branchProbabilities: [],
  runs: runs(),
  theory: null,
});
export function createSwappingController({ random = Math.random } = {}) {
  let state = initial(),
    model = null,
    conditional = null,
    elapsed = 0,
    destroyed = false;
  const listeners = new Set(),
    emit = () => {
      for (const fn of listeners) fn();
    };
  const allowed = (situation) =>
    situation === "before"
      ? state.stage >= 1
      : situation === "unrecorded"
        ? state.stage >= 2
        : state.canComplete;
  function updateWitness() {
    if (!model) return;
    let accessible =
      state.stage < 2
        ? model.initialCB
        : state.received === null
          ? model.withoutRecord
          : conditional;
    if (state.applied && state.received === null)
      accessible = correctRemotePair(model.withoutRecord, state.applied);
    const f = bellFidelity(accessible);
    state.witness = { fidelity: f, detected: f > 0.5 + 1e-10 };
    state.conditionalFidelity = conditional ? bellFidelity(conditional) : null;
  }
  function updateTheory() {
    if (!model) {
      state.theory = null;
      return;
    }
    const c = state.config,
      density =
        c.situation === "before"
          ? model.initialCB
          : c.situation === "unrecorded"
            ? model.withoutRecord
            : model.correctedEnsemble;
    state.theory = {
      fidelity: bellFidelity(density),
      probabilities: jointProbabilities(density, c.basisC, c.basisB),
      correlation: expectation(density, c.basisC, c.basisB),
      detected: bellFidelity(density) > 0.5 + 1e-10,
    };
  }
  return {
    getState: () => {
      const snapshot = structuredClone(state);
      for (const run of Object.values(snapshot.runs))
        run.correlation = run.records.length
          ? (2 * run.same - run.records.length) / run.records.length
          : null;
      return snapshot;
    },
    subscribe(fn) {
      if (destroyed) return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    chooseGates(gates) {
      if (
        destroyed ||
        state.running ||
        !(
          state.stage <= 1 ||
          (state.stage === 3 && state.received !== null) ||
          state.stage === 5
        )
      )
        return;
      if (typeof gates.x !== "boolean" || typeof gates.z !== "boolean")
        throw new RangeError("Expected X/Z switches");
      state.config = { ...state.config, ...gates };
      emit();
    },
    setChannel(enabled) {
      if (destroyed || state.running || ![0, 5].includes(state.stage)) return;
      if (typeof enabled !== "boolean")
        throw new RangeError("Expected a channel switch");
      state = initial(
        { ...state.config, channel: enabled, situation: "before" },
        state.paused,
      );
      model = conditional = null;
      elapsed = 0;
      emit();
    },
    configureDetector(patch) {
      if (destroyed || state.running) return;
      const c = { ...state.config, ...patch };
      c.count = Number(c.count);
      if (
        !["X", "Y", "Z"].includes(c.basisC) ||
        !["X", "Y", "Z"].includes(c.basisB) ||
        ![30, 100, 300].includes(c.count) ||
        !["before", "unrecorded", "completed"].includes(c.situation)
      )
        throw new RangeError("Invalid detector settings");
      if (c.situation !== state.config.situation && !allowed(c.situation))
        return;
      if (
        c.basisC !== state.config.basisC ||
        c.basisB !== state.config.basisB ||
        c.count !== state.config.count
      )
        state.runs = runs();
      // Protocol switches can only be changed through their own actions.
      state.config = {
        ...state.config,
        basisC: c.basisC,
        basisB: c.basisB,
        count: c.count,
        situation: c.situation,
      };
      updateTheory();
      emit();
    },
    next() {
      if (destroyed || state.paused || state.running) return;
      if (state.stage === 0 || state.stage === 5) {
        state = initial({ ...state.config, situation: "before" }, state.paused);
        model = simulateSwapping();
        state.branchProbabilities = model.branches.map((b) => b.p);
        conditional = null;
        state.stage = 1;
      } else if (state.stage === 1) {
        state.outcome = sampleBranch(model.branches, random);
        conditional = model.branches[state.outcome].cb;
        state.stage = 2;
      } else if (state.stage === 2) {
        state.received = state.config.channel ? state.outcome : null;
        state.stage = 3;
      } else if (state.stage === 3) {
        state.applied = { x: state.config.x, z: state.config.z };
        conditional = correctRemotePair(conditional, state.applied);
        state.stage = 4;
      } else {
        state.stage = 5;
        state.canComplete =
          state.received !== null && bellFidelity(conditional) > 0.5 + 1e-10;
        state.config = {
          ...state.config,
          situation: state.canComplete ? "completed" : "unrecorded",
        };
      }
      updateWitness();
      updateTheory();
      emit();
    },
    start() {
      if (destroyed || state.running || !allowed(state.config.situation))
        return;
      state.runs[state.config.situation] = emptyRun();
      state.running = true;
      state.paused = false;
      elapsed = 0;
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
      while (elapsed >= 0.025 && state.running) {
        elapsed -= 0.025;
        const c = state.config,
          run = state.runs[c.situation];
        // Never sample the cached demonstration pair: prepare four new qubits each time.
        const result = sampleSwappingTrial(c, random);
        run.records.push(result);
        run.prepared++;
        run.same += Number(result.c === result.b);
        run.cOnes += result.c;
        run.bOnes += result.b;
        if (run.records.length >= c.count) state.running = false;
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
      state = initial({ ...state.config, situation: "before" }, state.paused);
      model = conditional = null;
      elapsed = 0;
      emit();
    },
    destroy() {
      destroyed = true;
      model = conditional = null;
      listeners.clear();
    },
  };
}
