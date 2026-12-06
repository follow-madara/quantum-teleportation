import test from 'node:test';
import assert from 'node:assert/strict';
import {bellFidelity, entanglementSwapping, noiseChannel} from '../dist/state-transfer-physics.js';
import {FIBER_SPEED_KM_PER_SECOND, TERRAIN, CABLES, REPEATER_TYPES,
  fiberTransmission, propagationTime, fiberSpan, fidelityToVisibility, visibilityToFidelity,
  wernerState, decayMemory, swapWerner, purifyWerner, hashingYield,
  createRepeaterChain, createNetworkState, stepNetwork, networkMetrics} from '../dist/repeaters-physics.js';
import {RepeatersExperiment, REPEATER_LEVELS} from '../dist/repeaters-experiment.js';
import {repeatersContent} from '../dist/repeaters-content.js';

function close(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);
}
function seeded(seed = 147) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function draws(values, fallback = .999999) {
  let index = 0;
  return () => values[index++] ?? fallback;
}
function chainWith(types = [], extra = {}) {
  return createRepeaterChain({segments: Array.from({length: types.length + 1}, () => ({spans: [{lengthKm: 1}]})),
    repeaters: types, ...extra});
}
function advance(chain, count, random = seeded()) {
  let state = createNetworkState(chain);
  for (let i = 0; i < count; i++) state = stepNetwork(chain, state, {random});
  return state;
}
function experiment(level = 'plain', random = seeded()) {
  const instance = new RepeatersExperiment({level, random});
  instance.init();
  return instance;
}

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

test('fiber attenuation follows decibels, composes along spans and uses seconds', () => {
  close(fiberTransmission(0), 1);
  close(fiberTransmission(50), .1);
  close(fiberTransmission(100), .01);
  close(fiberTransmission(100, .3), .001);
  close(fiberTransmission(40) * fiberTransmission(60), fiberTransmission(100));
  close(propagationTime(100), .0005);
  close(propagationTime(FIBER_SPEED_KM_PER_SECOND), 1);
  const plain = fiberSpan({lengthKm: 50});
  const mountain = fiberSpan({lengthKm: 50, terrain: 'mountain'});
  const river = fiberSpan({lengthKm: 50, terrain: 'river'});
  const lowLoss = fiberSpan({lengthKm: 50, cable: 'lowLoss'});
  assert.ok(plain.transmission > mountain.transmission && mountain.transmission > river.transmission);
  assert.ok(plain.cost < mountain.cost && mountain.cost < river.cost);
  assert.ok(lowLoss.transmission > plain.transmission && lowLoss.cost > plain.cost);
});

test('Werner matrices share the existing density-matrix format and physical eigenvalues', () => {
  for (const visibility of [0, 1 / 3, .7, 1]) {
    const state = wernerState(visibility), fidelity = visibilityToFidelity(visibility);
    assert.ok(state instanceof Float64Array);
    assert.equal(state.length, 32);
    close(bellFidelity(state), fidelity);
    close(fidelityToVisibility(fidelity), visibility);
    close([0, 10, 20, 30].reduce((sum, i) => sum + state[i], 0), 1);
    assert.ok(fidelity >= 0 && (1 - visibility) / 4 >= 0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      close(state[2 * (i * 4 + j)], state[2 * (j * 4 + i)]);
      close(state[2 * (i * 4 + j) + 1], 0);
    }
  }
});

test('Werner swapping and gate noise agree with the four-qubit density-matrix kernel', () => {
  for (const [a, b, gateFidelity] of [[1, 1, 1], [.8, .6, 1], [.8, .6, .94]]) {
    const compact = swapWerner([a, b], [gateFidelity]);
    const full = entanglementSwapping({qualityCA: a, qualityAB: b});
    const noisy = noiseChannel(full.cb, {qubit: 1, noise: 'depolarizing', strength: 1 - fidelityToVisibility(gateFidelity)});
    const state = wernerState(compact.visibility);
    state.forEach((value, index) => close(value, noisy[index]));
    close(compact.fidelity, bellFidelity(noisy));
  }
});

