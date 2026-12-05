import assert from "node:assert/strict";
import { seededRandom } from "../dist/network.js";
import {
  bellPair,
  initialState,
  remoteDensity,
  correctRemotePair,
  requiredCorrection,
  bellFidelity,
  simulateSwapping,
  expectation,
  jointProbabilities,
  sampleSwappingTrial,
} from "../dist/swapping-physics.js";
import { createSwappingController } from "../dist/swapping-controller.js";
const close = (a, b, tol = 1e-10) =>
  assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
const matrixClose = (a, b) => {
  assert.equal(a.length, b.length);
  a.forEach((v, i) => close(v, b[i]));
};
const trace = (r) => {
  const dim = Math.sqrt(r.length / 2);
  let t = 0;
  for (let i = 0; i < dim; i++) t += r[2 * (i * dim + i)];
  return t;
};
const identity = new Float64Array(32);
for (let i = 0; i < 4; i++) identity[2 * (i * 4 + i)] = 0.25;
const model = simulateSwapping();
assert.equal(model.initial.length, 512);
close(trace(model.initial), 1);
matrixClose(model.initial, initialState());
// Exact product I/2 tensor I/2, not merely failure of a witness.
matrixClose(model.initialCB, identity);
close(bellFidelity(model.initialCB), 0.25);
close(
  model.branches.reduce((sum, b) => sum + b.p, 0),
  1,
);
for (let outcome = 0; outcome < 4; outcome++) {
  const b = model.branches[outcome];
  close(b.p, 0.25);
  close(trace(b.state), 1);
  close(trace(b.corrected), 1);
  close(trace(b.cb), 1);
  matrixClose(remoteDensity(b.state), b.cb);
  matrixClose(remoteDensity(b.corrected), b.correctedCB);
  matrixClose(b.correctedCB, bellPair());
  close(b.fidelity, 1);
  matrixClose(correctRemotePair(b.cb, requiredCorrection(outcome)), bellPair());
  for (let gates = 0; gates < 4; gates++)
    close(
      bellFidelity(correctRemotePair(b.cb, requiredCorrection(gates))),
      gates === outcome ? 1 : 0,
    );
}
matrixClose(model.withoutRecord, identity);
matrixClose(model.correctedEnsemble, bellPair());
close(model.fidelity, 1);
for (let gates = 0; gates < 4; gates++)
  matrixClose(
    correctRemotePair(model.withoutRecord, requiredCorrection(gates)),
    identity,
  );
for (const c of ["X", "Y", "Z"])
  for (const b of ["X", "Y", "Z"]) {
    const probabilities = jointProbabilities(model.correctedEnsemble, c, b);
    close(
      probabilities.reduce((s, p) => s + p, 0),
      1,
    );
    const expected =
      c !== b
        ? [0.25, 0.25, 0.25, 0.25]
        : c === "Y"
          ? [0, 0.5, 0.5, 0]
          : [0.5, 0, 0, 0.5];
    matrixClose(probabilities, expected);
    close(probabilities[0] + probabilities[1], 0.5);
    close(probabilities[0] + probabilities[2], 0.5);
    close(
      expectation(model.correctedEnsemble, c, b),
      c === b ? (c === "Y" ? -1 : 1) : 0,
    );
    matrixClose(
      jointProbabilities(model.initialCB, c, b),
      [0.25, 0.25, 0.25, 0.25],
    );
    matrixClose(
      jointProbabilities(model.withoutRecord, c, b),
      [0.25, 0.25, 0.25, 0.25],
    );
  }
// Correlation in Z is compatible with a separable mixture.
const classical = new Float64Array(32);
classical[0] = classical[30] = 0.5;
close(expectation(classical, "Z", "Z"), 1);
close(expectation(classical, "X", "X"), 0);
close(bellFidelity(classical), 0.5);
const separableSwap = simulateSwapping({
  leftPair: classical,
  rightPair: classical,
});
close(separableSwap.fidelity, 0.5);
// Complex resources are retained: teleporting A1 preserves the phase of its entanglement with C.
function density(vector) {
  const r = new Float64Array(32);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const [a, b] = vector[i],
        [c, d] = vector[j],
        k = 2 * (i * 4 + j);
      r[k] = a * c + b * d;
      r[k + 1] = b * c - a * d;
    }
  return r;
}
const h = Math.SQRT1_2,
  phasePair = density([
    [h, 0],
    [0, 0],
    [0, 0],
    [0, h],
  ]);
for (const b of simulateSwapping({ leftPair: phasePair }).branches)
  matrixClose(b.correctedCB, phasePair);
