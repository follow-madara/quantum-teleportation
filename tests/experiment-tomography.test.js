import assert from 'node:assert/strict';
import test from 'node:test';
import {createZExperiment} from '../dist/tomography-physics.js';

test('single Z measurements are binary and an empty or reset series has no estimate', () => {
  const model = createZExperiment([0, .4, .4, 1], () => .45);
  assert.equal(model.estimate(1), null);
  assert.equal(model.maxStandardError, null);
  model.measure(1);
  assert.deepEqual([0, 1, 2, 3].map(pixel => model.estimate(pixel)), [0, 0, 0, 1]);
  assert.equal(model.maxStandardError, .5);
  model.reset();
  assert.equal(model.count(3), 0);
  assert.equal(model.estimate(3), null);
  assert.equal(model.copiesPerPixel, 0);
  assert.throws(() => model.measure(0), RangeError);
});

test('independent draws accumulate across runs and the frequency converges to the Born probability', () => {
  let state = 81;
  let draws = 0;
  const model = createZExperiment([.23, .79], () => {
    draws += 1;
    state = Math.imul(1664525, state) + 1013904223 >>> 0;
    return state / 2 ** 32;
  });
  model.measure(32);
  const firstCounts = [model.count(0), model.count(1)];
  model.measure(9_968);
  assert.equal(draws, 20_000);
  assert.equal(model.copiesPerPixel, 10_000);
  for (const [pixel, expected] of [[0, .23], [1, .79]]) {
    assert.ok(model.count(pixel) >= firstCounts[pixel]);
    assert.ok(model.count(pixel) <= firstCounts[pixel] + 9_968);
    assert.ok(Math.abs(model.estimate(pixel) - expected) < .015);
  }
  assert.equal(model.maxStandardError, .005);
});
