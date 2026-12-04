import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate, reduced} from '../dist/physics.js';
import {measureAndPrepare, teleportation, entanglementSwapping, noiseChannel,
  partialTrace, jointMeasurements, protocolMetrics, bellFidelity} from '../dist/state-transfer-physics.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
function same(a, b) {
  assert.equal(a.length, b.length);
  a.forEach((x, i) => close(x, b[i]));
}
const mixed = new Float64Array([.5, 0, 0, 0, 0, 0, .5, 0]);
function physical(state) {
  const n = Math.sqrt(state.length / 2);
  let trace = 0;
  for (let i = 0; i < n; i++) {
    trace += state[2 * (i * n + i)];
    for (let j = 0; j < n; j++) {
      close(state[2 * (i * n + j)], state[2 * (j * n + i)]);
      close(state[2 * (i * n + j) + 1], -state[2 * (j * n + i) + 1]);
    }
  }
  close(trace, 1);

  const l = Array.from({length: n}, () => Array.from({length: n}, () => [0, 0]));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let re = state[2 * (i * n + j)] + (i === j ? 1e-10 : 0);
    let im = state[2 * (i * n + j) + 1];
    for (let k = 0; k < j; k++) {
      const [a, b] = l[i][k], [c, d] = l[j][k];
      re -= a * c + b * d;
      im -= b * c - a * d;
    }
    if (i === j) {
      assert.ok(re > 0, 'Positive semidefinite density matrix');
      l[i][j] = [Math.sqrt(re), 0];
    } else l[i][j] = [re / l[j][j][0], im / l[j][j][0]];
  }
}

test('measure-and-prepare follows Born probabilities in X, Y and Z', () => {
  for (const [basis, theta, phi] of [['Z', 0, 0], ['X', Math.PI / 2, 0], ['Y', Math.PI / 2, Math.PI / 2]]) {
    const result = measureAndPrepare({basis, theta, phi});
    close(result.branches[0].p, 1);
    close(result.fidelity, 1);
    physical(result.ensemble);
  }
  for (const basis of ['X', 'Y', 'Z']) {
    const result = measureAndPrepare({basis, theta: 1.1, phi: .72});
    close(result.branches.reduce((p, b) => p + b.p, 0), 1);
    close(result.branches.reduce((f, b) => f + b.p * b.fidelity, 0), result.fidelity);
    result.branches.forEach(b => physical(b.state));
  }
  const y = measureAndPrepare({basis: 'Y', theta: Math.PI / 2, phi: Math.PI / 2});
  same(y.ensemble, new Float64Array([.5, 0, 0, -.5, 0, .5, .5, 0]));
});

test('uniform sphere ensemble converges deterministically to classical 2/3', () => {

  for (const basis of ['X', 'Y', 'Z']) {
    let total = 0;
    const latitudes = 120, longitudes = 32;
    for (let i = 0; i < latitudes; i++) for (let j = 0; j < longitudes; j++) {
      total += measureAndPrepare({theta: Math.acos(1 - 2 * (i + .5) / latitudes),
        phi: 2 * Math.PI * j / longitudes, basis}).fidelity;
    }
    assert.ok(Math.abs(total / (latitudes * longitudes) - 2 / 3) < 2e-5);
  }
});

test('teleportation preserves legacy outputs and corrects every Bell branch', () => {
  for (let i = 0; i < 17; i++) {
    const options = {theta: Math.PI * i / 16, phi: i * 1.73};
    const result = teleportation(options), legacy = simulate(options);
    same(result.ensemble, legacy.ensemble);
    close(result.fidelity, 1);
    result.branches.forEach((branch, outcome) => {
      close(branch.p, .25);
      close(branch.fidelity, 1);
      assert.equal(branch.correction, outcome);
      assert.equal(branch.universallyCorrect, true);
      physical(branch.corrected);
      same(teleportation({...options, correction: outcome}).branches[outcome].bob, branch.bob);
    });
  }
});

test('unknown Bell outcomes give the same Bob state for every input', () => {
  for (const options of [{theta: 0}, {theta: Math.PI}, {theta: .82, phi: 1.2}]) {
    const result = teleportation({...options, classicalChannel: false});
    same(result.bob, mixed);
    close(result.fidelity, .5);
    same(reduced(result.stages[2]), result.bob);
    for (const branch of result.branches) close(branch.p, .25);
  }
});

test('wrong universal correction can nevertheless preserve a particular state', () => {
  const pole = teleportation({theta: 0, correction: 0});
  assert.equal(pole.branches[2].universallyCorrect, false);
  close(pole.branches[2].fidelity, 1);
  close(pole.branches[1].fidelity, 0);
  const generic = teleportation({theta: 1.1, phi: .7, correction: 0});
  assert.ok(generic.branches[3].fidelity < .99);
  close(teleportation({quality: 0}).fidelity, .5);
});