test('memory accumulates depolarization per stored endpoint and expires beyond the lifetime', () => {
  close(decayMemory(.8, 0, [.2, .4]).visibility, .8);
  close(decayMemory(.8, .1, [.2, .4]).visibility, .8 * Math.exp(-.75));
  const first = decayMemory(.8, .04, [.2, .4]);
  close(decayMemory(first.visibility, .06, [.2, .4]).visibility, decayMemory(.8, .1, [.2, .4]).visibility);
  assert.equal(decayMemory(1, .2, [.2, .4]).expired, false);
  assert.deepEqual(decayMemory(1, .200001, [.2, .4]), {expired: true, visibility: null});
});

test('adding imperfect swaps eventually destroys the Bell fidelity witness', () => {
  let previous = 1;
  for (let count = 1; count <= 30; count++) {
    const result = swapWerner(Array(count + 1).fill(1), Array(count).fill(.95));
    close(result.visibility, fidelityToVisibility(.95) ** count);
    assert.ok(result.fidelity < previous);
    previous = result.fidelity;
  }
  assert.ok(previous < .5);
  close(swapWerner([1, 1, 1], [1, 1]).fidelity, 1);
});

test('BBPSSW has analytic success probability, uses two pairs and includes operation noise', () => {
  const input = fidelityToVisibility(.8), result = purifyWerner(input, input);
  close(result.successProbability, .768888888888889);
  close(result.fidelity, .838150289017341);
  assert.equal(result.inputPairs, 2);
  close(purifyWerner(1, 1).fidelity, 1);
  close(purifyWerner(1 / 3, 1 / 3).fidelity, .5);
  assert.ok(purifyWerner(input, input, .95).fidelity < result.fidelity);
  const a = fidelityToVisibility(.9), b = fidelityToVisibility(.7);
  close(purifyWerner(a, b).fidelity, purifyWerner(b, a).fidelity);
});

test('hashing ebits do not count every noisy entangled pair as one perfect ebit', () => {
  close(hashingYield(1), 1);
  close(hashingYield(0), 0);
  close(hashingYield(1 / 3), 0);
  assert.ok(hashingYield(.9) > 0 && hashingYield(.9) < 1);
  close(hashingYield(fidelityToVisibility(.75)), 0);
});

test('link losses and detector efficiency change probability without changing source fidelity', () => {
  const high = chainWith([], {sourceEfficiency: 1, detectorEfficiency: 1, linkBellProbability: 1});
  const low = chainWith([], {sourceEfficiency: .4, detectorEfficiency: .5, linkBellProbability: .6});
  close(low.links[0].successProbability / high.links[0].successProbability, .4 * .5 ** 2 * .6);
  close(low.links[0].visibility, high.links[0].visibility);
  const a = advance(high, 2, () => 0), b = advance(low, 2, () => 0);
  close(a.lastPair.fidelity, b.lastPair.fidelity);
  const none = chainWith([], {detectorEfficiency: 0});
  const metrics = networkMetrics(none, advance(none, 100, () => 0));
  assert.equal(metrics.meanFidelity, null);
  assert.equal(metrics.meanLatencySeconds, null);
  assert.equal(metrics.effectiveRateHz, 0);
  assert.equal(metrics.ebitsPerSecond, 0);
});

test('bare cable junctions compose attenuation and do not duplicate sources or detectors', () => {
  const chain = createRepeaterChain({segments: [{spans: [
    {lengthKm: 30, terrain: 'mountain'}, {lengthKm: 20, terrain: 'river'}
  ]}]});
  close(chain.links[0].transmission, fiberTransmission(30, .28) * fiberTransmission(20, .35));
  close(chain.links[0].successProbability, .8 * .9 ** 2 * .5 * chain.links[0].transmission);
  close(chain.lengthKm, 50);
  close(chain.classicalSeconds, propagationTime(50));
  close(chain.budgetSpent, 30 * 7 + 20 * 10);
});

