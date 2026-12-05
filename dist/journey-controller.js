import { createTransferController } from "./transfer-controller.js";
import { createTeleportController } from "./teleport-transfer-controller.js";
import { createSwappingController } from "./swapping-controller.js";
import { createLimitationsController } from "./limitations-controller.js";
import { seededRandom } from "./network.js";
import { steps } from "./journey-content.js";
export function createJourneyController({ seed = 42 } = {}) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError("Seed must be uint32");
  const streams = () => ({
    classical: seededRandom(seed),
    quantum: seededRandom((seed + 1) >>> 0),
    swapping: seededRandom((seed + 2) >>> 0),
  });
  let randoms = streams(),
    index = 0,
    paused = false,
    destroyed = false,
    muted = false;
  const labs = {
    classical: createTransferController({ random: () => randoms.classical() }),
    quantum: createTeleportController({ random: () => randoms.quantum() }),
    swapping: createSwappingController({ random: () => randoms.swapping() }),
    limitations: createLimitationsController(),
  };
  labs.limitations.configure({ seed });
  const starting = {
    classical: labs.classical.getState(),
    quantum: labs.quantum.getState().config,
    swapping: labs.swapping.getState().config,
    limitations: labs.limitations.getState().config,
  };
  const listeners = new Set(),
    completed = new Set(),
    physicalModes = new Set();
  const snapshots = () =>
    Object.fromEntries(
      Object.entries(labs).map(([key, lab]) => [key, lab.getState()]),
    );
  function capture() {
    const s = snapshots();
    if (s.classical.completed > 0) completed.add("classical");
    if (
      s.classical.mode === "series" &&
      !s.classical.running &&
      s.classical.completed >= s.classical.count
    )
      completed.add("classical-limit");
    if (s.quantum.config.mode === "single" && s.quantum.stage >= 2)
      completed.add("prepare");
    if (
      s.quantum.config.mode === "single" &&
      s.quantum.stage === 6 &&
      s.quantum.completed > 0
    )
      completed.add("protocol");
    if (
      s.quantum.config.mode === "series" &&
      !s.quantum.running &&
      s.quantum.completed >= s.quantum.config.count
    )
      completed.add("comparison");
    if (s.swapping.stage === 5 && s.swapping.canComplete)
      completed.add("swapping");
    if (
      Object.values(s.swapping.runs).every(
        (run) => run.prepared >= s.swapping.config.count,
      )
    )
      completed.add("correlations");
    if (s.limitations.completed > 0)
      physicalModes.add(s.limitations.config.mode);
    if (physicalModes.size === 2) completed.add("limitations");
  }
  function emit() {
    if (!muted && !destroyed) {
      capture();
      for (const fn of listeners) fn();
    }
  }
  function align() {
    muted = true;
    try {
      for (const [key, lab] of Object.entries(labs)) {
        if (!paused && steps[index].lab === key) lab.resume();
        else lab.pause();
      }
    } finally {
      muted = false;
    }
  }
  function reset() {
    if (destroyed) return;
    muted = true;
    try {
      randoms = streams();
      for (const lab of Object.values(labs)) lab.reset();
      labs.classical.configure(starting.classical);
      labs.quantum.configure(starting.quantum);
      labs.swapping.setChannel(starting.swapping.channel);
      labs.swapping.chooseGates({
        x: starting.swapping.x,
        z: starting.swapping.z,
      });
      labs.swapping.configureDetector(starting.swapping);
      labs.limitations.configure(starting.limitations);
      completed.clear();
      physicalModes.clear();
    } finally {
      muted = false;
    }
    align();
    emit();
  }
  const subscriptions = Object.values(labs).map((lab) => lab.subscribe(emit));
  align();
  return {
    getState() {
      const states = snapshots(),
        active = steps[index].lab;
      return {
        step: steps[index].id,
        index,
        activeLab: active,
        paused,
        destroyed,
        completed: [...completed],
        finished: completed.size === steps.length,
        ready: completed.has(steps[index].id) || active === null,
        running:
          !destroyed &&
          !paused &&
          active !== null &&
          !states[active].paused &&
          states[active].running,
        labs: states,
      };
    },
    lab(key) {
      if (!Object.hasOwn(labs, key)) throw new RangeError("Unknown lab");
      return labs[key];
    },
    subscribe(fn) {
      if (destroyed) return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    goTo(target) {
      if (destroyed) return;
      const next =
        typeof target === "number"
          ? target - 1
          : steps.findIndex((s) => s.id === target);
      if (!Number.isInteger(next) || next < 0 || next >= steps.length)
        throw new RangeError("Unknown lesson stage");
      index = next;
      align();
      emit();
    },
    next() {
      if (destroyed) return false;
      capture();
      if (steps[index].lab !== null && !completed.has(steps[index].id))
        return false;
      completed.add(steps[index].id);
      if (index < steps.length - 1) index++;
      align();
      emit();
      return true;
    },
    previous() {
      if (destroyed || index === 0) return false;
      index--;
      align();
      emit();
      return true;
    },
    advance(seconds) {
      if (destroyed || paused || !Number.isFinite(seconds) || seconds <= 0)
        return;
      const key = steps[index].lab;
      if (key) labs[key].advance(seconds);
    },
    pause() {
      if (destroyed) return;
      paused = true;
      align();
      emit();
    },
    resume() {
      if (destroyed) return;
      paused = false;
      align();
      emit();
    },
    reset,
    restart() {
      if (destroyed) return;
      index = 0;
      reset();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const unsubscribe of subscriptions) unsubscribe();
      for (const lab of Object.values(labs)) lab.destroy();
      listeners.clear();
    },
  };
}
