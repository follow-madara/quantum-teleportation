import { createTeleportTrial } from "./teleport-transfer-physics.js";
const settings = () => ({
  resource: "bell",
  quality: 1,
  noise: "none",
  strength: 0.25,
  channel: true,
  basis: "Z",
  mode: "single",
  count: 100,
  policy: "received",
  x: false,
  z: false,
});
const initial = (config = settings(), paused = false) => ({
  config,
  paused,
  stage: 0,
  running: false,
  outcome: null,
  received: null,
  applied: null,
  diagnostic: null,
  check: null,
  completed: 0,
  records: [],
  quantum: { passed: 0, fidelitySum: 0 },
  classical: { passed: 0, fidelitySum: 0 },
});
export function createTeleportController({ random = Math.random } = {}) {
  let state = initial(),
    trial = null,
    elapsed = 0,
    destroyed = false;
  const listeners = new Set();
  const emit = () => {
    for (const fn of listeners) fn();
  };
  function step() {
    const c = state.config;
    if (state.stage === 0 || state.stage === 6) {
      trial = createTeleportTrial(random);
      Object.assign(state, {
        stage: 1,
        outcome: null,
        received: null,
        applied: null,
        diagnostic: null,
        check: null,
      });
    } else if (state.stage === 1) {
      trial.distribute(c);
      state.stage = 2;
    } else if (state.stage === 2) {
      state.outcome = trial.measure();
      state.stage = 3;
    } else if (state.stage === 3) {
      state.received = trial.transmit(c.channel);
      state.stage = 4;
    } else if (state.stage === 4) {
      // Outcome-dependent automatic gates may use ONLY Bob's delivered record.
      const gates =
        c.mode === "series" &&
        c.policy === "received" &&
        state.received !== null
          ? { x: !!(state.received & 1), z: !!(state.received & 2) }
          : { x: c.x, z: c.z };
      state.applied = gates;
      state.diagnostic = trial.correct(gates);
      state.stage = 5;
    } else {
      state.check = trial.check(c.basis);
      trial = null;
      state.stage = 6;
      state.completed++;
      for (const strategy of ["quantum", "classical"]) {
        state[strategy].passed += Number(state.check[strategy].passed);
        state[strategy].fidelitySum += state.check[strategy].fidelity;
      }
      state.records.push({ number: state.completed, ...state.check });
      if (state.records.length > 300) state.records.shift();
      if (c.mode === "single" || state.completed >= c.count)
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
      if (destroyed || state.running || (state.stage > 0 && state.stage < 6))
        return;
      const c = { ...state.config, ...patch };
      c.count = Number(c.count);
      c.quality = Number(c.quality);
      c.strength = Number(c.strength);
      if (
        !["bell", "mixed", "classical", "product"].includes(c.resource) ||
        !["none", "phase", "damping", "depolarizing"].includes(c.noise) ||
        !["X", "Y", "Z"].includes(c.basis) ||
        !["single", "series"].includes(c.mode) ||
        !["received", "fixed"].includes(c.policy) ||
        ![30, 100, 300].includes(c.count) ||
        !Number.isFinite(c.quality) ||
        c.quality < 0 ||
        c.quality > 1 ||
        !Number.isFinite(c.strength) ||
        c.strength < 0 ||
        c.strength > 1 ||
        ["channel", "x", "z"].some((k) => typeof c[k] !== "boolean")
      )
        throw new RangeError("Invalid teleportation settings");
      state = initial(c, state.paused);
      trial = null;
      elapsed = 0;
      emit();
    },
    chooseGates(gates) {
      if (destroyed || state.running || state.config.mode !== "single") return;
      // With the channel off, commit before measurement. Reading Alice's display
      // and changing Bob afterwards would itself be an extra classical channel.
      const allowed =
        state.stage <= 2 ||
        (state.stage === 4 && state.received !== null) ||
        state.stage === 6;
      if (!allowed) return;
      if (typeof gates.x !== "boolean" || typeof gates.z !== "boolean")
        throw new RangeError("Expected X/Z switches");
      state.config = { ...state.config, ...gates };
      emit();
    },
    next() {
      if (
        destroyed ||
        state.running ||
        state.paused ||
        state.config.mode !== "single"
      )
        return;
      step();
      emit();
    },
    play() {
      if (destroyed || state.running || state.config.mode !== "series") return;
      state = initial({ ...state.config });
      trial = null;
      elapsed = 0;
      state.running = true;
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
      state = initial({ ...state.config }, state.paused);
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