test('memoryless nodes require joint success, including mixed chains and proper heralding time', () => {
  const optical = chainWith(['optical', 'optical']);
  assert.equal(optical.blocks.length, 1);
  close(optical.blocks[0].successProbability,
    optical.links.reduce((p, link) => p * link.successProbability, 1) * .5 ** 2);
  close(optical.simultaneousSuccessProbability, optical.blocks[0].successProbability);
  const mixed = chainWith(['optical', 'basic', 'optical']);
  assert.deepEqual(mixed.blocks.map(block => block.linkIds), [[0, 1], [2, 3]]);
  assert.equal(mixed.swappingNodes.length, 1);
  const long = chainWith(['optical', 'optical'], {sourcePeriodSeconds: .000001});
  close(long.slotSeconds, 2 * propagationTime(3));
});

test('memory preserves a successful segment while its neighbor is retried', () => {
  const chain = chainWith(['basic']);
  let state = createNetworkState(chain);
  const random = draws([0, .999, 0, 0]);
  state = stepNetwork(chain, state, {random});
  assert.ok(state.blocks[0].ready);
  assert.equal(state.blocks[1].ready, null);
  state = stepNetwork(chain, state, {random});
  assert.deepEqual(state.stats.segmentAttempts, [1, 2]);
  assert.ok(state.pending);
  const optical = chainWith(['optical']);
  let memoryless = stepNetwork(optical, createNetworkState(optical), {random: draws([0, .999])});
  assert.equal(memoryless.blocks[0].ready, null);
  memoryless = stepNetwork(optical, memoryless, {random: draws([.999, 0])});
  assert.equal(memoryless.pending, null);
  assert.deepEqual(memoryless.stats.segmentAttempts, [2, 2]);
});

test('simulated memory timeouts discard stored pairs rather than resetting their age', () => {
  const chain = chainWith(['basic'], {sourcePeriodSeconds: .05});
  let state = stepNetwork(chain, createNetworkState(chain), {random: draws([0, .999])});
  const birth = state.blocks[0].ready.createdAt;
  for (let i = 0; i < 2; i++) state = stepNetwork(chain, state, {random: () => .999});
  assert.ok(state.timeSeconds - birth > REPEATER_TYPES.basic.memorySeconds);
  assert.equal(state.blocks[0].ready, null);
  assert.equal(state.stats.memoryTimeouts, 1);
  assert.ok(state.events.some(event => event.type === 'memory-timeout' && event.blockId === 0));
});

test('classical delivery takes physical time and final endpoint storage can expire', () => {
  const chain = chainWith([], {sourceFidelity: 1});
  const pending = stepNetwork(chain, createNetworkState(chain), {random: () => 0});
  assert.ok(pending.pending);
  assert.equal(pending.stats.pairsDelivered, 0);
  const delivered = stepNetwork(chain, pending, {random: () => 0});
  close(delivered.timeSeconds, chain.slotSeconds + chain.classicalSeconds);
  close(delivered.lastPair.fidelity, visibilityToFidelity(Math.exp(-2 * delivered.timeSeconds / chain.endpointMemorySeconds)));
  assert.ok(delivered.events.some(event => event.type === 'pair-complete'));
  const short = chainWith([], {endpointMemorySeconds: .000102});
  const expired = advance(short, 2, () => 0);
  assert.equal(expired.stats.pairsDelivered, 0);
  assert.equal(expired.stats.memoryTimeouts, 1);
  assert.ok(expired.events.some(event => event.type === 'memory-timeout' && event.delivery));
});

test('failed swapping consumes all assembled input pairs and the next attempt is fresh', () => {
  const chain = chainWith(['basic']);
  let state = stepNetwork(chain, createNetworkState(chain), {random: draws([0, 0, .999])});
  assert.equal(state.stats.swapFailures, 1);
  assert.equal(state.pending, null);
  assert.ok(state.blocks.every(block => block.ready === null));
  state = stepNetwork(chain, state, {random: () => 0});
  assert.deepEqual(state.stats.segmentAttempts, [2, 2]);
  assert.equal(state.pending.createdAt, chain.slotSeconds);
});

