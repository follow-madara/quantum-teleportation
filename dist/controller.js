import { simulate, reduced, bloch } from "./physics.js";
import { chapters } from "./content.js";
const defaults = () => ({
  theta: Math.PI / 3,
  phi: Math.PI / 4,
  quality: 1,
  noise: "none",
  strength: 0.25,
  correct: true,
});
const initial = () => ({
  settings: defaults(),
  step: 0,
  outcome: 0,
  mode: "learn",
  sweep: "phase",
  auto: false,
  paused: false,
  film: { time: 0, playing: false, speed: 1, chosen: "tilted" },
});
export function createController({ random = Math.random } = {}) {
  let state = initial(),
    result = simulate(state.settings),
    destroyed = false,
    elapsed = 0;
  const listeners = new Set();
  const chapter = () =>
    chapters.filter((c) => state.film.time >= c.start).at(-1);
  function emit(recompute = false) {
    if (destroyed) return;
    if (recompute) result = simulate(state.settings);
    for (const listener of listeners) listener();
  }
  function sample() {
    let t = random(),
      p = 0;
    state.outcome = 3;
    for (let i = 0; i < 4; i++) {
      p += result.branches[i].p;
      if (t < p) {
        state.outcome = i;
        break;
      }
    }
  }
  function seek(t) {
    state.film.time = Math.max(0, Math.min(52, t));
    state.step = chapter().step;
  }
  const api = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    configure(patch) {
      if (destroyed) return;
      state.settings = { ...state.settings, ...patch };
      state.auto = false;
      emit(true);
    },
    setStep(n, resample = true) {
      if (destroyed) return;
      const next = Math.max(0, Math.min(5, n));
      if (resample && state.step < 3 && next >= 3) sample();
      state.step = next;
      state.auto = false;
      emit();
    },
    measure() {
      if (destroyed) return;
      sample();
      emit();
    },
    selectOutcome(n) {
      if (destroyed) return;
      if (
        Number.isInteger(n) &&
        n >= 0 &&
        n < 4 &&
        result.branches[n].p > 1e-12
      ) {
        state.outcome = n;
        emit();
      }
    },
    setMode(mode) {
      if (destroyed || !["learn", "lab", "research"].includes(mode)) return;
      state.mode = mode;
      state.auto = false;
      state.film.playing = false;
      if (mode === "learn") {
        state.settings = defaults();
        state.film = { time: 0, playing: false, speed: 1, chosen: "tilted" };
        state.step = 0;
      }
      emit(true);
    },
    toggleAuto() {
      if (destroyed) return;
      state.auto = !state.auto;
      if (state.auto && state.step === 5) state.step = 0;
      elapsed = 0;
      emit();
    },
    filmPlay() {
      if (destroyed) return;
      if (state.film.time >= 52) seek(0);
      state.film.playing = !state.film.playing;
      emit();
    },
    filmPause() {
      if (destroyed) return;
      state.film.playing = false;
      emit();
    },
    filmSeek(t) {
      if (destroyed) return;
      seek(t);
      emit();
    },
    filmSpeed(speed) {
      if (destroyed) return;
      state.film.speed = speed;
      emit();
    },
    filmChoose(chosen) {
      if (destroyed) return;
      state.film.chosen = chosen;
      state.film.playing = false;
      api.configure({
        theta:
          chosen === "up" ? 0 : chosen === "side" ? Math.PI / 2 : Math.PI / 3,
        phi: chosen === "tilted" ? Math.PI / 4 : 0,
      });
    },
    advance(dt) {
      if (destroyed || state.paused) return;
      if (state.mode === "learn" && state.film.playing) {
        seek(state.film.time + Math.min(dt, 0.1) * state.film.speed);
        if (state.film.time >= 52) state.film.playing = false;
        emit();
      } else if (state.auto) {
        elapsed += dt;
        if (elapsed >= 2.3) {
          elapsed = 0;
          if (state.step === 5) state.auto = false;
          else {
            if (state.step === 2) sample();
            state.step++;
          }
          emit();
        }
      }
    },
    getFrame() {
      const guided = state.mode === "learn",
        step = state.step,
        branch = guided ? 3 : state.outcome;
      const rho =
        step < 3
          ? result.stages[step]
          : step === 5
            ? result.branches[branch].corrected
            : result.branches[branch].before;
      return [
        [0, 1, 2].map((q) => bloch(reduced(rho, q))),
        step,
        guided
          ? {
              unprepared: state.film.time < 6,
              packetProgress: Math.max(
                0,
                Math.min(1, (state.film.time - 36) / 7),
              ),
            }
          : {},
      ];
    },
    setSweep(kind) {
      if (
        destroyed ||
        !["phase", "damping", "depolarizing", "quality"].includes(kind)
      )
        return;
      state.sweep = kind;
      emit();
    },
    getSweep() {
      return Array.from({ length: 51 }, (_, i) => {
        const x = i / 50,
          params = { ...state.settings };
        if (state.sweep === "quality") params.quality = x;
        else {
          params.noise = state.sweep;
          params.strength = x;
        }
        return [x, simulate(params).fidelity];
      });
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
      const paused = state.paused;
      state = initial();
      state.paused = paused;
      elapsed = 0;
      emit(true);
    },
    destroy() {
      destroyed = true;
      listeners.clear();
    },
  };
  // Clone all numerical output while leaving the kernel's closure private.
  api.getState = () => ({
    ...structuredClone(state),
    outputBloch: bloch(
      reduced(
        result.branches[state.mode === "learn" ? 3 : state.outcome].corrected,
      ),
    ),
    result: structuredClone(
      Object.fromEntries(
        Object.entries(result).filter(([, v]) => typeof v !== "function"),
      ),
    ),
  });
  return api;
}
