import test from 'node:test';
import assert from 'node:assert/strict';
import {RepeatersExperiment, REPEATER_LEVELS} from '../dist/repeaters-experiment.js';
import {siteTitle, routeEdges, nextSites, segmentEdges, memoryCells} from '../dist/repeaters-view.js';

function setup(level = 'plain') {
  const experiment = new RepeatersExperiment({level, random: () => 0});
  experiment.init();
  return experiment;
}

test('route choices follow adjacent edges and prevent cycles through previous sites', () => {
  const level = REPEATER_LEVELS.find(level => level.id === 'terrain');
  assert.deepEqual(nextSites(level, ['a']).map(site => site.id), ['ridge', 'south1']);
  assert.deepEqual(nextSites(level, ['a', 'ridge']).map(site => site.id), ['ford']);
  assert.deepEqual(nextSites(level, ['a', 'south1', 'south2', 'south3', 'b']), []);
  assert.equal(siteTitle(level, 'a'), 'Город A');
  assert.equal(siteTitle(level, 'b'), 'Город B');
  assert.equal(siteTitle(level, 'south1'), 'Пункт 4');
});

test('presentation maps route edges in either direction to actual physical segments', () => {
  const experiment = setup('terrain');
  experiment.setRoute(['a', 'south1', 'south2', 'south3', 'b']);
  let snapshot = experiment.snapshot;
  assert.deepEqual(segmentEdges(snapshot, 0), ['as', 's12', 's23', 'sb']);
  experiment.placeRepeater('south2', 'basic');
  snapshot = experiment.snapshot;
  assert.deepEqual(segmentEdges(snapshot, 0), ['as', 's12']);
  assert.deepEqual(segmentEdges(snapshot, 1), ['s23', 'sb']);
  assert.deepEqual(segmentEdges(snapshot, 2), []);
  assert.deepEqual(routeEdges(snapshot.level, ['south2', 'south1', 'a']).map(edge => edge.id), ['s12', 'as']);
  experiment.destroy();
});

test('stored-memory presentation uses actual visibility, age and per-port slots', () => {
  const experiment = setup();
  experiment.setRoute(['a', 'm', 'b']);
  experiment.placeRepeater('m', 'basic');
  let drawIndex = 0;
  const waiting = new RepeatersExperiment({random: () => drawIndex++ === 0 ? 0 : .999});
  waiting.init(); waiting.applyDesign(experiment.snapshot.design); waiting.step();
  const snapshot = waiting.snapshot;
  const cells = memoryCells(snapshot, 'm');
  assert.equal(cells.length, 2);
  assert.equal(cells.filter(cell => cell.filled).length, 1);
  assert.equal(cells[0].visibility, snapshot.simulation.blocks[0].ready.visibility);
  assert.equal(cells[0].ageSeconds, snapshot.simulation.timeSeconds);
  assert.equal(cells[0].lifetimeSeconds, .12);
  assert.deepEqual(memoryCells(snapshot, 'unknown'), []);
  waiting.destroy(); experiment.destroy();
});

test('city memory remains occupied during classical delivery after intermediate memories are consumed', () => {
  const experiment = setup();
  experiment.applyDesign(REPEATER_LEVELS[0].suggestedDesign);
  experiment.step();
  const snapshot = experiment.snapshot;
  assert.ok(snapshot.simulation.pending);
  assert.equal(memoryCells(snapshot, 'm').filter(cell => cell.filled).length, 0);
  const city = memoryCells(snapshot, 'a');
  assert.equal(city.length, 2);
  assert.equal(city.filter(cell => cell.filled).length, 1);
  assert.equal(city[0].comparing, true);
  assert.equal(city[0].visibility, snapshot.simulation.pending.visibility);
  experiment.destroy();
});

test('optical junctions have no memory cells and empty networks have no invented states', () => {
  const experiment = setup();
  assert.deepEqual(memoryCells(experiment.snapshot, 'a'), []);
  experiment.setRoute(['a', 'm', 'b']);
  experiment.placeRepeater('m', 'optical');
  assert.deepEqual(memoryCells(experiment.snapshot, 'm'), []);
  assert.equal(memoryCells(experiment.snapshot, 'a').length, 2);
  assert.equal(memoryCells(experiment.snapshot, 'a').some(cell => cell.filled), false);
  experiment.destroy();
});
