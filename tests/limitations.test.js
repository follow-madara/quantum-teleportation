import assert from "node:assert/strict";
import { seededRandom } from "../dist/network.js";
import { bloch } from "../dist/physics.js";
import { fidelity } from "../dist/transfer-physics.js";
import {
  resolveEquipment,
  photonSurvival,
  signalDelay,
  coherenceAt,
  modelMetrics,
  conditionalState,
  samplePhysicalAttempt,
} from "../dist/limitations-physics.js";
import { createLimitationsController } from "../dist/limitations-controller.js";
const close = (a, b, tol = 1e-10) =>
  assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);
const eqDensity = (a, b) => a.forEach((v, i) => close(v, b[i]));
close(photonSurvival(0), 1);
close(photonSurvival(50), 0.1);
close(photonSurvival(100), 0.01);
close(photonSurvival(1000, 0), 1);
close(signalDelay(100), 0.0005);
close(signalDelay(0), 0);
close(signalDelay(50), signalDelay(5) * 10);
close(coherenceAt(0, 0), 1);
close(coherenceAt(1, 0), 0);
close(coherenceAt(10, Infinity), 1);
close(coherenceAt(0.001, 0.001), Math.exp(-1));
close(
  coherenceAt(0.0003, 0.001) * coherenceAt(0.0007, 0.001),
  coherenceAt(0.001, 0.001),
);
assert.ok(coherenceAt(0.001, 0.01) > coherenceAt(0.002, 0.01));
assert.ok(coherenceAt(0.002, 0.1) > coherenceAt(0.002, 0.01));
const p = {
  distanceKm: 50,
  alphaDbPerKm: 0.2,
  t2Seconds: 0.0005,
  quality: 0.85,
  bellEfficiency: 0.5,
  preparationSeconds: 0.001,
  bellSeconds: 0.0001,
};
const m = modelMetrics(p);
close(m.photonProbability, 0.1);
close(m.successProbability, 0.05);
close(m.messageSeconds, 0.00025);
close(m.distributionSeconds, 0.0005);
close(m.memoryBeforeMessageSeconds, 0.00035);
close(m.memorySeconds, 0.0006);
close(m.lossSeconds, 0.0015);
close(m.deliveredSeconds, 0.00185);
close(m.meanAttemptSeconds, 0.9 * 0.0015 + 0.1 * 0.00185);
close(m.expectedAttempts, 20);
close(m.expectedWaitSeconds, m.meanAttemptSeconds / 0.05);
close(m.ratePerSecond, 0.05 / m.meanAttemptSeconds);
close(m.ratePerSecond, 1 / m.expectedWaitSeconds);
close(m.coherence, Math.exp(-1.2));
const zeroBell = modelMetrics({ ...p, bellEfficiency: 0 });
assert.equal(zeroBell.successProbability, 0);
assert.equal(zeroBell.ratePerSecond, 0);
assert.equal(zeroBell.expectedWaitSeconds, Infinity);
const completeLoss = { ...p, distanceKm: 10000, alphaDbPerKm: 100 };
assert.equal(modelMetrics(completeLoss).photonProbability, 0);
const perfect = {
  ...p,
  alphaDbPerKm: 0,
  t2Seconds: Infinity,
  quality: 1,
  bellEfficiency: 1,
};
close(modelMetrics(perfect).meanConditionalFidelity, 1);
close(modelMetrics(perfect).successProbability, 1);
for (const r of [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [0, 0, -1],
])
  for (let branch = 0; branch < 4; branch++) {
    const ideal = conditionalState(r, perfect, branch);
    close(fidelity(r, bloch(ideal.density)), 1);
    close(
      ideal.probabilities.reduce((s, v) => s + v, 0),
      1,
    );
    const noisy = conditionalState(r, p, branch),
      f = fidelity(r, bloch(noisy.density));
    close(
      f,
      0.5 *
        (1 + p.quality * (m.coherence * (r[0] ** 2 + r[1] ** 2) + r[2] ** 2)),
    );
    eqDensity(
      noisy.density,
      conditionalState(r, { ...p, alphaDbPerKm: 0, bellEfficiency: 1 }, branch)
        .density,
    );
    close(
      fidelity(
        r,
        bloch(conditionalState(r, { ...p, quality: 0 }, branch).density),
      ),
      0.5,
    );
  }
const equator = [1, 0, 0],
  pole = [0, 0, 1];
assert.ok(
  fidelity(
    equator,
    bloch(conditionalState(equator, { ...p, distanceKm: 5 }).density),
  ) > fidelity(equator, bloch(conditionalState(equator, p).density)),
);
close(
  fidelity(
    pole,
    bloch(conditionalState(pole, { ...p, distanceKm: 5 }).density),
  ),
  fidelity(pole, bloch(conditionalState(pole, p).density)),
);
close(
  fidelity(
    equator,
    bloch(conditionalState(equator, { ...p, t2Seconds: 0 }).density),
  ),
  0.5,
);
close(
  fidelity(
    equator,
    bloch(
      conditionalState(equator, {
        ...perfect,
        distanceKm: 0,
        bellSeconds: 0,
        t2Seconds: 0,
      }).density,
    ),
  ),
  1,
);
for (const bad of [
  { distanceKm: -1 },
  { alphaDbPerKm: -1 },
  { signalKmPerSecond: 0 },
  { t2Seconds: -1 },
  { quality: 2 },
  { bellEfficiency: NaN },
])
  assert.throws(() => modelMetrics(bad));
