import { createTrial, prepare } from "./transfer-physics.js";
const initial = () => ({
  basis: "Z",
  mode: "single",
  count: 100,
  stage: 0,
  bit: null,
  receivedBit: null,
  bobState: null,
  check: null,
  running: false,
  paused: false,
  records: [],
  completed: 0,
  passed: 0,
  fidelitySum: 0,
});
export function createTransferController({ random = Math.random } = {}) {
  let state = initial(),
    trial = null,
    elapsed = 0,
    destroyed = false;
  const listeners = new Set();
  const emit = () => {
    for (const fn of listeners) fn();
  };
  function step() {
    if (state.stage === 0 || state.stage === 5) {
      trial = createTrial(random);
      Object.assign(state, {
        stage: 1,
        bit: null,
        receivedBit: null,
        bobState: null,
        check: null,
      });
    } else if (state.stage === 1) {
      state.bit = trial.measure(state.basis);
      state.stage = 2;
    } else if (state.stage === 2) {
      state.receivedBit = state.bit;
      state.stage = 3;
    } else if (state.stage === 3) {
      state.bobState = prepare(state.basis, state.receivedBit);
      state.stage = 4;
    } else {
      state.check = trial.verify(state.bobState);
      trial = null;
      state.stage = 5;
      state.completed++;
      state.passed += Number(state.check.passed);
      state.fidelitySum += state.check.fidelity;
      state.records.push({
        number: state.completed,
        basis: state.basis,
        bit: state.receivedBit,
        ...state.check,
      });
      if (state.records.length > 300) state.records.shift();
      if (state.mode === "single" || state.completed >= state.count)
        state.running = false;
    }
  }
  return {
    getState: () => structuredClone(state),
    subscribe(fn) {
      if (destroyed) return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    configure(patch) {
      if (destroyed || state.running || (state.stage > 0 && state.stage < 5))
        return;
      const basis = patch.basis ?? state.basis,
        mode = patch.mode ?? state.mode,
        count = Number(patch.count ?? state.count);
      if (
        !["X", "Y", "Z"].includes(basis) ||
        !["single", "series"].includes(mode) ||
        ![30, 100, 300].includes(count)
      )
        throw new RangeError("Invalid experiment settings");
      const paused = state.paused;
      state = { ...initial(), basis, mode, count, paused };
      trial = null;
      elapsed = 0;
      emit();
    },
    next() {
      if (destroyed || state.running || state.paused || state.mode !== "single")
        return;
      step();
      emit();
    },
    play() {
      if (destroyed || state.running) return;
      if (state.mode === "series") {
        const { basis, mode, count } = state;
        state = { ...initial(), basis, mode, count };
        trial = null;
      }
      state.running = true;
      state.paused = false;
      elapsed = 0;
      emit();
    },
    advance(dt) {
      if (
        destroyed ||
        !state.running ||
        state.paused ||
        !Number.isFinite(dt) ||
        dt <= 0
      )
        return;
      elapsed += Math.min(dt, 0.25);
      const interval = state.mode === "series" ? 0.015 : 0.9;
      while (elapsed >= interval && state.running) {
        elapsed -= interval;
        step();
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
      const { basis, mode, count, paused } = state;
      state = { ...initial(), basis, mode, count, paused };
      trial = null;
      elapsed = 0;
      emit();
    },
    destroy() {
      destroyed = true;
      trial = null;
      listeners.clear();
    },
  };
}
