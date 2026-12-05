// Independent single-copy measure-and-prepare model. Bloch vectors use X,Y,Z.
const axes = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };
function axis(basis) {
  if (!Object.hasOwn(axes, basis))
    throw new RangeError("Unknown measurement basis");
  return axes[basis];
}
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const clamp = (x) => Math.max(0, Math.min(1, x));
export function randomPureState(random = Math.random) {
  const z = 2 * random() - 1,
    phi = 2 * Math.PI * random(),
    r = Math.sqrt(Math.max(0, 1 - z * z));
  return [r * Math.cos(phi), r * Math.sin(phi), z];
}
export function measurementProbabilities(state, basis) {
  const p0 = clamp((1 + dot(state, axis(basis))) / 2);
  return [p0, 1 - p0];
}
export function measure(state, basis, random = Math.random) {
  return random() < measurementProbabilities(state, basis)[0] ? 0 : 1;
}
// Bob's only inputs are the agreed basis and the transmitted classical bit.
export function prepare(basis, bit) {
  if (bit !== 0 && bit !== 1) throw new RangeError("Expected a classical bit");
  return axis(basis).map((x) => x * (bit === 0 ? 1 : -1));
}
export function fidelity(original, prepared) {
  return clamp((1 + dot(original, prepared)) / 2);
}
export function verify(original, prepared, random = Math.random) {
  const f = fidelity(original, prepared);
  return { fidelity: f, passed: random() < f };
}
// The source's reference is retained only inside the simulator/verifier closure.
// Neither the measurement interface nor Bob receives it or its probabilities.
export function createTrial(random = Math.random) {
  const original = randomPureState(random);
  let measured = false,
    verified = false;
  return {
    measure(basis) {
      if (measured) throw new Error("This qubit has already been measured");
      const bit = measure(original, basis, random);
      measured = true;
      return bit;
    },
    verify(prepared) {
      if (!measured || verified)
        throw new Error("Verification is allowed once after measurement");
      verified = true;
      return verify(original, prepared, random);
    },
  };
}
