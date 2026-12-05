import { apply, local } from "./physics.js";
import { sampleBranch } from "./teleport-transfer-physics.js";
// Qubit order |C A1 A2 B>. Densities are interleaved complex arrays.
export const qubitOrder = ["C", "A1", "A2", "B"];
const h = 1 / Math.sqrt(2),
  H = local([h, h, h, -h], 1, 4);
const CNOT = new Float64Array(256);
for (let j = 0; j < 16; j++) CNOT[(j & 4 ? j ^ 2 : j) * 16 + j] = 1;
const X4 = local([0, 1, 1, 0], 3, 4),
  Z4 = local([1, 0, 0, -1], 3, 4);
const X2 = local([0, 1, 1, 0], 1, 2),
  Z2 = local([1, 0, 0, -1], 1, 2);
export function bellPair() {
  const r = new Float64Array(32);
  for (const i of [0, 3]) for (const j of [0, 3]) r[2 * (i * 4 + j)] = 0.5;
  return r;
}
// Accept physical 4x4 pair densities, allowing later composition with link models.
export function initialState(leftPair = bellPair(), rightPair = bellPair()) {
  if (leftPair.length !== 32 || rightPair.length !== 32)
    throw new RangeError("Expected two 4x4 complex pair densities");
  const r = new Float64Array(512);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) {
      const a = 2 * ((i >> 2) * 4 + (j >> 2)),
        b = 2 * ((i & 3) * 4 + (j & 3)),
        k = 2 * (i * 16 + j);
      r[k] = leftPair[a] * rightPair[b] - leftPair[a + 1] * rightPair[b + 1];
      r[k + 1] =
        leftPair[a] * rightPair[b + 1] + leftPair[a + 1] * rightPair[b];
    }
  return r;
}
export function remoteDensity(full) {
  if (full.length !== 512)
    throw new RangeError("Expected a 16x16 complex density");
  const out = new Float64Array(32);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++)
      if ((i & 6) === (j & 6)) {
        const a = ((i >> 3) << 1) | (i & 1),
          b = ((j >> 3) << 1) | (j & 1),
          from = 2 * (i * 16 + j),
          to = 2 * (a * 4 + b);
        out[to] += full[from];
        out[to + 1] += full[from + 1];
      }
  return out;
}
export function correctRemotePair(r, { x = false, z = false } = {}) {
  let out = r;
  if (x) out = apply(out, X2);
  if (z) out = apply(out, Z2);
  return out;
}
export function requiredCorrection(outcome) {
  if (!Number.isInteger(outcome) || outcome < 0 || outcome > 3)
    throw new RangeError("Expected a two-bit outcome");
  return { x: !!(outcome & 1), z: !!(outcome & 2) };
}
export function bellFidelity(r) {
  return Math.max(0, Math.min(1, (r[0] + r[6] + r[24] + r[30]) / 2));
}
export function simulateSwapping({
  leftPair = bellPair(),
  rightPair = bellPair(),
} = {}) {
  const initial = initialState(leftPair, rightPair),
    afterCNOT = apply(initial, CNOT),
    afterH = apply(afterCNOT, H),
    branches = [];
  const withoutRecord = new Float64Array(32),
    correctedEnsemble = new Float64Array(32);
  for (let outcome = 0; outcome < 4; outcome++) {
    const state = new Float64Array(512);
    let p = 0;
    for (let i = 0; i < 16; i++)
      if (((i >> 1) & 3) === outcome) {
        p += afterH[2 * (i * 16 + i)];
        for (let j = 0; j < 16; j++)
          if (((j >> 1) & 3) === outcome) {
            const k = 2 * (i * 16 + j);
            state[k] = afterH[k];
            state[k + 1] = afterH[k + 1];
          }
      }
    if (p > 1e-14) for (let k = 0; k < state.length; k++) state[k] /= p;
    const gates = requiredCorrection(outcome);
    let corrected = state;
    if (gates.x) corrected = apply(corrected, X4);
    if (gates.z) corrected = apply(corrected, Z4);
    const cb = remoteDensity(state),
      correctedCB = remoteDensity(corrected);
    for (let k = 0; k < 32; k++) {
      withoutRecord[k] += p * cb[k];
      correctedEnsemble[k] += p * correctedCB[k];
    }
    branches.push({
      outcome,
      p,
      state,
      cb,
      corrected,
      correctedCB,
      fidelity: bellFidelity(correctedCB),
    });
  }
  return {
    initial,
    afterCNOT,
    afterH,
    initialCB: remoteDensity(initial),
    branches,
    withoutRecord,
    correctedEnsemble,
    fidelity: bellFidelity(correctedEnsemble),
  };
}
// <sigma_a tensor sigma_b>, including imaginary Y phases; I is for marginals.
export function expectation(r, a, b) {
  if (r.length !== 32 || ![a, b].every((x) => ["I", "X", "Y", "Z"].includes(x)))
    throw new RangeError("Expected a two-qubit density and Pauli axes");
  let value = 0;
  for (let j = 0; j < 4; j++) {
    let i = j,
      re = 1,
      im = 0;
    for (const [basis, mask] of [
      [a, 2],
      [b, 1],
    ]) {
      const bit = !!(j & mask);
      if (basis === "X" || basis === "Y") i ^= mask;
      if (basis === "Z" && bit) {
        re = -re;
        im = -im;
      }
      if (basis === "Y") {
        const sign = bit ? -1 : 1,
          old = re;
        re = -im * sign;
        im = old * sign;
      }
    }
    const k = 2 * (j * 4 + i);
    value += r[k] * re - r[k + 1] * im;
  }
  return value;
}
export function jointProbabilities(r, basisC = "Z", basisB = "Z") {
  if (![basisC, basisB].every((b) => ["X", "Y", "Z"].includes(b)))
    throw new RangeError("Expected X, Y or Z");
  const c = expectation(r, basisC, "I"),
    b = expectation(r, "I", basisB),
    cb = expectation(r, basisC, basisB);
  return [0, 1, 2, 3].map((outcome) => {
    const sc = outcome & 2 ? -1 : 1,
      sb = outcome & 1 ? -1 : 1;
    return Math.max(0, Math.min(1, (1 + sc * c + sb * b + sc * sb * cb) / 4));
  });
}
export function sampleJoint(r, basisC, basisB, random = Math.random) {
  const probabilities = jointProbabilities(r, basisC, basisB),
    outcome = sampleBranch(
      probabilities.map((p) => ({ p })),
      random,
    );
  return { c: outcome >> 1, b: outcome & 1 };
}
// Every call prepares four fresh qubits and discards the pair after one joint measurement.
export function sampleSwappingTrial(
  {
    situation = "completed",
    basisC = "Z",
    basisB = "Z",
    leftPair,
    rightPair,
  } = {},
  random = Math.random,
) {
  if (!["before", "unrecorded", "completed"].includes(situation))
    throw new RangeError("Unknown comparison situation");
  const model = simulateSwapping({ leftPair, rightPair });
  let density = model.initialCB;
  if (situation !== "before") {
    const outcome = sampleBranch(model.branches, random);
    density =
      situation === "completed"
        ? model.branches[outcome].correctedCB
        : model.branches[outcome].cb;
  }
  return sampleJoint(density, basisC, basisB, random);
}
