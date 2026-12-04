import test from 'node:test';
import assert from 'node:assert/strict';
import {StateTransferExperiment} from '../dist/state-transfer-experiment.js';
import {teleportation, entanglementSwapping} from '../dist/state-transfer-physics.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
const near = (a, b, tolerance) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
function random(seed = 12345) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}
function create(mode = 'teleportation', config = {}, seed = 12345) {
  const experiment = new StateTransferExperiment({random: random(seed), config});
  experiment.init();
  experiment.setMode(mode);
  return experiment;
}

test('lifecycle, mode and all five stage transitions are explicit', () => {
  const experiment = new StateTransferExperiment();
  assert.throws(() => experiment.run());
  experiment.init();
  for (const [stage, mode] of [[1, 'classical'], [2, 'teleportation'], [3, 'teleportation'], [4, 'swapping'], [5, 'swapping']]) {
    experiment.setStage(stage);
    assert.equal(experiment.snapshot.stage, stage);
    assert.equal(experiment.snapshot.mode, mode);
    assert.equal(experiment.run().success, true);
  }
  experiment.setMode('classical');
  assert.equal(experiment.snapshot.stage, 5);
  experiment.pause();
  assert.throws(() => experiment.run());
  experiment.init();
  experiment.reset();
  assert.equal(experiment.snapshot.trial, null);
  assert.equal(experiment.snapshot.stage, 5);
  experiment.destroy();
  experiment.destroy();
  assert.throws(() => experiment.init());
  assert.throws(() => experiment.subscribe(() => {}));
});

test('manual actions enforce order, preserve the selected branch and emit isolated snapshots', () => {
  const experiment = create();
  const events = [];
  const unsubscribe = experiment.subscribe(event => {
    events.push(event.type);
    event.snapshot.config.quality = 0;
  });
  assert.throws(() => experiment.measure());
  assert.throws(() => experiment.verify());
  experiment.prepare();
  assert.throws(() => experiment.prepare());
  assert.throws(() => experiment.configure({quality: .5}));
  experiment.measure({outcome: 3});
  experiment.sendMessage();
  experiment.correct({correction: 3});
  const result = experiment.verify();
  assert.equal(result.outcome, 3);
  assert.equal(result.forcedOutcome, true);
  assert.equal(result.universallyCorrect, true);
  close(result.fidelity, 1);
  assert.equal(experiment.snapshot.config.quality, 1);
  assert.throws(() => experiment.verify());
  result.state.fill(0);
  close(experiment.snapshot.trial.result.state[0] + experiment.snapshot.trial.result.state[6], 1);
  assert.deepEqual(events, ['prepare', 'measure', 'message', 'correct', 'verify']);
  unsubscribe();
  experiment.reset();
  assert.equal(events.length, 5);
});

test('all four Bell outcomes and manual or automatic corrections use Physics', () => {
  for (const mode of ['teleportation', 'swapping']) for (let outcome = 0; outcome < 4; outcome++) {
    const experiment = create(mode);
    close(experiment.run({outcome}).fidelity, 1);
    close(experiment.run({outcome, correction: outcome}).fidelity, 1);
    const result = experiment.run({outcome, correction: 0});
    const physics = mode === 'teleportation' ? teleportation({correction: 0}) : entanglementSwapping({correction: 0});
    close(result.fidelity, physics.branches[outcome].fidelity);
    assert.equal(result.universallyCorrect, outcome === 0);
  }
});

test('classical channel can be disconnected after measurement without exposing the branch to Bob', () => {
  for (const [mode, expected] of [['teleportation', .5], ['swapping', .25]]) {
    const experiment = create(mode);
    experiment.prepare();
    experiment.measure({outcome: 3});
    experiment.setClassicalChannel(false);
    experiment.sendMessage();
    experiment.correct();
    const result = experiment.verify();
    assert.equal(result.messageReceived, false);
    assert.equal(result.correction, 0);
    close(result.fidelity, expected);
    const physics = mode === 'teleportation' ? teleportation({classicalChannel: false}) : entanglementSwapping({classicalChannel: false});
    assert.deepEqual(result.state, physics.bob ?? physics.cb);
    experiment.setClassicalChannel(true);
    close(experiment.run({outcome: 3}).fidelity, 1);
  }
});

test('a delivered message stays known and correction before delivery uses an ensemble', () => {
  const experiment = create();
  experiment.prepare();
  experiment.measure({outcome: 3});
  experiment.sendMessage();
  experiment.setClassicalChannel(false);
  experiment.correct();
  close(experiment.verify().fidelity, 1);
  experiment.setClassicalChannel(true);
  experiment.prepare();
  experiment.measure({outcome: 3});
  experiment.correct();
  close(experiment.verify().fidelity, .5);
});