test('purification consumes pairs, preserves storage age and waits for its classical comparison', () => {
  const chain = chainWith([{type: 'advanced', purification: true}], {sourceFidelity: .9});
  let state = stepNetwork(chain, createNetworkState(chain), {random: () => 0});
  assert.ok(state.blocks.every(block => block.buffer.length === 1));
  assert.equal(state.stats.purificationAttempts, 0);
  state = stepNetwork(chain, state, {random: () => 0});
  assert.equal(state.stats.purificationAttempts, 2);
  assert.equal(state.stats.rawPairsGenerated, 4);
  assert.equal(state.pending, null);
  assert.ok(state.blocks.every(block => block.ready && block.ready.createdAt === 0));
  assert.ok(state.blocks.every(block => block.ready.availableAt > state.timeSeconds));
  const before = state.blocks[0].ready.visibility;
  state = stepNetwork(chain, state, {random: () => 0});
  assert.ok(state.pending);
  assert.ok(state.pending.visibility < before ** 2);
  state = stepNetwork(chain, state, {random: () => 0});
  assert.ok(state.lastPair);
  close(state.lastPair.ageSeconds, state.timeSeconds);
  assert.ok(state.lastPair.fidelity > .9 ** 2);
});

test('purification failure discards both inputs and cannot reuse a successful pair', () => {
  const chain = chainWith([{type: 'advanced', purification: true}], {sourceFidelity: .8});
  let state = stepNetwork(chain, createNetworkState(chain), {random: () => 0});
  state = stepNetwork(chain, state, {random: draws([0, .999, 0, .999])});
  assert.equal(state.stats.purificationFailures, 2);
  assert.ok(state.blocks.every(block => block.ready === null && block.buffer.length === 0));
  state = stepNetwork(chain, state, {random: () => 0});
  assert.ok(state.blocks.every(block => block.buffer.length === 1));
  assert.equal(state.stats.purificationAttempts, 2);
});

test('memoryless Monte Carlo outcomes agree with the product law', () => {
  const chain = chainWith(['optical']);
  const state = advance(chain, 50000);
  const expected = chain.simultaneousSuccessProbability;
  const observed = state.stats.pairsDelivered / state.rounds;
  const sigma = Math.sqrt(expected * (1 - expected) / state.rounds);
  assert.ok(Math.abs(observed - expected) < 6 * sigma);
  assert.ok(chainWith(['optical', 'optical']).simultaneousSuccessProbability < expected);
});

test('pure stepping preserves its input and reports rates from complete model time', () => {
  const chain = chainWith([]);
  const initial = createNetworkState(chain), copy = structuredClone(initial);
  const after = stepNetwork(chain, initial, {random: () => 0});
  assert.deepEqual(initial, copy);
  assert.equal(after.lastPair, null);
  const state = stepNetwork(chain, after, {random: () => 0});
  const metrics = networkMetrics(chain, state);
  close(metrics.pairRateHz, 1 / state.timeSeconds);
  close(metrics.meanLatencySeconds, state.timeSeconds);
  close(metrics.meanFidelity, state.lastPair.fidelity);
  close(metrics.ebitsPerSecond, hashingYield(state.lastPair.visibility) / state.timeSeconds);
  assert.ok(metrics.ebitsPerSecond <= metrics.entangledPairRateHz);
});

