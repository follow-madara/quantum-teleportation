import assert from "node:assert/strict";
import { simulate, reduced, bloch } from "../dist/physics.js";
import {
  randomPureState,
  fidelity,
  measurementProbabilities,
} from "../dist/transfer-physics.js";
import {
  simulateTransfer,
  sampleBranch,
  bobStates,
  createTeleportTrial,
} from "../dist/teleport-transfer-physics.js";
import { createTeleportController } from "../dist/teleport-transfer-controller.js";
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
const close = (a, b, tol = 1e-10) =>
  assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
const gates = (outcome) => ({ x: !!(outcome & 1), z: !!(outcome & 2) });
const score = (r, density) => fidelity(r, bloch(density));
const generic = [0.3, 0.4, Math.sqrt(0.75)];
for (const original of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [0, 1, 0], generic]) {
  const result = simulateTransfer(original);
  close(
    result.branches.reduce((s, b) => s + b.p, 0),
    1,
  );
  for (let branch = 0; branch < 4; branch++) {
    close(result.branches[branch].p, 0.25);
    assert.equal(
      sampleBranch(result.branches, () => branch * 0.25 + 0.1),
      branch,
    );
    const states = bobStates(result, branch, gates(branch));
    close(score(original, states.conditional), 1);
    for (let i = 0; i < 3; i++) {
      close(bloch(states.conditional)[i], original[i]);
      close(bloch(states.withoutRecord)[i], 0);
    }
    for (const fixed of [
      { x: false, z: false },
      { x: true, z: false },
      { x: false, z: true },
      { x: true, z: true },
    ]) {
      const available = bobStates(result, branch, fixed).withoutRecord;
      close(available[0], 0.5);
      close(available[6], 0.5);
      close(score(original, available), 0.5);
    }
  }
}
// Manual wrong gates have state-dependent effects, including harmless errors on eigenstates.
const uncorrected = simulateTransfer(generic);
close(
  score(generic, bobStates(uncorrected, 1, {}).conditional),
  generic[0] ** 2,
);
close(
  score(generic, bobStates(uncorrected, 2, {}).conditional),
  generic[2] ** 2,
);
close(
  score(generic, bobStates(uncorrected, 3, {}).conditional),
  generic[1] ** 2,
);
close(
  score([0, 0, 1], bobStates(simulateTransfer([0, 0, 1]), 2, {}).conditional),
  1,
);
close(
  score([1, 0, 0], bobStates(simulateTransfer([1, 0, 0]), 1, {}).conditional),
  1,
);
assert.ok(
  Math.hypot(...bloch(bobStates(uncorrected, 0, {}).conditional)) > 0.99,
);
close(Math.hypot(...bloch(bobStates(uncorrected, 0, {}).withoutRecord)), 0);
// Separable resources must be calculated, not replaced by a constant score.
for (const original of [[0, 0, 1], [0, 0, -1], [1, 0, 0], generic]) {
  const mixed = simulateTransfer(original, { resource: "mixed" });
  for (let branch = 0; branch < 4; branch++)
    close(
      score(original, bobStates(mixed, branch, gates(branch)).conditional),
      0.5,
    );
  const product = simulateTransfer(original, { resource: "product" });
  for (let branch = 0; branch < 4; branch++)
    if (product.branches[branch].p > 1e-12)
      close(
        score(original, bobStates(product, branch, {}).conditional),
        (1 + original[2]) / 2,
      );
  for (const resource of ["product", "classical"]) {
    const r = simulateTransfer(original, { resource });
    let mean = 0;
    for (let branch = 0; branch < 4; branch++)
      if (r.branches[branch].p > 1e-12)
        mean +=
          r.branches[branch].p *
          score(original, bobStates(r, branch, gates(branch)).conditional);
    close(mean, (1 + original[2] ** 2) / 2);
  }
}
const productPole = simulateTransfer([0, 0, 1], { resource: "product" });
assert.equal(
  sampleBranch(productPole.branches, () => 0),
  0,
);
assert.equal(
  sampleBranch(productPole.branches, () => 0.75),
  2,
);
// Same existing noisy kernel, now applying the selected gates explicitly.
for (const noise of ["none", "phase", "damping", "depolarizing"])
  for (const quality of [0, 0.4, 1]) {
    const opts = { theta: 1.13, phi: 0.7, noise, strength: 0.6, quality };
    const old = simulate(opts),
      r = old.target,
      current = simulateTransfer(r, opts);
    let mean = 0;
    for (let branch = 0; branch < 4; branch++) {
      const p = current.branches[branch].p;
      assert.ok(p >= 0);
      mean +=
        p * score(r, bobStates(current, branch, gates(branch)).conditional);
    }
    close(mean, old.fidelity);
  }