const plusYProduct = density([
  [0.5, 0],
  [0, 0.5],
  [0, 0.5],
  [-0.5, 0],
]);
close(expectation(plusYProduct, "Y", "I"), 1);
close(expectation(plusYProduct, "I", "Y"), 1);
close(expectation(plusYProduct, "Y", "Y"), 1);
matrixClose(jointProbabilities(plusYProduct, "Y", "Y"), [1, 0, 0, 0]);
// Fresh four-qubit preparations for every independent detector trial.
for (const situation of ["before", "unrecorded", "completed"]) {
  const random = seededRandom(17);
  let same = 0,
    cOnes = 0,
    bOnes = 0;
  const n = 600;
  for (let i = 0; i < n; i++) {
    const r = sampleSwappingTrial(
      { situation, basisC: "X", basisB: "X" },
      random,
    );
    same += Number(r.c === r.b);
    cOnes += r.c;
    bOnes += r.b;
  }
  close(cOnes / n, 0.5, 0.09);
  close(bOnes / n, 0.5, 0.09);
  if (situation === "completed") assert.equal(same, n);
  else close(same / n, 0.5, 0.09);
}
for (const basis of ["Y", "Z"]) {
  const random = seededRandom(39);
  for (let i = 0; i < 128; i++) {
    const r = sampleSwappingTrial(
      { situation: "completed", basisC: basis, basisB: basis },
      random,
    );
    assert.equal(r.c === r.b, basis !== "Y");
  }
}
function sequence(seed) {
  const random = seededRandom(seed);
  return Array.from({ length: 32 }, () =>
    sampleSwappingTrial(
      { situation: "unrecorded", basisC: "X", basisB: "Y" },
      random,
    ),
  );
}
assert.deepEqual(sequence(5), sequence(5));
assert.notDeepEqual(sequence(5), sequence(6));
assert.throws(() => jointProbabilities(bellPair(), "I", "X"));
assert.throws(() => initialState(new Float64Array(8), bellPair()));
// Manual protocol, detector datasets, immutable snapshots and lifecycle.
function runController() {
  const c = createSwappingController({ random: seededRandom(13) });
  c.configureDetector({ count: 30 });
  c.start();
  assert.equal(c.getState().running, false);
  c.next();
  assert.equal(c.getState().stage, 1);
  c.start();
  c.pause();
  c.advance(0.25);
  assert.equal(c.getState().runs.before.prepared, 0);
  c.resume();
  for (let i = 0; i < 4; i++) c.advance(0.25);
  assert.equal(c.getState().runs.before.prepared, 30);
  c.next();
  c.configureDetector({ situation: "unrecorded" });
  c.start();
  for (let i = 0; i < 4; i++) c.advance(0.25);
  assert.equal(c.getState().runs.unrecorded.prepared, 30);
  c.next();
  const outcome = c.getState().received;
  c.chooseGates(requiredCorrection(outcome));
  c.next();
  c.next();
  assert.equal(c.getState().canComplete, true);
  close(c.getState().witness.fidelity, 1);
  assert.equal(c.getState().config.situation, "completed");
  c.start();
  for (let i = 0; i < 4; i++) c.advance(0.25);
  const state = c.getState();
  assert.equal(state.runs.completed.prepared, 30);
  assert.equal(state.runs.completed.same, 30);
  for (const run of Object.values(state.runs)) {
    assert.equal(run.records.length, 30);
    assert.equal(
      run.cOnes,
      run.records.reduce((s, r) => s + r.c, 0),
    );
    assert.equal(
      run.bOnes,
      run.records.reduce((s, r) => s + r.b, 0),
    );
  }
  return c;
}
const controller = runController(),
  other = runController();
assert.deepEqual(controller.getState(), other.getState());
const copy = controller.getState();
copy.runs.completed.records[0].c = 99;
assert.ok(controller.getState().runs.completed.records[0].c <= 1);
controller.configureDetector({ basisC: "Y", basisB: "Y" });
assert.equal(controller.getState().runs.completed.prepared, 0);
controller.start();
for (let i = 0; i < 4; i++) controller.advance(0.25);
assert.equal(controller.getState().runs.completed.same, 0);
const off = createSwappingController({ random: seededRandom(20) });
off.setChannel(false);
off.next();
off.next();
off.next();
off.chooseGates({ x: true, z: true });
assert.deepEqual(
  { x: off.getState().config.x, z: off.getState().config.z },
  { x: false, z: false },
);
off.next();
off.next();
assert.equal(off.getState().canComplete, false);
close(off.getState().witness.fidelity, 0.25);
controller.destroy();
const after = controller.getState();
controller.next();
controller.start();
controller.reset();
controller.advance(0.25);
assert.deepEqual(controller.getState(), after);
console.log(
  "Passed: four-qubit swapping, all branches, Bell witness, unknown-record mixture, complex phases, joint probabilities, X/Y/Z correlations, fresh preparations, reproducible samples and controller lifecycle.",
);