test('physics rejects nonphysical parameters, unknown equipment and invalid random output', () => {
  for (const value of [-1, NaN, Infinity]) {
    assert.throws(() => fiberTransmission(value), RangeError);
    assert.throws(() => propagationTime(value), RangeError);
    assert.throws(() => wernerState(value), RangeError);
  }
  assert.throws(() => fiberSpan({lengthKm: 1, terrain: 'sea'}), RangeError);
  assert.throws(() => fiberSpan({lengthKm: 0}), RangeError);
  assert.throws(() => decayMemory(1, 0, [0]), RangeError);
  assert.throws(() => fidelityToVisibility(.2), RangeError);
  assert.throws(() => chainWith(['unknown']), RangeError);
  assert.throws(() => chainWith([], {detectorEfficiency: 1.1}), RangeError);
  assert.throws(() => chainWith([], {sourcePeriodSeconds: 0}), RangeError);
  assert.throws(() => chainWith([], {fidelityThreshold: .5}), RangeError);
  assert.throws(() => chainWith([{type: 'basic', purification: true}]), RangeError);
  assert.throws(() => chainWith([{type: 'advanced', purification: true}, 'basic']), RangeError);
  const chain = chainWith([]), initial = createNetworkState(chain);
  for (const value of [-1, 1, NaN]) assert.throws(() => stepNetwork(chain, initial, {random: () => value}), RangeError);
  assert.equal(initial.timeSeconds, 0);
});

test('controller lifecycle, subscriptions and snapshots keep mutable state isolated', () => {
  const instance = new RepeatersExperiment();
  assert.throws(() => instance.step());
  instance.init();
  instance.setRoute(['a', 'm', 'b']);
  const seen = [];
  const unsubscribe = instance.subscribe(event => {
    seen.push(event.type);
    event.snapshot.design.route[0] = 'mutated';
  });
  instance.step();
  assert.deepEqual(seen, ['step']);
  assert.equal(instance.snapshot.design.route[0], 'a');
  const snapshot = instance.snapshot;
  snapshot.network.links[0].visibility = 0;
  snapshot.simulation.stats.pairsDelivered = 999;
  assert.notEqual(instance.snapshot.network.links[0].visibility, 0);
  assert.equal(instance.snapshot.metrics.pairsDelivered, 0);
  instance.pause();
  const time = instance.snapshot.simulation.timeSeconds;
  assert.throws(() => instance.step());
  instance.init();
  assert.equal(instance.snapshot.simulation.timeSeconds, time);
  unsubscribe();
  instance.reset();
  assert.equal(instance.snapshot.simulation.timeSeconds, 0);
  assert.equal(instance.snapshot.design.route.length, 3);
  instance.reset({keepDesign: false});
  assert.equal(instance.snapshot.design.route.length, 0);
  instance.destroy();
  instance.destroy();
  assert.equal(instance.snapshot.status, 'destroyed');
  assert.throws(() => instance.init());
  assert.throws(() => instance.subscribe(() => {}));
  assert.throws(() => instance.reset());
});

test('budget changes are atomic, upgrades replace cost and demolition refunds equipment', () => {
  const instance = experiment();
  instance.setRoute(['a', 'm', 'b']);
  assert.equal(instance.snapshot.budget.spent, 360);
  instance.placeRepeater('m', 'optical');
  assert.equal(instance.snapshot.budget.spent, 390);
  instance.placeRepeater('m', 'basic');
  assert.equal(instance.snapshot.budget.spent, 490);
  assert.equal(instance.snapshot.budget.remaining, 110);
  const before = instance.snapshot;
  assert.throws(() => instance.placeRepeater('m', 'advanced'), {code: 'budget-exceeded'});
  assert.deepEqual(instance.snapshot, before);
  assert.throws(() => instance.setCable('am', 'lowLoss'), {code: 'budget-exceeded'});
  assert.deepEqual(instance.snapshot, before);
  instance.removeRepeater('m');
  assert.equal(instance.snapshot.budget.spent, 360);
  assert.equal(instance.snapshot.network.links.length, 1);
  instance.setCable('am', 'lowLoss');
  close(instance.snapshot.budget.spent, 504);
  instance.destroy();
});