assert.throws(() => signalDelay(1, 0));
assert.throws(() => photonSurvival(-1));
const lost = samplePhysicalAttempt(completeLoss, () => 0);
assert.equal(lost.status, "photon-loss");
assert.equal(lost.fidelity, null);
assert.equal(lost.checkPassed, null);
const inconclusive = samplePhysicalAttempt(
  { ...p, alphaDbPerKm: 0, bellEfficiency: 0 },
  () => 0,
);
assert.equal(inconclusive.status, "bell-failure");
assert.equal(inconclusive.outcome, null);
assert.equal(inconclusive.fidelity, null);
assert.equal(inconclusive.checkPassed, null);
const draws = [0.1, 0.2, 0.3, 0.1, 0.1, 0.9];
let index = 0;
const received = samplePhysicalAttempt(
  { ...perfect, quality: 0 },
  () => draws[index++],
);
assert.equal(received.status, "delivered");
assert.equal(received.checkPassed, false);
close(received.fidelity, 0.5);
// Statistics: losses, heralded Bell failures, delivered outputs and checks are distinct.
const random = seededRandom(2026),
  n = 12000,
  counts = { loss: 0, bell: 0, delivered: 0, passed: 0, fidelity: 0, time: 0 },
  branches = [0, 0, 0, 0];
for (let i = 0; i < n; i++) {
  const r = samplePhysicalAttempt(p, random);
  counts.time += r.physicalSeconds;
  if (r.status === "photon-loss") {
    counts.loss++;
    assert.equal(r.fidelity, null);
  } else if (r.status === "bell-failure") {
    counts.bell++;
    assert.equal(r.outcome, null);
  } else {
    counts.delivered++;
    counts.fidelity += r.fidelity;
    counts.passed += Number(r.checkPassed);
    branches[r.outcome]++;
  }
}
close(counts.loss / n, 0.9, 0.012);
close(counts.delivered / n, 0.05, 0.01);
close(counts.bell / (n - counts.loss), 0.5, 0.06);
close(counts.fidelity / counts.delivered, m.meanConditionalFidelity, 0.04);
close(
  counts.passed / counts.delivered,
  counts.fidelity / counts.delivered,
  0.06,
);
close(counts.delivered / counts.time / m.ratePerSecond, 1, 0.15);
for (const count of branches) close(count / counts.delivered, 0.25, 0.08);
function sequence(seed) {
  const rng = seededRandom(seed);
  return Array.from({ length: 50 }, () => samplePhysicalAttempt(p, rng));
}
assert.deepEqual(sequence(0), sequence(0));
assert.notDeepEqual(sequence(0), sequence(1));
const resolved = resolveEquipment({
  mode: "ideal",
  channel: "long",
  memory: "short",
  source: "imperfect",
  bell: "partial",
});
assert.equal(resolved.quality, 1);
assert.equal(resolved.t2Seconds, Infinity);
assert.equal(resolved.alphaDbPerKm, 0);
assert.equal(resolved.bellEfficiency, 1);
assert.equal(resolved.distanceKm, 50);
function finish(c, dt = 0.25) {
  for (let i = 0; i < 20000 && c.getState().running; i++) c.advance(dt);
  assert.equal(c.getState().running, false);
  return c.getState();
}
const c = createLimitationsController();
c.configure({ seed: 321, count: 30 });
c.start("series");
c.pause();
c.advance(0.25);
assert.equal(c.getState().completed, 0);
c.resume();
const first = finish(c);
assert.equal(first.attempts, 30);
assert.equal(first.completed, 30);
assert.equal(first.losses + first.bellFailures + first.delivered, 30);
assert.equal(
  first.delivered,
  first.records.filter((r) => r.status === "delivered").length,
);
close(
  first.fidelitySum,
  first.records.reduce((s, r) => s + (r.fidelity ?? 0), 0),
);
close(
  first.physicalSeconds,
  first.records.reduce((s, r) => s + r.physicalSeconds, 0),
);
c.reset();
c.start("series");
const repeated = finish(c, 0.05);
assert.deepEqual(first.records, repeated.records);
close(first.physicalSeconds, repeated.physicalSeconds);
const snapshot = c.getState();
snapshot.records[0].status = "changed";
assert.notEqual(c.getState().records[0].status, "changed");
c.reset();
c.start("until-success");
const retry = finish(c);
assert.ok(retry.completed <= 30);
assert.ok(
  retry.stopReason === "delivered" || retry.stopReason === "attempt-limit",
);
if (retry.stopReason === "delivered") assert.equal(retry.delivered, 1);
c.configure({ mode: "ideal" });
c.start("series");
const ideal = finish(c);
assert.equal(ideal.delivered, 30);
assert.equal(ideal.losses, 0);
assert.equal(ideal.bellFailures, 0);
close(ideal.fidelitySum / 30, 1);
c.destroy();
const after = c.getState();
c.start();
c.reset();
c.advance(0.25);
assert.deepEqual(c.getState(), after);
console.log(
  "Passed: fibre attenuation and loss statistics, heralded Bell failure, finite signal delay, T2 storage dephasing, success/fidelity separation, renewal rate, seed reproducibility and controller lifecycle.",
);