test('equipment switches produce resource failure, unavailable Bell measurement and missing gates', () => {
  const experiment = create('teleportation', {equipment: {source: false}});
  close(experiment.run().fidelity, .5);
  experiment.configure({equipment: {source: true, correctionX: false}});
  const wrong = experiment.run({outcome: 1});
  assert.equal(wrong.correction, 0);
  assert.equal(wrong.universallyCorrect, false);
  experiment.configure({equipment: {bellMeasurement: false}});
  const blocked = experiment.run();
  assert.equal(blocked.success, false);
  assert.equal(blocked.failureReason, 'bell-measurement-disabled');
  assert.equal(blocked.outcome, null);
  assert.equal(blocked.state, null);
  assert.equal(blocked.fidelity, null);
});

test('classical runs respect X/Y/Z probabilities, output noise and missing messages', () => {
  const experiment = create('classical', {theta: Math.PI / 2, phi: Math.PI / 2, basis: 'Y'});
  const result = experiment.run({outcome: 0});
  close(result.fidelity, 1);
  assert.throws(() => experiment.run({outcome: 1}));
  assert.equal(experiment.snapshot.trial, null);
  experiment.configure({noise: 'depolarizing', strength: 1});
  close(experiment.run().fidelity, .5);
  experiment.configure({noise: 'none', equipment: {classicalChannel: false}});
  close(experiment.run().fidelity, .5);
});

test('noise, pair quality, hardware losses and duration propagate independently', () => {
  const experiment = create('teleportation', {noise: 'phase', strength: 1,
    theta: Math.PI / 2, phi: 0, hardware: {duration: 9}});
  const noisy = experiment.run();
  close(noisy.fidelity, .5);
  close(noisy.successProbability, 1);
  close(noisy.duration, 9);
  experiment.configure({hardware: {transmissions: [0]}});
  const lost = experiment.run();
  assert.equal(lost.success, false);
  assert.equal(lost.fidelity, null);
  assert.equal(lost.verificationPassed, null);
  assert.equal(lost.failureReason, 'loss-or-detection-failure');
  const swap = create('swapping', {qualityCA: .5, qualityAB: .8,
    channels: [{qubit: 0, noise: 'phase', strength: .4}], noise: 'damping', strength: .2});
  const expected = entanglementSwapping({qualityCA: .5, qualityAB: .8,
    channels: [{qubit: 0, noise: 'phase', strength: .4}, {qubit: 3, noise: 'damping', strength: .2}]});
  close(swap.run({outcome: 2}).fidelity, expected.branches[2].fidelity);
});

test('seeded series reproduce natural Bell statistics and conditional loss-independent fidelity', async () => {
  const config = {hardware: {transmissions: [.8, .5], detectorEfficiencies: [.8], bellEfficiency: .8}};
  const first = create('teleportation', config), second = create('teleportation', config);
  const result = await first.runSeries(2000);
  assert.deepEqual(result, await second.runSeries(2000));
  assert.equal(result.completed, true);
  assert.equal(result.attempts, 2000);
  assert.equal(result.successes + result.failures, 2000);
  assert.equal(result.outcomeCounts.reduce((sum, count) => sum + count, 0), result.successes);
  near(result.successRate, .8 * .5 * .8 * .8, .035);
  close(result.meanFidelity, 1);
  close(result.meanConditionalFidelity, 1);
  close(result.verificationRate, 1);
  for (const count of result.outcomeCounts) near(count / result.successes, .25, .06);
});

test('uniform classical series approaches 2/3 and all-loss series has no conditional fidelity', async () => {
  const experiment = create('classical');
  const result = await experiment.runSeries(4000, {ensemble: 'uniform'});
  near(result.meanFidelity, 2 / 3, .025);
  near(result.verificationRate, result.meanFidelity, .025);
  near(result.outcomeCounts[0] / result.successes, .5, .03);
  experiment.configure({hardware: {transmissions: [0]}});
  const lost = await experiment.runSeries(20);
  assert.equal(lost.successRate, 0);
  assert.equal(lost.meanFidelity, null);
  assert.equal(lost.meanConditionalFidelity, null);
  assert.equal(lost.verificationRate, null);
  assert.deepEqual(lost.outcomeCounts, [0, 0]);
});

