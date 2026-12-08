import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {experimentPages, experimentHeader, legacySimulatorLink} from '../dist/experiment-shell.js';

test('shared navigation registers existing laboratory routes in one stable order', () => {
  assert.deepEqual(experimentPages, [
    ['quantum-state-transfer.html', 'Передача состояния'],
    ['quantum-repeaters.html', 'Квантовые повторители'],
    ['cv-teleportation.html', 'Телепортация изображения'],
    ['tomography.html', 'Квантовая томография']
  ]);
  assert.equal(new Set(experimentPages.map(([href]) => href)).size, experimentPages.length);
  for (const [href] of experimentPages) assert.ok(existsSync(new URL(`../dist/${href}`, import.meta.url)));
});

test('every laboratory receives the same header with exactly one active item', () => {
  for (const [current, title] of experimentPages) {
    const header = experimentHeader(current);
    assert.equal((header.match(/aria-current="page"/g) ?? []).length, 1);
    assert.ok(header.includes(`<span aria-current="page">${title}</span>`));
    const positions = experimentPages.map(([, label]) => header.indexOf(label));
    assert.deepEqual([...positions].sort((a, b) => a - b), positions);
    assert.ok(header.includes('aria-label="Эксперименты"'));
    assert.match(header, /<a href="\.\/" class="qst-brand">/);
  }
  assert.match(legacySimulatorLink, /href="bloch-simulator\.html"/);
  assert.match(legacySimulatorLink, /Прежний симулятор со сферами Блоха/);
});
