import {chshWin, remoteCNOT} from './network.js';

const bit = random => Number(random() < .5);
const readBit = (value, preparedBasis, measuredBasis, random) =>
  preparedBasis === measuredBasis ? value : bit(random);

export function photonPacket(size, random = Math.random) {
  return Array.from({length: size}, () => ({
    bit: bit(random),
    aliceBasis: bit(random),
    bobBasis: bit(random)
  }));
}

export function interceptPhoton(photon, basis, random = Math.random) {
  return {basis, bit: readBit(photon.bit, photon.aliceBasis, basis, random)};
}

export function receivePhoton(photon, resent, random = Math.random) {
  const received = readBit(resent?.bit ?? photon.bit, resent?.basis ?? photon.aliceBasis, photon.bobBasis, random);
  const kept = photon.aliceBasis === photon.bobBasis;
  return {received, kept, error: kept && received !== photon.bit};
}

export function chshRound(strategy, noise = 0, random = Math.random) {
  const x = bit(random), y = bit(random);
  const classical = [strategy[x], strategy[2 + y]];
  // Both quantum marginals are uniform. The parity carries the correlation.
  const a = bit(random), win = random() < chshWin(noise);
  const quantum = [a, a ^ (x * y) ^ Number(!win)];
  return {x, y, classical, quantum, classicalWin: (classical[0] ^ classical[1]) === x * y, quantumWin: win};
}

export function interference(storageMs, coherenceMs, phaseDegrees) {
  const visibility = Math.exp(-storageMs / coherenceMs);
  const contrast = visibility * Math.cos(phaseDegrees * Math.PI / 180);
  return {visibility, detector0: (1 + contrast) / 2, detector1: (1 - contrast) / 2};
}

export function sampleFlips(probability, random = Math.random) {
  return Array.from({length: 3}, () => Number(random() < probability));
}

export function repetitionSyndrome([a, b, c]) {
  return [a ^ b, b ^ c];
}

export function decodeSyndrome([left, right]) {
  return [0, 3, 1, 2][2 * left + right];
}

export function recoverRepetition(flips, qubit) {
  return flips.map((value, index) => value ^ Number(index + 1 === qubit));
}

export function compareRepetition(probability, attempts, random = Math.random) {
  let physicalErrors = 0, logicalErrors = 0;
  for (let i = 0; i < attempts; i++) {
    const [a, b, c] = sampleFlips(probability, random);
    physicalErrors += a;
    logicalErrors += Number(a + b + c >= 2);
  }
  return {physicalErrors, logicalErrors, attempts};
}

export function cnotTarget([a, b, c, d]) {
  return [a, b, d, c];
}

export function classicalCnotFidelity(input) {
  const p0 = input[0] ** 2 + input[1] ** 2;
  const p1 = input[2] ** 2 + input[3] ** 2;
  return Math.min(1, p0 * p0 + p1 * p1);
}

export function evaluateRemoteCnot(input, noise, random = Math.random, {storageMs = 0, coherenceMs = Infinity} = {}) {
  const target = cnotTarget(input);
  const bellWeights = [1 - 3 * noise / 4, noise / 4, noise / 4, noise / 4];
  const phaseFlip = (1 - Math.exp(-storageMs / coherenceMs)) / 2;
  const resources = bellWeights.map((weight, error) =>
    (1 - phaseFlip) * weight + phaseFlip * bellWeights[error ^ 2]);
  const branches = resources.flatMap((weight, error) => remoteCNOT(input, error).map(branch => {
    const overlap = branch.output.reduce((total, amplitude, i) => total + target[i] * amplitude, 0);
    return {...branch, weight: branch.probability * weight, fidelity: Math.min(1, overlap ** 2)};
  }));
  let roll = random();
  const sample = branches.find(branch => (roll -= branch.weight) < 0) ?? branches.at(-1);
  const meanFidelity = branches.reduce((total, branch) => total + branch.weight * branch.fidelity, 0);
  return {sample, meanFidelity: Math.min(1, meanFidelity)};
}
