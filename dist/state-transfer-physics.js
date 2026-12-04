
import {simulate, apply, local, reduced, input} from './physics.js';

const X = [0, 1, 1, 0];
const Z = [1, 0, 0, -1];
const H = [Math.SQRT1_2, Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2];
const axes = {X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1]};

function probability(value, name) {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${name} must be in [0, 1]`);
  }
  return value;
}

function dimension(state) {
  const size = Math.sqrt(state.length / 2);
  if (!Number.isInteger(Math.log2(size))) throw new RangeError('Expected a qubit density matrix');
  return size;
}

function qubitIndex(qubit, size) {
  if (!Number.isInteger(qubit) || qubit < 0 || qubit >= Math.log2(size)) {
    throw new RangeError('Invalid qubit index');
  }
}

function axis(basis) {
  if (!Object.hasOwn(axes, basis)) throw new RangeError('Expected basis X, Y or Z');
  return axes[basis];
}

function fromBloch([x, y, z]) {
  return new Float64Array([(1 + z) / 2, 0, x / 2, -y / 2, x / 2, y / 2, (1 - z) / 2, 0]);
}

function angles(theta, phi) {
  if (!Number.isFinite(theta) || !Number.isFinite(phi)) throw new RangeError('Angles must be finite');
}

function addWeighted(output, state, weight) {
  for (let i = 0; i < output.length; i++) output[i] += weight * state[i];
}

function tensor(a, b) {
  const m = dimension(a), n = dimension(b), output = new Float64Array(2 * (m * n) ** 2);
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
    for (let k = 0; k < n; k++) for (let l = 0; l < n; l++) {
      const u = 2 * (i * m + j), v = 2 * (k * n + l);
      const at = 2 * ((i * n + k) * m * n + j * n + l);
      output[at] = a[u] * b[v] - a[u + 1] * b[v + 1];
      output[at + 1] = a[u] * b[v + 1] + a[u + 1] * b[v];
    }
  }
  return output;
}


function applyReal(state, operator) {
  const size = dimension(state);
  if (size === 8) return apply(state, operator);
  const intermediate = new Float64Array(state.length), output = new Float64Array(state.length);
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
    for (let k = 0; k < size; k++) {
      const from = 2 * (k * size + j), to = 2 * (i * size + j);
      intermediate[to] += operator[i * size + k] * state[from];
      intermediate[to + 1] += operator[i * size + k] * state[from + 1];
    }
  }
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
    for (let k = 0; k < size; k++) {
      const from = 2 * (i * size + k), to = 2 * (i * size + j);
      output[to] += intermediate[from] * operator[j * size + k];
      output[to + 1] += intermediate[from + 1] * operator[j * size + k];
    }
  }
  return output;
}

function localOperator(gate, qubit, size) {
  qubitIndex(qubit, size);
  if (size === 8) return local(gate, qubit);
  const output = new Float64Array(size * size), bit = size >> (qubit + 1);
  for (let j = 0; j < size; j++) for (let b = 0; b < 2; b++) {
    const i = (j & ~bit) | (b ? bit : 0);
    output[i * size + j] = gate[b * 2 + Number(Boolean(j & bit))];
  }
  return output;
}


export function partialTrace(state, keep) {
  const size = dimension(state);
  keep.forEach(q => qubitIndex(q, size));
  if (new Set(keep).size !== keep.length) throw new RangeError('Duplicate retained qubit');
  const bits = keep.map(q => size >> (q + 1));
  const mask = bits.reduce((a, b) => a | b, 0), outputSize = 2 ** keep.length;
  const output = new Float64Array(2 * outputSize ** 2);
  const index = value => bits.reduce((a, bit) => 2 * a + Number(Boolean(value & bit)), 0);
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) {
    if ((i & ~mask) !== (j & ~mask)) continue;
    const at = 2 * (index(i) * outputSize + index(j)), from = 2 * (i * size + j);
    output[at] += state[from];
    output[at + 1] += state[from + 1];
  }
  return output;
}


export function noiseChannel(state, {qubit = 0, noise = 'none', strength = 0} = {}) {
  const size = dimension(state);
  qubitIndex(qubit, size);
  const p = probability(strength, 'strength');
  const maps = {
    none: [[1, 0, 0, 1]],
    phase: [[Math.sqrt(1 - p / 2), 0, 0, Math.sqrt(1 - p / 2)],
      [Math.sqrt(p / 2), 0, 0, -Math.sqrt(p / 2)]],
    damping: [[1, 0, 0, Math.sqrt(1 - p)], [0, Math.sqrt(p), 0, 0]],

    depolarizing: [[Math.sqrt(1 - 3 * p / 4), 0, 0, Math.sqrt(1 - 3 * p / 4)],
      X.map(x => x * Math.sqrt(p / 4)), Z.map(x => x * Math.sqrt(p / 4)),
      [0, -Math.sqrt(p / 4), Math.sqrt(p / 4), 0]]
  };
  if (!Object.hasOwn(maps, noise)) throw new RangeError('Unknown noise channel');
  const output = new Float64Array(state.length);
  for (const gate of maps[noise]) addWeighted(output, applyReal(state, localOperator(gate, qubit, size)), 1);
  return output;
}


export function protocolMetrics({transmissions = [], detectorEfficiencies = [], bellEfficiency = 1, duration = 0} = {}) {
  if (!Number.isFinite(duration) || duration < 0) throw new RangeError('duration must be nonnegative');
  const factors = [...transmissions, ...detectorEfficiencies, bellEfficiency];
  const successProbability = factors.reduce((p, x) => p * probability(x, 'efficiency'), 1);
  return {successProbability, duration};
}

export function measureAndPrepare({theta = Math.PI / 3, phi = Math.PI / 4, basis = 'Z', hardware} = {}) {
  angles(theta, phi);
  const target = input(theta, phi), direction = axis(basis);
  const overlap = target.reduce((sum, x, i) => sum + x * direction[i], 0);
  const ensemble = new Float64Array(8);
  const branches = [1, -1].map((sign, outcome) => {
    const p = (1 + sign * overlap) / 2;
    const state = fromBloch(direction.map(x => sign * x));
    addWeighted(ensemble, state, p);
    return {outcome, p, state, fidelity: (1 + sign * overlap) / 2};
  });
  return {branches, ensemble, fidelity: (1 + overlap ** 2) / 2, ...protocolMetrics(hardware)};
}

function correctionMask(correction, outcome, classicalChannel) {
  if (correction === 'auto') return classicalChannel ? outcome : 0;
  if (!Number.isInteger(correction) || correction < 0 || correction > 3) {
    throw new RangeError('correction must be auto or a two-bit integer');
  }
  return correction;
}

function correctState(state, qubit, mask) {
  const size = dimension(state);
  let output = state;
  if (mask & 1) output = applyReal(output, localOperator(X, qubit, size));
  if (mask & 2) output = applyReal(output, localOperator(Z, qubit, size));
  return output;
}


export function teleportation({theta = Math.PI / 3, phi = Math.PI / 4, quality = 1,
  noise = 'none', strength = 0, classicalChannel = true, correction = 'auto', hardware} = {}) {
  angles(theta, phi);
  probability(quality, 'quality');
  probability(strength, 'strength');
  if (!['none', 'phase', 'damping', 'depolarizing'].includes(noise)) throw new RangeError('Unknown noise channel');
  const result = simulate({theta, phi, quality, noise, strength, correct: false});
  const ensemble = new Float64Array(128);
  const branches = result.branches.map((branch, outcome) => {
    const mask = correctionMask(correction, outcome, classicalChannel);
    const corrected = correctState(branch.before, 2, mask);
    addWeighted(ensemble, corrected, branch.p);
    return {...branch, outcome, corrected, correction: mask, universallyCorrect: mask === outcome,
      bob: reduced(corrected), fidelity: result.score(reduced(corrected))};
  });
  return {...result, branches, ensemble, bob: reduced(ensemble), fidelity: result.score(reduced(ensemble)),
    ...protocolMetrics(hardware)};
}

function bellResource(quality) {
  probability(quality, 'quality');
  const state = new Float64Array(32);
  for (let i = 0; i < 4; i++) state[2 * (i * 4 + i)] = (1 - quality) / 4;
  for (const i of [0, 3]) for (const j of [0, 3]) state[2 * (i * 4 + j)] += quality / 2;
  return state;
}

export function bellFidelity(state) {
  if (dimension(state) !== 4) throw new RangeError('Expected a two-qubit state');
  return (state[0] + state[6] + state[24] + state[30]) / 2;
}


export function jointMeasurements(state, basisC = 'Z', basisB = 'Z') {
  if (dimension(state) !== 4) throw new RangeError('Expected a two-qubit state');
  const c = axis(basisC), b = axis(basisB);
  const probabilities = [];
  for (const signC of [1, -1]) for (const signB of [1, -1]) {
    const projector = tensor(fromBloch(c.map(x => signC * x)), fromBloch(b.map(x => signB * x)));
    let p = 0;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const u = 2 * (i * 4 + j), v = 2 * (j * 4 + i);
      p += state[u] * projector[v] - state[u + 1] * projector[v + 1];
    }
    probabilities.push(p);
  }
  return {probabilities, correlation: probabilities[0] - probabilities[1] - probabilities[2] + probabilities[3]};
}


export function entanglementSwapping({qualityCA = 1, qualityAB = 1, channels = [],
  classicalChannel = true, correction = 'auto', hardware} = {}) {
  let prepared = tensor(bellResource(qualityCA), bellResource(qualityAB));
  for (const channel of channels) prepared = noiseChannel(prepared, channel);
  const initialCB = partialTrace(prepared, [0, 3]);
  const cnot = new Float64Array(256);
  for (let j = 0; j < 16; j++) cnot[(j & 4 ? j ^ 2 : j) * 16 + j] = 1;
  const afterC = applyReal(prepared, cnot);
  const afterH = applyReal(afterC, localOperator(H, 1, 16));
  const ensemble = new Float64Array(512), branches = [];
  for (let outcome = 0; outcome < 4; outcome++) {
    const before = new Float64Array(512);
    let p = 0;
    for (let i = 0; i < 16; i++) {
      if (((i >> 1) & 3) !== outcome) continue;
      p += afterH[2 * (i * 16 + i)];
      for (let j = 0; j < 16; j++) {
        if (((j >> 1) & 3) !== outcome) continue;
        const at = 2 * (i * 16 + j);
        before[at] = afterH[at];
        before[at + 1] = afterH[at + 1];
      }
    }
    if (p > 0) for (let i = 0; i < before.length; i++) before[i] /= p;
    const mask = correctionMask(correction, outcome, classicalChannel);
    const corrected = correctState(before, 3, mask), cb = partialTrace(corrected, [0, 3]);
    addWeighted(ensemble, corrected, p);
    branches.push({outcome, p, before, corrected, cb, correction: mask,
      universallyCorrect: mask === outcome, fidelity: p > 0 ? bellFidelity(cb) : null});
  }
  const cb = partialTrace(ensemble, [0, 3]);
  return {stages: [prepared, afterC, afterH], initialCB, branches, ensemble, cb,
    fidelity: bellFidelity(cb), ...protocolMetrics(hardware)};
}
