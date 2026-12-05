import { simulate, reduced, bloch, correctBob } from "./physics.js";
import {
  randomPureState,
  measure,
  prepare,
  verify,
} from "./transfer-physics.js";

// Simulator-only calculations. None of these matrices enter the participants' view state.
export function simulateTransfer(original, options = {}) {
  return simulate({
    ...options,
    theta: Math.acos(Math.max(-1, Math.min(1, original[2]))),
    phi: Math.atan2(original[1], original[0]),
    correct: false,
  });
}
export function sampleBranch(branches, random = Math.random) {
  const t = random();
  let sum = 0,
    last = 0;
  for (let i = 0; i < branches.length; i++) {
    if (branches[i].p > 0) last = i;
    sum += branches[i].p;
    if (t < sum) return i;
  }
  return last;
}
export function bobStates(result, outcome, gates = {}) {
  const average = new Float64Array(128);
  for (const branch of result.branches)
    for (let k = 0; k < average.length; k++)
      average[k] += branch.p * branch.before[k];
  return {
    conditional: reduced(correctBob(result.branches[outcome].before, gates)),
    // Gates here are fixed independently of the unreceived result.
    withoutRecord: reduced(correctBob(average, gates)),
  };
}

// One hidden source setting; each strategy gets an independently prepared input
// with that setting. This is a simulator comparison, not cloning an unknown qubit.
export function createTeleportTrial(random = Math.random) {
  let original = randomPureState(random),
    result = null,
    outcome = null,
    delivered = false,
    sent = false,
    output = null,
    done = false;
  return {
    distribute(options) {
      if (result || done) throw new Error("Resource already distributed");
      result = simulateTransfer(original, options);
    },
    measure() {
      if (!result || outcome !== null || done)
        throw new Error(
          "Bell measurement requires a fresh distributed resource",
        );
      outcome = sampleBranch(result.branches, random);
      return outcome;
    },
    transmit(enabled) {
      if (outcome === null || sent || output || done)
        throw new Error("Measure once before sending");
      if (typeof enabled !== "boolean")
        throw new RangeError("Expected a channel switch");
      sent = true;
      delivered = enabled;
      return enabled ? outcome : null;
    },
    correct(gates) {
      if (outcome === null || !sent || output || done)
        throw new Error(
          "Correction requires one attempted classical transmission",
        );
      const states = bobStates(result, outcome, gates);
      output = states.conditional;
      // Report only a source-independent diagnostic, never a Bloch vector.
      return {
        hasRecord: delivered,
        accessiblePurity: purity(delivered ? output : states.withoutRecord),
      };
    },
    check(basis) {
      if (!["X", "Y", "Z"].includes(basis))
        throw new RangeError("Unknown classical basis");
      if (!output || done) throw new Error("Prepare Bob before verification");
      done = true;
      const quantum = verify(original, bloch(output), random);
      const bit = measure(original, basis, random);
      const classical = verify(
        original,
        prepare(basis, delivered ? bit : 0),
        random,
      );
      original = null;
      result = null;
      output = null;
      return { quantum, classical };
    },
  };
}
function purity(density) {
  const b = bloch(density);
  return (1 + b.reduce((sum, x) => sum + x * x, 0)) / 2;
}