test('routes follow terrain edges, passive sites do not create repeaters and switching refunds removed sites', () => {
  const instance = experiment('terrain');
  instance.setRoute(['a', 'ridge', 'ford', 'bank', 'b']);
  const direct = instance.snapshot;
  assert.equal(direct.budget.spent, 1360);
  assert.equal(direct.network.links.length, 1);
  instance.placeRepeater('ridge', 'basic');
  assert.equal(instance.snapshot.network.links.length, 2);
  instance.setRoute(['a', 'south1', 'south2', 'south3', 'b']);
  const detour = instance.snapshot;
  assert.equal(detour.budget.spent, 540);
  assert.equal(detour.network.links.length, 1);
  assert.deepEqual(detour.design.repeaters, {});
  assert.ok(detour.network.links[0].transmission > direct.network.links[0].transmission);
  for (const route of [['a', 'b'], ['a', 'ridge', 'a', 'ridge', 'ford', 'bank', 'b'], ['b', 'bank', 'ford', 'ridge', 'a']]) {
    assert.throws(() => instance.setRoute(route), RangeError);
    assert.deepEqual(instance.snapshot, detour);
  }
  assert.throws(() => instance.placeRepeater('ridge', 'basic'), {code: 'invalid-repeater'});
  assert.throws(() => instance.placeRepeater('a', 'basic'), {code: 'invalid-repeater'});
  assert.throws(() => instance.setCable('not-an-edge', 'standard'), {code: 'invalid-cable'});
  instance.destroy();
});

test('editing starts a fresh measurement and changing level clears design, budget and statistics', () => {
  const instance = experiment();
  instance.applyDesign(REPEATER_LEVELS[0].suggestedDesign);
  instance.runSteps(100);
  assert.ok(instance.snapshot.metrics.durationSeconds > 0);
  instance.placeRepeater('m', 'optical');
  assert.equal(instance.snapshot.metrics.durationSeconds, 0);
  assert.equal(instance.snapshot.metrics.pairsDelivered, 0);
  instance.setLevel('backbone');
  assert.equal(instance.snapshot.level.id, 'backbone');
  assert.equal(instance.snapshot.budget.remaining, 2400);
  assert.equal(instance.snapshot.simulation, null);
  assert.throws(() => instance.step(), {code: 'no-route'});
  assert.throws(() => instance.setLevel('missing'), {code: 'unknown-level'});
  instance.destroy();
});

test('each authored level has an affordable working design under natural stochastic trials', () => {
  for (const level of REPEATER_LEVELS) {
    const instance = experiment(level.id);
    instance.applyDesign(level.suggestedDesign);
    const result = instance.runSteps(100000);
    assert.ok(result.budget.remaining >= 0, level.id);
    assert.ok(result.metrics.pairsDelivered >= level.targets.minimumPairs, level.id);
    assert.ok(result.assessment.passed, `${level.id}: ${JSON.stringify({metrics: result.metrics, assessment: result.assessment})}`);
    instance.destroy();
  }
});

test('the purification level cannot pass fidelity by adding advanced swaps alone', () => {
  const level = REPEATER_LEVELS.find(entry => entry.id === 'purification');
  const design = structuredClone(level.suggestedDesign);
  Object.values(design.repeaters).forEach(node => { node.purification = false; });
  const instance = experiment(level.id);
  instance.applyDesign(design);
  const result = instance.runSteps(30000);
  assert.equal(result.metrics.qualifiedPairs, 0);
  assert.ok(result.assessment.reasons.includes('fidelity-below-threshold'));
  assert.ok(result.assessment.diagnostics.includes('swapping-noise'));
  assert.equal(result.assessment.passed, false);
  instance.destroy();
});

test('a lucky single completed pair does not complete a level', () => {
  const instance = experiment('plain', () => 0);
  instance.applyDesign(REPEATER_LEVELS[0].suggestedDesign);
  const result = instance.runSteps(2);
  assert.equal(result.metrics.pairsDelivered, 1);
  assert.ok(result.metrics.meanFidelity >= result.level.targets.fidelity);
  assert.equal(result.assessment.passed, false);
  assert.ok(result.assessment.reasons.includes('collect-data'));
  instance.destroy();
});

