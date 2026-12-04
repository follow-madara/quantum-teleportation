import test from 'node:test';
import assert from 'node:assert/strict';
import {stateTransferContent as content} from '../dist/state-transfer-content.js';
import {EXPERIMENT_MODES, StateTransferExperiment} from '../dist/state-transfer-experiment.js';

function russian(text) {
  assert.equal(typeof text, 'string');
  assert.match(text, /[А-Яа-яЁё]/u);
}

test('all five educational stages have Russian explanations and ordered steps', () => {
  assert.deepEqual(content.stages.map(stage => stage.id), [1, 2, 3, 4, 5]);
  for (const stage of content.stages) {
    for (const field of ['title', 'what', 'why', 'principle', 'practical']) russian(stage[field]);
    assert.ok(stage.steps.length >= 4);
    assert.equal(new Set(stage.steps.map(step => step.id)).size, stage.steps.length);
    stage.steps.forEach(step => {
      russian(step.title);
      russian(step.text);
    });
    for (const mode of stage.modes) assert.ok(EXPERIMENT_MODES.includes(mode));
  }
});

test('content mode and stage links agree with controller navigation', () => {
  assert.deepEqual(Object.keys(content.modes), EXPERIMENT_MODES);
  const experiment = new StateTransferExperiment();
  experiment.init();
  for (const stage of content.stages) {
    experiment.setStage(stage.id);
    assert.ok(stage.modes.includes(experiment.snapshot.mode));
    for (const mode of stage.modes) assert.ok(content.modes[mode].stageIds.includes(stage.id));
  }
  for (const [mode, entry] of Object.entries(content.modes)) {
    russian(entry.title);
    russian(entry.explanation);
    assert.deepEqual(entry.sequence, ['prepare', 'measure', 'message', 'correct', 'verify']);
    for (const id of entry.stageIds) assert.ok(content.stages[id - 1].modes.includes(mode));
  }
});

test('content is serializable data with scientific assumptions, corrections and sources', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(content)), content);
  for (const list of [content.assumptions, content.references]) {
    assert.equal(new Set(list.map(block => block.id)).size, list.length);
    list.forEach(block => {
      russian(block.title);
      russian(block.text);
    });
  }
  for (const id of ['loss', 'noise', 'time', 'fresh', 'forced']) assert.ok(content.assumptions.some(block => block.id === id));
  assert.deepEqual(content.corrections.map(item => item.operations), [[], ['X'], ['Z'], ['X', 'Z']]);
  assert.deepEqual(content.corrections.map(item => item.bits), ['00', '01', '10', '11']);
  content.sources.forEach(source => assert.equal(new URL(source.url).protocol, 'https:'));
});
