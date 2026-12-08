import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const require = createRequire(resolve(process.env.QUANTUM_BROWSER_TOOLS ?? '.', 'package.json'));
const {chromium} = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
const base = process.env.QUANTUM_BASE_URL ?? 'http://127.0.0.1:4173';
const capture = process.argv.includes('--screenshots');
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', headless: true,
  ignoreDefaultArgs: ['--disable-back-forward-cache'],
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const context = await browser.newContext({viewport: {width: 1440, height: 1100}});
const page = await context.newPage(), errors = [];
page.on('pageerror', error => errors.push(error.message));
async function shot(name) {
  if (!capture) return;
  await page.evaluate(() => scrollTo(0, 0)); await page.mouse.move(0, 0);
  await page.screenshot({path: resolve('docs/screenshots', name), fullPage: true});
}
async function fixture(level) {
  await page.route('**/repeaters-main.js', route => route.fulfill({contentType: 'application/javascript', body: ''}));
  await page.goto(`${base}/quantum-repeaters.html?level=${level}`);
  await page.evaluate(async () => {
    const {mountRepeaters} = await import('./repeaters-app.js');
    let seed = 147;
    window.testRepeaters = mountRepeaters(document.getElementById('repeaters'), {syncUrl: true,
      random: () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }});
  });
}
async function install(site, type) {
  await page.locator('[data-equipment-panel]').evaluate(node => { node.open = true; });
  await page.locator(`[data-select-site=${site}]`).click();
  await page.locator('[name=repeater-type]').selectOption(type);
  await page.locator('[data-action=apply-site]').click();
}
try {
  await page.goto(`${base}/quantum-state-transfer.html?stage=3`); await page.waitForSelector('[data-scene] canvas');
  await page.evaluate(() => { window.testPersistedRestores = 0; addEventListener('pageshow', event => { if (event.persisted) window.testPersistedRestores++; }); });
  for (let i = 0; i < 3; i++) {
    await page.locator('a[href="quantum-repeaters.html"]').click(); await page.waitForSelector('[data-level-select]');
    await page.goBack({waitUntil: 'commit'}); await page.waitForSelector('[data-scene] canvas');
  }
  console.log('History cache restores observed:', await page.evaluate(() => window.testPersistedRestores ?? 0));
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', {persisted: true})));
    assert.equal(await page.locator('#state-transfer').textContent(), '');
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', {persisted: true})));
    await page.waitForSelector('[data-scene] canvas');
    assert.equal(await page.locator('nav[aria-label="Эксперименты"]').count(), 1);
  }
  await page.locator('[data-action=next]').click();
  assert.match(await page.locator('[data-attempt-progress]').textContent(), /шаг 2 из 5/);
  await shot('usability-transfer-history-restored.png');
  console.log('PASS browser Back and three persisted page lifecycle cycles restore state transfer');

  await fixture('plain');
  await page.locator('[data-action=primary]').click();
  for (const id of ['m', 'b']) await page.locator(`[data-add-site=${id}]`).click();
  await page.locator('[name=repeater-type]').selectOption('advanced');
  assert.match(await page.locator('[data-purchase]').textContent(), /Не хватает 120/);
  await page.locator('[data-action=apply-site]').click();
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.budget.spent), 360);
  await page.locator('[data-route-panel]').evaluate(node => { node.open = true; });
  await page.locator('[data-action=example]').click();
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.budget.spent), 490);
  assert.equal(await page.locator('[name=runMode]').inputValue(), 'measurement');
  await page.locator('[data-statistics-panel]').evaluate(node => { node.open = true; });
  await page.locator('[name=speed]').selectOption('500');
  await page.locator('[data-action=primary]').click();
  await page.waitForFunction(() => window.testRepeaters.snapshot.run?.status === 'completed');
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.metrics.pairsDelivered), 30);
  assert.match(await page.locator('[data-status]').textContent(), /Измерение завершено/);
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.running), false);
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.metrics.pairsDelivered), 30);
  for (const selector of ['[data-route-panel]', '[data-statistics-panel]']) await page.locator(selector).evaluate(node => { node.open = false; });
  const report = await new AxeBuilder({page}).analyze();
  assert.deepEqual(report.violations.map(item => item.id), []);
  await shot('usability-measurement-complete.png');
  await page.setViewportSize({width: 390, height: 844});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await shot('usability-measurement-mobile.png');
  await page.setViewportSize({width: 1440, height: 1100});
  console.log('PASS price preview, affordable example, default sample stops at exactly 30 and stable completed results');

  await fixture('terrain');
  await page.locator('[data-action=primary]').click();
  for (const id of ['ridge', 'ford', 'bank', 'b']) await page.locator(`[data-add-site=${id}]`).click();
  await install('ridge', 'basic'); await install('ford', 'basic'); await install('bank', 'optical');
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.budget.spent), 1650);
  await page.locator('[name=repeater-type]').selectOption('basic');
  assert.match(await page.locator('[data-purchase]').textContent(), /Не хватает 50/);
  await page.locator('[data-statistics-panel]').evaluate(node => { node.open = true; });
  await page.locator('[name=speed]').selectOption('500');
  await page.locator('[data-action=primary]').click();
  await page.waitForFunction(() => window.testRepeaters.snapshot.run?.status === 'completed', null, {timeout: 90000});
  const bad = await page.evaluate(() => window.testRepeaters.snapshot);
  assert.ok(bad.metrics.memoryTimeouts > 0);
  assert.ok(['time-limit', 'step-limit'].includes(bad.run.stopReason));
  assert.match(await page.locator('[data-status]').textContent(), /Сбросов памяти/);
  assert.equal(bad.running, false);
  for (const selector of ['[data-route-panel]', '[data-equipment-panel]', '[data-statistics-panel]']) await page.locator(selector).evaluate(node => { node.open = false; });
  await shot('usability-memory-timeout.png');
  await page.locator('[data-statistics-panel]').evaluate(node => { node.open = true; });
  await page.locator('[name=runMode]').selectOption('continuous');
  await page.locator('[data-action=primary]').click();
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.run.kind), 'continuous');
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.running), true);
  await page.locator('[data-action=primary]').click();
  assert.equal(await page.evaluate(() => window.testRepeaters.snapshot.running), false);
  console.log('PASS failing network has finite measurement, explains memory timeouts and retains opt-in continuous observation');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