test('continuous scheduling matches manual steps and can pause from a subscriber', async () => {
  const manual = experiment('plain', seeded(412)), continuous = experiment('plain', seeded(412));
  for (const instance of [manual, continuous]) instance.applyDesign(REPEATER_LEVELS[0].suggestedDesign);
  manual.runSteps(50);
  let steps = 0;
  const stopped = new Promise(resolve => {
    continuous.subscribe(event => {
      if (event.type === 'step' && ++steps === 50) {
        continuous.pause();
        resolve();
      }
    });
  });
  continuous.start({intervalMs: 1, stepsPerTick: 5});
  assert.throws(() => continuous.step());
  assert.throws(() => continuous.placeRepeater('m', 'optical'));
  await stopped;
  const paused = continuous.snapshot;
  await wait(10);
  assert.deepEqual(continuous.snapshot.simulation, paused.simulation);
  assert.deepEqual(continuous.snapshot.metrics, manual.snapshot.metrics);
  manual.destroy();
  continuous.destroy();
});

test('reset and destroy cancel scheduled work, and invalid randomness pauses with an error', async () => {
  const instance = experiment();
  instance.setRoute(['a', 'm', 'b']);
  instance.start({intervalMs: 10});
  instance.reset();
  await wait(20);
  assert.equal(instance.snapshot.metrics.durationSeconds, 0);
  instance.start({intervalMs: 10});
  instance.destroy();
  await wait(20);
  assert.equal(instance.snapshot.simulation, null);
  const invalid = experiment('plain', () => 1);
  invalid.setRoute(['a', 'm', 'b']);
  const reported = new Promise(resolve => invalid.subscribe(event => { if (event.type === 'error') resolve(event); }));
  invalid.start({intervalMs: 1});
  const event = await reported;
  assert.equal(event.snapshot.status, 'paused');
  assert.equal(event.snapshot.running, false);
  assert.equal(event.snapshot.lastError.code, 'simulation-error');
  assert.equal(event.snapshot.metrics.durationSeconds, 0);
  invalid.destroy();
});

test('Russian educational content is serializable, complete and agrees with levels and physics events', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(repeatersContent)), repeatersContent);
  assert.equal(repeatersContent.levels.length, 4);
  assert.deepEqual(repeatersContent.levels.map(level => level.id), REPEATER_LEVELS.map(level => level.id));
  for (const level of REPEATER_LEVELS) {
    assert.match(level.title, /[А-Яа-я]/u);
    assert.match(level.task, /[А-Яа-я]/u);
    assert.ok(level.hints.length >= 3);
    assert.equal(new Set(level.nodes.map(node => node.id)).size, level.nodes.length);
    assert.equal(new Set(level.edges.map(edge => edge.id)).size, level.edges.length);
    level.edges.forEach(edge => {
      assert.ok(level.nodes.some(node => node.id === edge.from));
      assert.ok(level.nodes.some(node => node.id === edge.to));
      assert.ok(Object.hasOwn(TERRAIN, edge.terrain));
    });
  }
  assert.deepEqual(Object.keys(repeatersContent.equipment), Object.keys(REPEATER_TYPES));
  for (const code of ['no-route', 'budget-exceeded', 'fidelity-below-threshold', 'rate-below-threshold',
    'memory-expired', 'fiber-loss', 'swapping-noise', 'purification-unavailable']) {
    assert.match(repeatersContent.failures[code].text, /[А-Яа-я]/u);
  }
  for (const block of [repeatersContent.technologicalLimits, repeatersContent.modelAssumptions]) {
    assert.match(block.title, /[А-Яа-я]/u);
    assert.ok(block.blocks.length >= 4);
    block.blocks.forEach(entry => assert.match(entry.text, /[А-Яа-я]/u));
  }
  const chain = chainWith([{type: 'advanced', purification: true}]);
  let state = createNetworkState(chain);
  for (let i = 0; i < 4; i++) {
    state = stepNetwork(chain, state, {random: () => 0});
    state.events.forEach(event => assert.ok(repeatersContent.events[event.type], event.type));
  }
  repeatersContent.sources.forEach(source => assert.equal(new URL(source.url).protocol, 'https:'));
  assert.ok(Object.isFrozen(REPEATER_LEVELS[0].nodes));
  assert.ok(Object.isFrozen(REPEATER_TYPES.advanced));
  assert.ok(Object.isFrozen(CABLES.lowLoss));
});