test('every swapping trial prepares fresh pairs and performs only one destructive verification', async () => {
  const experiment = create('swapping');
  const ids = [];
  experiment.subscribe(({type, snapshot}) => {
    if (type === 'trial') ids.push(snapshot.trial.id);
  });
  const result = await experiment.runSeries(160, {bases: ['Y', 'Y']});
  assert.equal(new Set(ids).size, 160);
  assert.equal(result.jointCounts[0], 0);
  assert.equal(result.jointCounts[3], 0);
  assert.equal(result.jointCounts[1] + result.jointCounts[2], 160);
  assert.equal(result.verificationRate, null);
  close(result.meanFidelity, 1);
  assert.throws(() => experiment.verify());
  const state = experiment.snapshot.trial.result.state;
  state.fill(0);
  const fresh = experiment.run({outcome: 3});
  close(fresh.fidelity, 1);
  assert.equal(fresh.jointOutcome, null);
});

test('forced series are labelled and zero-fidelity verification differs from detection success', async () => {
  const experiment = create('swapping');
  const result = await experiment.runSeries(12, {outcome: 1, correction: 0});
  assert.equal(result.forcedOutcome, true);
  assert.deepEqual(result.outcomeCounts, [0, 12, 0, 0]);
  close(result.successRate, 1);
  close(result.meanFidelity, 0);
  close(result.verificationRate, 0);
});

test('pause ends a series at a trial boundary and init permits a new series', async () => {
  const experiment = create();
  const unsubscribe = experiment.subscribe(({type, snapshot}) => {
    if (type === 'trial' && snapshot.series.attempts === 3) experiment.pause();
  });
  const interrupted = await experiment.runSeries(100);
  assert.equal(interrupted.attempts, 3);
  assert.equal(interrupted.interrupted, true);
  assert.equal(interrupted.completed, false);
  assert.equal(experiment.snapshot.status, 'paused');
  unsubscribe();
  experiment.init();
  assert.equal((await experiment.runSeries(2)).completed, true);
});

test('reset and destroy cancel pending series waits and prevent concurrent mutation', async () => {
  for (const action of ['reset', 'destroy']) {
    const experiment = create();
    const pending = experiment.runSeries(100);
    assert.throws(() => experiment.run());
    assert.throws(() => experiment.configure({strength: .5}));
    await assert.rejects(experiment.runSeries(2));
    experiment[action]();
    const result = await pending;
    assert.equal(result.attempts, 10);
    assert.equal(result.interrupted, true);
    assert.equal(experiment.snapshot.trial, null);
    assert.equal(experiment.snapshot.series, null);
  }
});

test('invalid configuration and actions fail without overwriting a valid configuration', async () => {
  const experiment = create();
  const initial = experiment.snapshot;
  for (const patch of [{noise: 'bad'}, {strength: 2}, {quality: -1}, {equipment: {source: 0}},
    {equipment: {bad: true}}, {hardware: {detectorEfficiencies: [-1]}}, {correction: 4}, {unknown: 1}]) {
    assert.throws(() => experiment.configure(patch));
    assert.deepEqual(experiment.snapshot, initial);
  }
  assert.throws(() => experiment.setStage(0));
  assert.throws(() => experiment.setMode('bad'));
  assert.throws(() => experiment.setClassicalChannel(1));
  assert.throws(() => experiment.run({bases: ['Z', 'Z']}));
  assert.throws(() => experiment.run({outcome: 4}));
  for (const n of [0, -1, 1.5, Infinity]) await assert.rejects(experiment.runSeries(n));
  const broken = new StateTransferExperiment({random: () => 1});
  broken.init();
  assert.throws(() => broken.run(), RangeError);
  assert.equal(broken.snapshot.trial, null);
});

test('verification preserves Alice–Bob conditional correlations even without a delivered message', () => {
  const experiment = create('swapping', {equipment: {classicalChannel: false}});
  const phi = experiment.run({outcome: 0});
  close(phi.fidelity, .25);
  close(phi.conditionalFidelity, 1);
  assert.equal(phi.verificationPassed, true);
  const psi = experiment.run({outcome: 1});
  close(psi.fidelity, .25);
  close(psi.conditionalFidelity, 0);
  assert.equal(psi.verificationPassed, false);
  const joint = experiment.run({outcome: 1, bases: ['Z', 'Z']});
  assert.ok([1, 2].includes(joint.jointOutcome));
  assert.equal(experiment.snapshot.trial.verificationState, undefined);
});

test('pause preserves a manual trial and disabled Bell hardware reports zero success probability', () => {
  const experiment = create();
  experiment.prepare();
  experiment.measure({outcome: 2});
  const id = experiment.snapshot.trial.id;
  experiment.pause();
  experiment.init();
  experiment.sendMessage();
  experiment.correct();
  const result = experiment.verify();
  assert.equal(result.id, id);
  close(result.fidelity, 1);
  experiment.configure({equipment: {bellMeasurement: false}});
  close(experiment.run().successProbability, 0);
});
