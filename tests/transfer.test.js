import assert from "node:assert/strict";
import {
  randomPureState,
  measurementProbabilities,
  measure,
  prepare,
  fidelity,
  verify,
  createTrial,
} from "../dist/transfer-physics.js";
import { createTransferController } from "../dist/transfer-controller.js";
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const close = (a, b, tolerance = 1e-12) =>
  assert.ok(Math.abs(a - b) < tolerance, `${a} ≠ ${b}`);
for (const basis of ["X", "Y", "Z"]) {
  for (const bit of [0, 1]) {
    const eigen = prepare(basis, bit),
      p = measurementProbabilities(eigen, basis);
    close(p[bit], 1);
    close(p[1 - bit], 0);
    for (const draw of [0, 0.5, 0.999999])
      assert.equal(
        measure(eigen, basis, () => draw),
        bit,
      );
    close(fidelity(eigen, prepare(basis, bit)), 1);
    assert.equal(verify(eigen, prepare(basis, bit), () => 0.9999).passed, true);
    assert.equal(verify(eigen, prepare(basis, 1 - bit), () => 0).passed, false);
  }
  const random = seeded(2451),
    sum = [0, 0, 0],
    squares = [0, 0, 0];
  let totalFidelity = 0,
    passed = 0;
  const count = 30000;
  for (let i = 0; i < count; i++) {
    const original = randomPureState(random),
      p = measurementProbabilities(original, basis);
    close(
      original.reduce((s, x) => s + x * x, 0),
      1,
    );
    close(p[0] + p[1], 1);
    assert.ok(p.every((x) => x >= 0 && x <= 1));
    original.forEach((x, j) => {
      sum[j] += x;
      squares[j] += x * x;
    });
    const bit = measure(original, basis, random),
      bob = prepare(basis, bit),
      check = verify(original, bob, random);
    close(check.fidelity, p[bit]);
    totalFidelity += check.fidelity;
    passed += Number(check.passed);
  }
  for (let j = 0; j < 3; j++) {
    close(sum[j] / count, 0, 0.012);
    close(squares[j] / count, 1 / 3, 0.012);
  }
  close(totalFidelity / count, 2 / 3, 0.01);
  close(passed / count, totalFidelity / count, 0.01);
  close(passed / count, 2 / 3, 0.015);
}
// Born threshold and projective verification are sampled independently.
const state = [Math.sqrt(3) / 2, 0, 0.5];
close(measurementProbabilities(state, "Z")[0], 0.75);
assert.equal(
  measure(state, "Z", () => 0.74),
  0,
);
assert.equal(
  measure(state, "Z", () => 0.75),
  1,
);
close(fidelity(state, prepare("Z", 0)), 0.75);
close(fidelity(state, prepare("Z", 1)), 0.25);
assert.equal(verify(state, prepare("Z", 0), () => 0.74).passed, true);
assert.equal(verify(state, prepare("Z", 0), () => 0.75).passed, false);
const trial = createTrial(seeded(5));
assert.deepEqual(Object.keys(trial), ["measure", "verify"]);
assert.throws(() => trial.verify(prepare("Z", 0)));
const bit = trial.measure("Z");
assert.throws(() => trial.measure("X"));
trial.verify(prepare("Z", bit));
assert.throws(() => trial.verify(prepare("Z", bit)));
// Public protocol state never includes the source vector or Born probabilities.
let draws = 0;
const random = seeded(712);
const c = createTransferController({
  random: () => {
    draws++;
    return random();
  },
});
let updates = 0;
c.subscribe(() => updates++);
c.next();
assert.equal(draws, 2);
assert.equal(c.getState().bit, null);
c.configure({ basis: "X" });
assert.equal(c.getState().basis, "Z");
c.next();
assert.equal(c.getState().receivedBit, null);
assert.equal(c.getState().bobState, null);
c.next();
assert.equal(c.getState().receivedBit, c.getState().bit);
c.next();
assert.deepEqual(c.getState().bobState, prepare("Z", c.getState().receivedBit));
assert.equal(c.getState().check, null);
c.next();
assert.equal(draws, 4);
assert.equal(c.getState().completed, 1);
assert.ok(!("original" in c.getState()));
assert.ok(!("probabilities" in c.getState()));
const snapshot = c.getState();
snapshot.records[0].fidelity = 99;
assert.ok(c.getState().records[0].fidelity <= 1);
c.next();
assert.equal(draws, 6);
assert.equal(c.getState().check, null); // Fresh source, not a second measurement of the first qubit.
c.reset();
c.configure({ mode: "series", count: 30, basis: "Y" });
const before = draws;
c.play();
c.pause();
c.advance(0.25);
assert.equal(draws, before);
c.resume();
for (let i = 0; i < 100 && c.getState().running; i++) c.advance(0.25);
const series = c.getState();
assert.equal(series.completed, 30);
assert.equal(series.records.length, 30);
assert.equal(series.running, false);
assert.equal(draws - before, 30 * 4);
assert.equal(series.passed, series.records.filter((r) => r.passed).length);
close(
  series.fidelitySum,
  series.records.reduce((s, r) => s + r.fidelity, 0),
);
const replay = createTransferController({ random: seeded(9) }),
  replay2 = createTransferController({ random: seeded(9) });
for (const x of [replay, replay2]) {
  x.configure({ mode: "series", count: 30 });
  x.play();
  for (let i = 0; i < 100 && x.getState().running; i++) x.advance(0.25);
}
assert.deepEqual(replay.getState(), replay2.getState());
c.destroy();
const after = c.getState(),
  notified = updates;
c.next();
c.play();
c.reset();
c.advance(0.25);
assert.deepEqual(c.getState(), after);
assert.equal(updates, notified);
console.log(
  "Passed: X/Y/Z Born measurements, eigenstates, uniform sphere, ensemble fidelity 2/3, projective statistics, fresh hidden sources, deterministic series and controller lifecycle.",
);