test('bounded measurement stops exactly at its sample size inside a large tick', {timeout: 2000}, async () => {
  const instance = experiment('plain', () => 0);
  instance.applyDesign(REPEATER_LEVELS[0].suggestedDesign);
  const completed = new Promise(resolve => instance.subscribe(event => { if (event.type === 'run-complete') resolve(event.snapshot); }));
  instance.start({intervalMs: 1, stepsPerTick: 1000, targetPairs: 30, maxDurationSeconds: 60, maxSteps: 100000});
  const result = await completed;
  assert.equal(result.metrics.pairsDelivered, 30);
  assert.equal(result.running, false);
  assert.equal(result.run.stopReason, 'sample-complete');
  assert.equal(result.run.status, 'completed');
  await wait(10);
  assert.equal(instance.snapshot.metrics.pairsDelivered, 30);
  instance.destroy();
});

test('unproductive bounded measurements stop at time or transition limits', {timeout: 2000}, async () => {
  for (const limits of [{maxDurationSeconds: .003}, {maxSteps: 7}]) {
    const instance = experiment('plain', () => .999999);
    instance.setRoute(['a', 'm', 'b']);
    const completed = new Promise(resolve => instance.subscribe(event => { if (event.type === 'run-complete') resolve(event.snapshot); }));
    instance.start({intervalMs: 1, stepsPerTick: 1000, targetPairs: 30, ...limits});
    const result = await completed;
    assert.equal(result.metrics.pairsDelivered, 0);
    assert.equal(result.running, false);
    assert.equal(result.run.stopReason, limits.maxSteps ? 'step-limit' : 'time-limit');
    if (limits.maxSteps) assert.equal(result.run.steps, 7);
    else assert.ok(result.metrics.durationSeconds >= limits.maxDurationSeconds);
    instance.destroy();
  }
});

test('resuming a bounded run retains its original sample and time limits', {timeout: 2000}, async () => {
  const instance = experiment('plain', () => 0);
  instance.applyDesign(REPEATER_LEVELS[0].suggestedDesign);
  let paused = false;
  instance.subscribe(event => {
    if (event.type === 'step' && event.snapshot.metrics.pairsDelivered === 3 && !paused) {
      paused = true;
      instance.pause();
    }
  });
  instance.start({intervalMs: 1, stepsPerTick: 100, targetPairs: 5, maxDurationSeconds: 60});
  while (!paused) await wait(1);
  const before = instance.snapshot.run;
  instance.init();
  const completed = new Promise(resolve => instance.subscribe(event => { if (event.type === 'run-complete') resolve(event.snapshot); }));
  instance.start({intervalMs: 1, stepsPerTick: 500, resume: true});
  const result = await completed;
  assert.equal(result.metrics.pairsDelivered, 5);
  assert.equal(result.run.startPairs, before.startPairs);
  assert.equal(result.run.startedAt, before.startedAt);
  assert.equal(result.run.targetPairs, 5);
  instance.reset();
  assert.equal(instance.snapshot.run, null);
  assert.throws(() => instance.start({resume: true}));
  for (const options of [{targetPairs: 0}, {maxDurationSeconds: Infinity}, {maxSteps: 1.5}]) assert.throws(() => instance.start(options), RangeError);
  instance.destroy();
});

test('all four walkthroughs match affordable authored designs and contain ordered Russian instructions', () => {
  assert.deepEqual(Object.keys(repeatersContent.walkthroughs), REPEATER_LEVELS.map(level => level.id));
  for (const level of REPEATER_LEVELS) {
    const guide = repeatersContent.walkthroughs[level.id];
    assert.match(guide.title, /[А-Яа-я]/u);
    assert.ok(guide.steps.length >= 5);
    guide.steps.forEach(step => assert.match(step, /[А-Яа-я]/u));
    const instance = experiment(level.id);
    instance.applyDesign(level.suggestedDesign);
    assert.equal(guide.cost, instance.snapshot.budget.spent);
    assert.ok(guide.cost <= level.budget);
    instance.destroy();
  }
});
