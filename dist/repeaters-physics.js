import {bellFidelity} from './state-transfer-physics.js';

export const FIBER_SPEED_KM_PER_SECOND = 200000;
export const TERRAIN = Object.freeze({
  plain: Object.freeze({alphaDbPerKm: .2, costPerKm: 3}),
  mountain: Object.freeze({alphaDbPerKm: .28, costPerKm: 7}),
  river: Object.freeze({alphaDbPerKm: .35, costPerKm: 10})
});
export const CABLES = Object.freeze({
  standard: Object.freeze({lossFactor: 1, costFactor: 1}),
  lowLoss: Object.freeze({lossFactor: .8, costFactor: 1.8})
});
export const REPEATER_TYPES = Object.freeze({
  optical: Object.freeze({cost: 30, memorySeconds: 0, memorySlots: 0,
    swapFidelity: .95, swapSuccessProbability: .5}),
  basic: Object.freeze({cost: 130, memorySeconds: .12, memorySlots: 1,
    swapFidelity: .985, swapSuccessProbability: .5}),
  advanced: Object.freeze({cost: 360, memorySeconds: 120, memorySlots: 2,
    swapFidelity: .998, swapSuccessProbability: .9})
});

function nonnegative(value, name) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${name} must be finite and nonnegative`);
  return value;
}
function positive(value, name) {
  nonnegative(value, name);
  if (value === 0) throw new RangeError(`${name} must be positive`);
  return value;
}
function probability(value, name) {
  nonnegative(value, name);
  if (value > 1) throw new RangeError(`${name} must be in [0, 1]`);
  return value;
}
function profile(table, key, name) {
  if (!Object.hasOwn(table, key)) throw new RangeError(`Unknown ${name}: ${key}`);
  return table[key];
}
function draw(random) {
  if (typeof random !== 'function') throw new TypeError('Expected random function');
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) throw new RangeError('random must return a number in [0, 1)');
  return value;
}

export function fiberTransmission(lengthKm, alphaDbPerKm = .2) {
  nonnegative(lengthKm, 'lengthKm');
  nonnegative(alphaDbPerKm, 'alphaDbPerKm');
  return 10 ** (-alphaDbPerKm * lengthKm / 10);
}

export function propagationTime(lengthKm) {
  return nonnegative(lengthKm, 'lengthKm') / FIBER_SPEED_KM_PER_SECOND;
}

export function fiberSpan({lengthKm, terrain = 'plain', cable = 'standard'} = {}) {
  positive(lengthKm, 'lengthKm');
  const ground = profile(TERRAIN, terrain, 'terrain'), wire = profile(CABLES, cable, 'cable');
  const alphaDbPerKm = ground.alphaDbPerKm * wire.lossFactor;
  return {lengthKm, terrain, cable, alphaDbPerKm,
    transmission: fiberTransmission(lengthKm, alphaDbPerKm),
    propagationSeconds: propagationTime(lengthKm), cost: lengthKm * ground.costPerKm * wire.costFactor};
}

export function fidelityToVisibility(fidelity) {
  probability(fidelity, 'fidelity');
  if (fidelity < .25) throw new RangeError('This Werner model requires fidelity >= 1/4');
  return (4 * fidelity - 1) / 3;
}

export function visibilityToFidelity(visibility) {
  return (1 + 3 * probability(visibility, 'visibility')) / 4;
}

export function wernerState(visibility) {
  probability(visibility, 'visibility');
  const state = new Float64Array(32);
  for (let i = 0; i < 4; i++) state[2 * (i * 4 + i)] = (1 - visibility) / 4;
  for (const i of [0, 3]) for (const j of [0, 3]) state[2 * (i * 4 + j)] += visibility / 2;
  return state;
}

export function decayMemory(visibility, elapsedSeconds, memorySeconds) {
  probability(visibility, 'visibility');
  nonnegative(elapsedSeconds, 'elapsedSeconds');
  if (!Array.isArray(memorySeconds) || !memorySeconds.length) throw new RangeError('Expected endpoint memory lifetimes');
  memorySeconds.forEach(time => positive(time, 'memorySeconds'));
  const expired = memorySeconds.some(time => elapsedSeconds > time);
  return {expired, visibility: expired ? null
    : visibility * Math.exp(-elapsedSeconds * memorySeconds.reduce((sum, time) => sum + 1 / time, 0))};
}

export function swapWerner(visibilities, swapFidelities = []) {
  if (!Array.isArray(visibilities) || !visibilities.length || !Array.isArray(swapFidelities)
    || swapFidelities.length !== visibilities.length - 1) throw new RangeError('Expected one swapping operation between each pair');
  const visibility = visibilities.reduce((v, x) => v * probability(x, 'visibility'), 1)
    * swapFidelities.reduce((v, x) => v * fidelityToVisibility(x), 1);
  return {visibility, fidelity: visibilityToFidelity(visibility)};
}

export function purifyWerner(first, second, gateFidelity = 1) {
  const a = visibilityToFidelity(first), b = visibilityToFidelity(second);
  const q = (1 - a) / 3, r = (1 - b) / 3;
  const successProbability = a * b + a * r + q * b + 5 * q * r;
  const idealFidelity = (a * b + q * r) / successProbability;
  const visibility = fidelityToVisibility(idealFidelity) * fidelityToVisibility(gateFidelity) ** 2;
  return {successProbability, visibility, fidelity: visibilityToFidelity(visibility), inputPairs: 2};
}

export function hashingYield(visibility) {
  const f = visibilityToFidelity(visibility), q = (1 - f) / 3;
  const entropy = -[f, q, q, q].reduce((sum, p) => sum + (p > 0 ? p * Math.log2(p) : 0), 0);
  return Math.max(0, 1 - entropy);
}

export function createRepeaterChain({segments, repeaters = [], sourceEfficiency = .8,
  detectorEfficiency = .9, linkBellProbability = .5, sourceFidelity = .995,
  sourcePeriodSeconds = .0001, endpointMemorySeconds = 120, fidelityThreshold = .75} = {}) {
  if (!Array.isArray(segments) || segments.length < 1 || segments.length > 64
    || !Array.isArray(repeaters) || repeaters.length !== segments.length - 1) {
    throw new RangeError('Expected 1–64 segments and one repeater per junction');
  }
  probability(sourceEfficiency, 'sourceEfficiency');
  probability(detectorEfficiency, 'detectorEfficiency');
  probability(linkBellProbability, 'linkBellProbability');
  const sourceVisibility = fidelityToVisibility(sourceFidelity);
  positive(sourcePeriodSeconds, 'sourcePeriodSeconds');
  positive(endpointMemorySeconds, 'endpointMemorySeconds');
  probability(fidelityThreshold, 'fidelityThreshold');
  if (fidelityThreshold <= .5) throw new RangeError('Protocol threshold must be above the entanglement witness');
  const links = segments.map((segment, index) => {
    if (!Array.isArray(segment.spans) || !segment.spans.length) throw new RangeError('Expected fiber spans');
    const spans = segment.spans.map(fiberSpan);
    const lengthKm = spans.reduce((sum, span) => sum + span.lengthKm, 0);
    const transmission = spans.reduce((product, span) => product * span.transmission, 1);
    return {id: index, spans, lengthKm, transmission,
      cost: spans.reduce((sum, span) => sum + span.cost, 0), propagationSeconds: propagationTime(lengthKm),
      successProbability: sourceEfficiency * detectorEfficiency ** 2 * linkBellProbability * transmission,
      visibility: sourceVisibility};
  });
  const nodes = repeaters.map((entry, index) => {
    const node = typeof entry === 'string' ? {type: entry} : entry;
    const properties = profile(REPEATER_TYPES, node?.type, 'repeater');
    const purification = node.purification ?? false;
    if (typeof purification !== 'boolean' || (purification && node.type !== 'advanced')) {
      throw new RangeError('Purification requires an advanced repeater');
    }
    return {id: index + 1, type: node.type, purification, ...properties};
  });
  const endpoint = {type: 'city', memorySeconds: endpointMemorySeconds, memorySlots: 2, purification: false};
  const boundaries = [{id: 0, ...endpoint}, ...nodes, {id: links.length, ...endpoint}];
  const blocks = [];
  let first = 0;
  for (let end = 1; end <= links.length; end++) {
    if (end < links.length && boundaries[end].type === 'optical') continue;
    const left = boundaries[first], right = boundaries[end];
    const internalNodes = boundaries.slice(first + 1, end);
    const blockLinks = links.slice(first, end);
    const purification = left.purification || right.purification;
    if (purification && Math.min(left.memorySlots, right.memorySlots) < 2) {
      throw new RangeError('Purification needs two memory slots at both ends of a block');
    }
    blocks.push({id: blocks.length, linkIds: blockLinks.map(link => link.id), internalNodes,
      left, right, memorySeconds: [left.memorySeconds, right.memorySeconds], purification,
      lengthKm: blockLinks.reduce((sum, link) => sum + link.lengthKm, 0),
      successProbability: blockLinks.reduce((p, link) => p * link.successProbability, 1)
        * internalNodes.reduce((p, node) => p * node.swapSuccessProbability, 1),
      visibility: swapWerner(blockLinks.map(link => link.visibility), internalNodes.map(node => node.swapFidelity)).visibility});
    first = end;
  }
  const lengthKm = links.reduce((sum, link) => sum + link.lengthKm, 0);
  const slotSeconds = Math.max(sourcePeriodSeconds, ...blocks.map(block => 2 * propagationTime(block.lengthKm)));
  const budgetSpent = links.reduce((sum, link) => sum + link.cost, 0) + nodes.reduce((sum, node) => sum + node.cost, 0);
  const swappingNodes = nodes.filter(node => node.memorySlots > 0);
  return {links, nodes, blocks, lengthKm, slotSeconds, fidelityThreshold, endpointMemorySeconds, budgetSpent,
    swappingNodes, classicalSeconds: propagationTime(lengthKm), swapSeconds: swappingNodes.length * .00001,
    simultaneousSuccessProbability: links.reduce((p, link) => p * link.successProbability, 1)
      * nodes.reduce((p, node) => p * node.swapSuccessProbability, 1)};
}

export function createNetworkState(chain) {
  return {timeSeconds: 0, rounds: 0, blocks: chain.blocks.map(() => ({buffer: [], ready: null})), pending: null,
    lastPair: null, events: [], stats: {segmentAttempts: chain.links.map(() => 0), segmentSuccesses: chain.links.map(() => 0),
      rawPairsGenerated: 0, swapAttempts: 0, swapFailures: 0, memoryTimeouts: 0,
      purificationAttempts: 0, purificationFailures: 0, pairsDelivered: 0, entangledPairs: 0,
      qualifiedPairs: 0, fidelitySum: 0, pairAgeSum: 0, hashingEbitsSum: 0}};
}

function event(state, type, details = {}) {
  state.events.push({type, timeSeconds: state.timeSeconds, ...details});
}

function agePair(pair, block, state) {
  if (block.memorySeconds.some(time => state.timeSeconds - pair.createdAt > time)) {
    state.stats.memoryTimeouts++;
    event(state, 'memory-timeout', {blockId: block.id, ageSeconds: state.timeSeconds - pair.createdAt});
    return null;
  }
  pair.visibility = decayMemory(pair.visibility, state.timeSeconds - pair.updatedAt, block.memorySeconds).visibility;
  pair.updatedAt = state.timeSeconds;
  return pair;
}

function generateBlock(chain, block, state, random) {
  let success = true;
  for (const linkId of block.linkIds) {
    const detected = draw(random) < chain.links[linkId].successProbability;
    state.stats.segmentAttempts[linkId]++;
    state.stats.segmentSuccesses[linkId] += Number(detected);
    state.stats.rawPairsGenerated += Number(detected);
    event(state, detected ? 'segment-success' : 'segment-failure', {segmentId: linkId, blockId: block.id});
    success = success && detected;
  }
  if (!success) return null;
  for (const node of block.internalNodes) {
    const swapped = draw(random) < node.swapSuccessProbability;
    state.stats.swapAttempts++;
    state.stats.swapFailures += Number(!swapped);
    event(state, 'swapping', {nodeId: node.id, success: swapped, memoryless: true});
    if (!swapped) return null;
  }
  return agePair({visibility: block.visibility, createdAt: state.timeSeconds - chain.slotSeconds,
    updatedAt: state.timeSeconds - chain.slotSeconds, availableAt: state.timeSeconds}, block, state);
}

function deliver(chain, state) {
  const pending = state.pending;
  state.timeSeconds = pending.availableAt;
  state.pending = null;
  if (pending.endpointBirths.some(birth => state.timeSeconds - birth > chain.endpointMemorySeconds)) {
    state.stats.memoryTimeouts++;
    event(state, 'memory-timeout', {delivery: true, ageSeconds: state.timeSeconds - pending.createdAt});
    return;
  }
  const visibility = decayMemory(pending.visibility, state.timeSeconds - pending.updatedAt,
    [chain.endpointMemorySeconds, chain.endpointMemorySeconds]).visibility;
  const densityMatrix = wernerState(visibility), fidelity = bellFidelity(densityMatrix);
  const entangled = fidelity > .5, qualified = fidelity >= chain.fidelityThreshold;
  const ageSeconds = state.timeSeconds - pending.createdAt;
  state.lastPair = {visibility, fidelity, entangled, qualified, densityMatrix, ageSeconds, timeSeconds: state.timeSeconds};
  state.stats.pairsDelivered++;
  state.stats.entangledPairs += Number(entangled);
  state.stats.qualifiedPairs += Number(qualified);
  state.stats.fidelitySum += fidelity;
  state.stats.pairAgeSum += ageSeconds;
  state.stats.hashingEbitsSum += hashingYield(visibility);
  event(state, 'pair-complete', {fidelity, entangled, qualified, ageSeconds});
}

export function stepNetwork(chain, current, {random = Math.random} = {}) {
  const state = structuredClone(current);
  state.events = [];
  if (state.pending) {
    deliver(chain, state);
    return state;
  }
  state.rounds++;
  state.timeSeconds += chain.slotSeconds;
  for (const block of chain.blocks) {
    const stored = state.blocks[block.id];
    stored.buffer = stored.buffer.map(pair => agePair(pair, block, state)).filter(Boolean);
    if (stored.ready) stored.ready = agePair(stored.ready, block, state);
    if (stored.ready) continue;
    const generated = generateBlock(chain, block, state, random);
    if (generated) {
      if (block.purification) stored.buffer.push(generated);
      else {
        stored.ready = generated;
        event(state, 'block-ready', {blockId: block.id});
      }
    }
    if (block.purification && stored.buffer.length === 2) {
      const [first, second] = stored.buffer;
      const result = purifyWerner(first.visibility, second.visibility, REPEATER_TYPES.advanced.swapFidelity);
      const success = draw(random) < result.successProbability;
      state.stats.purificationAttempts++;
      state.stats.purificationFailures += Number(!success);
      stored.buffer = [];
      event(state, 'purification', {blockId: block.id, success, inputPairs: 2, successProbability: result.successProbability});
      if (success) {
        stored.ready = {visibility: result.visibility, createdAt: Math.min(first.createdAt, second.createdAt),
          updatedAt: state.timeSeconds, availableAt: state.timeSeconds + 2 * propagationTime(block.lengthKm)};
        event(state, 'block-ready', {blockId: block.id, availableAt: stored.ready.availableAt, purified: true});
      }
    }
  }
  if (!state.blocks.every(block => block.ready && block.ready.availableAt <= state.timeSeconds)) return state;
  const pairs = state.blocks.map(block => block.ready);
  state.blocks.forEach(block => { block.ready = null; block.buffer = []; });
  for (const node of chain.swappingNodes) {
    const success = draw(random) < node.swapSuccessProbability;
    state.stats.swapAttempts++;
    state.stats.swapFailures += Number(!success);
    event(state, 'swapping', {nodeId: node.id, success, memoryless: false});
    if (!success) return state;
  }
  const output = swapWerner(pairs.map(pair => pair.visibility), chain.swappingNodes.map(node => node.swapFidelity));
  state.pending = {visibility: output.visibility, createdAt: Math.min(...pairs.map(pair => pair.createdAt)),
    endpointBirths: [pairs[0].createdAt, pairs.at(-1).createdAt], updatedAt: state.timeSeconds,
    availableAt: state.timeSeconds + chain.classicalSeconds + chain.swapSeconds};
  event(state, 'classical-message', {availableAt: state.pending.availableAt});
  return state;
}

export function networkMetrics(chain, state) {
  const stats = state.stats, durationSeconds = state.timeSeconds;
  return {durationSeconds, rounds: state.rounds, budgetSpent: chain.budgetSpent,
    pairsDelivered: stats.pairsDelivered, entangledPairs: stats.entangledPairs, qualifiedPairs: stats.qualifiedPairs,
    meanFidelity: stats.pairsDelivered ? stats.fidelitySum / stats.pairsDelivered : null,
    meanLatencySeconds: stats.pairsDelivered ? durationSeconds / stats.pairsDelivered : null,
    meanPairAgeSeconds: stats.pairsDelivered ? stats.pairAgeSum / stats.pairsDelivered : null,
    pairRateHz: durationSeconds ? stats.pairsDelivered / durationSeconds : 0,
    entangledPairRateHz: durationSeconds ? stats.entangledPairs / durationSeconds : 0,
    effectiveRateHz: durationSeconds ? stats.qualifiedPairs / durationSeconds : 0,
    ebitsPerSecond: durationSeconds ? stats.hashingEbitsSum / durationSeconds : 0,
    segmentSuccessRates: stats.segmentAttempts.map((attempts, i) => attempts ? stats.segmentSuccesses[i] / attempts : null),
    memoryTimeouts: stats.memoryTimeouts, swapFailures: stats.swapFailures,
    rawPairsGenerated: stats.rawPairsGenerated, purificationAttempts: stats.purificationAttempts,
    purificationFailures: stats.purificationFailures};
}
