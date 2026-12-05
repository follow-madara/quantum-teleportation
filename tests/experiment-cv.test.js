import assert from 'node:assert/strict';
import test from 'node:test';
import {sampleCvRun, sampleStroke, signalScale} from '../dist/cv-experiment.js';
import {dbToR} from '../dist/cv.js';

test('CV noise and state fidelity agree with the zero squeezing and added noise limits', () => {
  const strokes = [[{x: .5, y: .5}]];
  const options = {db: 0, extraVariance: 0, seed: 125};
  const reference = sampleCvRun(strokes, options);
  assert.equal(reference.fidelity, .5);
  assert.equal(reference.quadratureVariance, 1);
  assert.deepEqual(reference, sampleCvRun(strokes, options));
  assert.equal(sampleCvRun(strokes, {...options, extraVariance: 1}).fidelity, 1 / 3);
  assert.ok(sampleCvRun(strokes, {...options, db: 15}).fidelity > .96);
});

test('CV output variance matches theory and Bob’s uncorrected marginal is input independent', () => {
  const points = Array.from({length: 40_000}, () => ({x: .25, y: .75}));
  const options = {db: 10, extraVariance: .2, seed: 17};
  const result = sampleCvRun([points], options);
  const displaced = sampleCvRun([points.map(p => ({x: 1 - p.x, y: 1 - p.y}))], options);
  assert.deepEqual(displaced.before, result.before);
  assert.notDeepEqual(displaced.after, result.after);
  assert.equal(result.modes, points.length);
  const r = dbToR(options.db);
  const predicted = Math.exp(-2 * r) + options.extraVariance;
  for (const [samples, means, expected] of [
    [result.after[0], {x: .25, y: .75}, predicted],
    [result.before, {x: .5, y: .5}, Math.cosh(2 * r) / 2],
  ]) {
    for (const axis of ['x', 'y']) {
      const shifts = samples.map(p => signalScale * (p[axis] - means[axis]));
      const mean = shifts.reduce((sum, shift) => sum + shift, 0) / shifts.length;
      const variance = shifts.reduce((sum, shift) => sum + (shift - mean) ** 2, 0) / shifts.length;
      assert.ok(Math.abs(mean) < .02);
      assert.ok(Math.abs(variance / expected - 1) < .03);
    }
  }
  assert.ok(Math.abs(result.rms * signalScale / Math.sqrt(2 * predicted) - 1) < .02);
});

test('CV arc-length sampling preserves a point and is independent of pointer event frequency on straight segments', () => {
  const start = {x: 0, y: 0}, end = {x: 1, y: 0};
  assert.deepEqual(sampleStroke([start, start]), [start]);
  assert.deepEqual(sampleStroke([start, {x: .5, y: 0}, end], .25), sampleStroke([start, end], .25));
});