test('full four-qubit swapping creates the target Bell pair in every branch', () => {
  const result = entanglementSwapping();
  assert.equal(result.stages[0].length, 512);
  const uncorrelated = new Float64Array(32);
  for (let i = 0; i < 4; i++) uncorrelated[2 * (i * 4 + i)] = .25;
  same(result.initialCB, uncorrelated);
  close(bellFidelity(result.initialCB), .25);
  close(result.fidelity, 1);
  same(partialTrace(result.cb, [0]), mixed);
  same(partialTrace(result.cb, [1]), mixed);
  close(result.branches.reduce((sum, b) => sum + b.p, 0), 1);
  result.stages.forEach(physical);
  physical(result.ensemble);
  for (const branch of result.branches) {
    close(branch.p, .25);
    close(branch.fidelity, 1);
    same(branch.cb, result.cb);
    physical(branch.corrected);
  }
  assert.ok(result.fidelity > .5, 'Bell fidelity witnesses entanglement');
});

test('joint X/Y/Z probabilities include correlations and imaginary coherences', () => {
  const result = entanglementSwapping();
  for (const basis of ['X', 'Y', 'Z']) {
    const initial = jointMeasurements(result.initialCB, basis, basis);
    same(initial.probabilities, [.25, .25, .25, .25]);
    const joint = jointMeasurements(result.cb, basis, basis);
    close(joint.correlation, basis === 'Y' ? -1 : 1);
    same(joint.probabilities, basis === 'Y' ? [0, .5, .5, 0] : [.5, 0, 0, .5]);
  }
  for (const a of ['X', 'Y', 'Z']) for (const b of ['X', 'Y', 'Z']) {
    const p = jointMeasurements(result.cb, a, b).probabilities;
    close(p.reduce((s, x) => s + x, 0), 1);
    close(p[0] + p[1], .5);
    close(p[0] + p[2], .5);
    if (a !== b) same(p, [.25, .25, .25, .25]);
  }
});

test('swapping requires the classical outcome for usable remote entanglement', () => {
  const result = entanglementSwapping({classicalChannel: false});
  same(result.cb, result.initialCB);
  close(result.fidelity, .25);
  for (let outcome = 0; outcome < 4; outcome++) {
    const fixed = entanglementSwapping({correction: outcome});
    close(fixed.branches[outcome].fidelity, 1);
    close(fixed.fidelity, .25);
  }
});

test('generic noise maps agree with legacy channels, including complex inputs', () => {
  for (const noise of ['phase', 'damping', 'depolarizing']) for (const strength of [0, .3, 1]) {
    const options = {theta: 1.2, phi: .8, quality: .7};
    const pure = simulate(options).stages[0];
    same(noiseChannel(pure, {qubit: 2, noise, strength}), simulate({...options, noise, strength}).stages[0]);
    const result = entanglementSwapping({channels: [{qubit: 3, noise, strength}]});
    physical(result.stages[0]);
    physical(result.ensemble);
    physical(result.cb);
    const expected = noise === 'phase' ? 1 - strength / 2 : noise === 'depolarizing'
      ? 1 - 3 * strength / 4 : (1 + Math.sqrt(1 - strength)) ** 2 / 4;
    close(result.fidelity, expected);
  }
  const excited = new Float64Array([0, 0, 0, 0, 0, 0, 1, 0]);
  same(noiseChannel(excited, {noise: 'damping', strength: 1}), [1, 0, 0, 0, 0, 0, 0, 0]);
  for (const a of [0, .4, 1]) for (const b of [0, .7, 1]) {
    close(entanglementSwapping({qualityCA: a, qualityAB: b}).fidelity, (1 + 3 * a * b) / 4);
  }
});

test('independent losses change success probability while conditional fidelity and duration stay explicit', () => {
  const hardware = {transmissions: [.8, .5], detectorEfficiencies: [.6, .6], bellEfficiency: .5, duration: 12};
  for (const run of [measureAndPrepare, teleportation, entanglementSwapping]) {
    const ideal = run(), lossy = run({hardware});
    close(lossy.fidelity, ideal.fidelity);
    close(lossy.successProbability, .8 * .5 * .6 ** 2 * .5);
    close(lossy.duration, 12);
    close(run({hardware: {transmissions: [0]}}).successProbability, 0);
  }
  close(teleportation({noise: 'phase', strength: 1}).successProbability, 1);
});

test('invalid physical configuration fails explicitly', () => {
  assert.throws(() => measureAndPrepare({basis: 'Q'}), RangeError);
  assert.throws(() => teleportation({theta: NaN}), RangeError);
  assert.throws(() => teleportation({quality: 2}), RangeError);
  assert.throws(() => teleportation({correction: 4}), RangeError);
  assert.throws(() => entanglementSwapping({qualityCA: -.1}), RangeError);
  assert.throws(() => noiseChannel(mixed, {noise: 'unknown'}), RangeError);
  assert.throws(() => noiseChannel(mixed, {qubit: 1}), RangeError);
  assert.throws(() => protocolMetrics({detectorEfficiencies: [-1]}), RangeError);
  assert.throws(() => protocolMetrics({duration: -1}), RangeError);
  assert.throws(() => partialTrace(mixed, [0, 0]), RangeError);
});