// One source setting per paired comparison: inspect RNG draws, never expose the source in the protocol API.
const random = seeded(71);
let quantumF = 0,
  classicalF = 0,
  qPass = 0,
  cPass = 0;
const trials = 1200;
for (let i = 0; i < trials; i++) {
  const draws = [];
  const trial = createTeleportTrial(() => {
    const t = random();
    draws.push(t);
    return t;
  });
  assert.deepEqual(Object.keys(trial), [
    "distribute",
    "measure",
    "transmit",
    "correct",
    "check",
  ]);
  trial.distribute({});
  const outcome = trial.measure();
  assert.equal(trial.transmit(true), outcome);
  trial.correct(gates(outcome));
  const pair = trial.check("Y");
  let j = 0;
  const original = randomPureState(() => draws[j++]);
  const classicalBit =
    draws[4] < measurementProbabilities(original, "Y")[0] ? 0 : 1;
  close(
    pair.classical.fidelity,
    measurementProbabilities(original, "Y")[classicalBit],
  );
  assert.equal(draws.length, 6);
  close(pair.quantum.fidelity, 1);
  quantumF += pair.quantum.fidelity;
  classicalF += pair.classical.fidelity;
  qPass += Number(pair.quantum.passed);
  cPass += Number(pair.classical.passed);
  assert.throws(() => trial.check("Y"));
}
close(quantumF / trials, 1);
close(classicalF / trials, 2 / 3, 0.03);
assert.equal(qPass, trials);
close(cPass / trials, classicalF / trials, 0.04);
// Controller delivers nothing to Bob when the channel is disconnected; Alice's result cannot be used to change gates.
const c = createTeleportController({ random: seeded(5) });
c.configure({ channel: false });
c.next();
c.next();
c.chooseGates({ x: true, z: false });
c.next();
const before = c.getState().config;
c.chooseGates({ x: false, z: true });
assert.deepEqual(c.getState().config, before);
assert.equal(c.getState().received, null);
c.next();
assert.equal(c.getState().received, null);
c.chooseGates({ x: false, z: true });
assert.deepEqual(c.getState().config, before);
c.next();
assert.deepEqual(c.getState().applied, { x: true, z: false });
close(c.getState().diagnostic.accessiblePurity, 0.5);
c.next();
assert.equal(c.getState().completed, 1);
assert.ok(!("original" in c.getState()));
assert.ok(!("bobState" in c.getState()));
c.reset();
c.configure({ channel: true });
c.next();
c.next();
c.next();
c.next();
const received = c.getState().received;
c.chooseGates(gates(received));
c.next();
c.next();
close(c.getState().check.quantum.fidelity, 1);
function run(config) {
  const x = createTeleportController({ random: seeded(901) });
  x.configure({ mode: "series", count: 100, ...config });
  x.play();
  x.pause();
  x.advance(0.25);
  assert.equal(x.getState().completed, 0);
  x.resume();
  for (let i = 0; i < 1000 && x.getState().running; i++) x.advance(0.25);
  return x;
}
const good = run({});
assert.equal(good.getState().completed, 100);
assert.equal(good.getState().records.length, 100);
assert.equal(good.getState().quantum.passed, 100);
const off = run({ channel: false }),
  fixed = run({ channel: false, policy: "fixed" });
assert.deepEqual(off.getState().records, fixed.getState().records);
close(off.getState().quantum.fidelitySum / 100, 0.5, 0.1);
assert.equal(
  off.getState().classical.passed,
  off.getState().records.filter((r) => r.classical.passed).length,
);
assert.equal(
  off.getState().quantum.passed,
  off.getState().records.filter((r) => r.quantum.passed).length,
);
const wrong = run({ policy: "fixed", x: true, z: true });
assert.ok(wrong.getState().quantum.fidelitySum / 100 < 0.8);
const copy = good.getState();
copy.records[0].quantum.fidelity = 99;
assert.ok(good.getState().records[0].quantum.fidelity <= 1);
good.destroy();
const after = good.getState();
good.play();
good.next();
good.reset();
good.advance(0.25);
assert.deepEqual(good.getState(), after);
console.log(
  "Passed: four teleportation branches, manual X/Z, wrong gates, no classical record, distinct separable resources, reused noise channels, paired ensemble comparison, protocol privacy and controller lifecycle.",
);
