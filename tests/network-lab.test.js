import assert from 'node:assert/strict';
import test from 'node:test';
import {seededRandom, remoteGateFidelity, repetitionError} from '../dist/network.js';
import {
  photonPacket, interceptPhoton, receivePhoton, chshRound, interference,
  repetitionSyndrome, decodeSyndrome, sampleFlips, recoverRepetition, compareRepetition,
  cnotTarget, classicalCnotFidelity, evaluateRemoteCnot
} from '../dist/network-lab-physics.js';

const near = (actual, expected, tolerance = 1e-10) => {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} should be near ${expected}`);
};

test('BB84 sifting distinguishes a changed bit from a discarded basis', () => {
  const photon = {bit: 0, aliceBasis: 0, bobBasis: 0};
  assert.deepEqual(receivePhoton(photon), {received: 0, kept: true, error: false});
  const resent = interceptPhoton(photon, 1, () => 0);
  assert.deepEqual(resent, {basis: 1, bit: 1});
  assert.deepEqual(receivePhoton(photon, resent, () => 0), {received: 1, kept: true, error: true});
  assert.deepEqual(receivePhoton({...photon, bobBasis: 1}, resent), {received: 1, kept: false, error: false});

  const random = seededRandom(1);
  const rows = photonPacket(20000, random).map(input => receivePhoton(input, interceptPhoton(input, 0, random), random));
  const sifted = rows.filter(row => row.kept);
  near(sifted.filter(row => row.error).length / sifted.length, .25, .025);
});

test('CHSH simulates shared random questions and unbiased quantum marginals', () => {
  const random = seededRandom(2);
  const rounds = Array.from({length: 20000}, () => chshRound([0,0,0,0], 0, random));
  near(rounds.filter(row => row.classicalWin).length / rounds.length, .75, .02);
  near(rounds.filter(row => row.quantumWin).length / rounds.length, (2 + Math.sqrt(2)) / 4, .02);
  near(rounds.filter(row => row.x === 1 && row.y === 1 && row.quantum[0] === 1).length / rounds.length, .125, .015);
  for (const row of rounds.slice(0, 100)) {
    assert.equal(row.quantumWin, (row.quantum[0] ^ row.quantum[1]) === row.x * row.y);
  }
});

test('memory reduces fringe visibility while preserving normalized output probabilities', () => {
  assert.deepEqual(interference(0, 1, 0), {visibility: 1, detector0: 1, detector1: 0});
  near(interference(0, 1, 180).detector0, 0);
  const short = interference(5, 1, 60);
  const long = interference(5, 10, 60);
  near(short.detector0 + short.detector1, 1);
  assert.ok(short.visibility < long.visibility);
  near(interference(1000, 1, 0).detector0, .5);
});

test('each single X error has a unique syndrome but two errors can fool the decoder', () => {
  for (let index = 0; index < 3; index++) {
    const flips = [0,0,0];
    flips[index] = 1;
    const decoded = decodeSyndrome(repetitionSyndrome(flips));
    assert.equal(decoded, index + 1);
    assert.deepEqual(recoverRepetition(flips, decoded), [0,0,0]);
  }
  const double = [1,1,0];
  assert.deepEqual(recoverRepetition(double, decodeSyndrome(repetitionSyndrome(double))), [1,1,1]);
  assert.deepEqual(sampleFlips(0, () => 0), [0,0,0]);
  const sample = compareRepetition(.1, 20000, seededRandom(3));
  near(sample.physicalErrors / sample.attempts, .1, .02);
  near(sample.logicalErrors / sample.attempts, repetitionError(.1), .012);
});

test('a classical command matches CNOT on bits but loses coherence on the Bell task', () => {
  const basis = [0,0,1,0], plus = [Math.SQRT1_2,0,Math.SQRT1_2,0];
  assert.deepEqual(cnotTarget(basis), [0,0,0,1]);
  near(classicalCnotFidelity(basis), 1);
  near(classicalCnotFidelity(plus), .5);
  for (const noise of [0,.2,.5,1]) {
    const {sample,meanFidelity} = evaluateRemoteCnot(plus, noise, () => .42);
    near(meanFidelity, remoteGateFidelity(noise));
    assert.ok(sample.weight > 0);
  }
  const direct = evaluateRemoteCnot(plus, 0, () => .42, {storageMs: 2, coherenceMs: 1});
  const relay = evaluateRemoteCnot(plus, 0, () => .42, {storageMs: 4, coherenceMs: 1});
  near(direct.meanFidelity, (1 + Math.exp(-2)) / 2);
  assert.ok(direct.meanFidelity > relay.meanFidelity);
});
