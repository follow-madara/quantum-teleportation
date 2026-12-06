import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const require = createRequire(resolve(process.env.QUANTUM_BROWSER_TOOLS ?? '.', 'package.json'));
const {chromium} = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
const base = process.env.QUANTUM_BASE_URL ?? 'http://127.0.0.1:4173';
const capture = process.argv.includes('--screenshots');
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const context = await browser.newContext({viewport: {width: 1440, height: 1100}});
const page = await context.newPage(), errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.route('**/repeaters-main.js', route => route.fulfill({contentType: 'application/javascript', body: ''}));
  await page.goto(`${base}/quantum-repeaters.html?level=plain`);
  await page.evaluate(async () => {
    const {mountRepeaters} = await import('./repeaters-app.js');
    let draws = 0;
    window.statusExperiment = mountRepeaters(document.getElementById('repeaters'), {syncUrl: true,
      random: () => draws++ < 35 ? 0 : .999999});
    Object.defineProperty(performance, 'now', {configurable: true, value: () => 0});
  });
  await page.locator('[data-action=primary]').click();
  for (const id of ['m', 'b']) await page.locator(`[data-add-site=${id}]`).click();
  await page.locator('[data-statistics-panel]').evaluate(node => { node.open = true; });
  await page.locator('[name=runMode]').selectOption('continuous');
  await page.locator('[name=speed]').selectOption('500');
  await page.locator('[data-action=primary]').click();
  await page.waitForFunction(() => document.querySelector('[data-goal-state]').textContent.includes('Предварительно'));
  assert.equal(await page.locator('[data-goal-state]').evaluate(node => node.classList.contains('rpt-success')), false);
  assert.match(await page.locator('[data-status]').textContent(), /оценка скорости и точности может измениться/);
  await page.waitForFunction(() => window.statusExperiment.snapshot.metrics.pairsDelivered >= 30
    && window.statusExperiment.snapshot.metrics.effectiveRateHz < 2);
  await page.waitForFunction(() => document.querySelector('[data-status]').textContent.includes('Скорость'));
  assert.doesNotMatch(await page.locator('[data-status]').textContent(), /Пока пороги соблюдены|Сеть прошла/);
  assert.doesNotMatch(await page.locator('[data-goal-state]').textContent(), /Цель уровня выполнена|Предварительно/);
  await page.locator('[data-action=primary]').click();
  await page.locator('[data-statistics-panel]').evaluate(node => { node.open = false; });
  if (capture) {
    await page.evaluate(() => scrollTo(0, 0)); await page.mouse.move(0, 0);
    await page.screenshot({path: resolve('docs/screenshots/status-running-threshold-failed.png'), fullPage: true});
  }
  console.log('PASS provisional success is withdrawn immediately when measured rate falls below target, even inside live-announcement throttle');

  for (const [id, cost] of [['plain', 490], ['terrain', 1620], ['backbone', 1980], ['purification', 3240]]) {
    await page.locator('[data-level-select]').selectOption(id);
    const guide = page.locator('[data-walkthrough]');
    await guide.evaluate(node => { node.parentElement.parentElement.open = true; node.open = true; });
    assert.equal(await guide.locator('li').count(), 5);
    assert.match(await page.locator('[data-walkthrough-cost]').textContent(), new RegExp(String(cost).replace(/\B(?=(\d{3})+(?!\d))/g, '[\\s\\u00a0]')));
  }
  const report = await new AxeBuilder({page}).analyze();
  assert.deepEqual(report.violations.map(item => item.id), []);
  if (capture) await page.locator('[data-walkthrough]').screenshot({path: resolve('docs/screenshots/status-purification-walkthrough.png')});
  await page.setViewportSize({width: 390, height: 844});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  if (capture) await page.locator('[data-walkthrough]').screenshot({path: resolve('docs/screenshots/status-walkthrough-mobile.png')});
  assert.deepEqual(errors, []);
  console.log('PASS four level walkthroughs, matching budgets, accessible expanded guide and mobile layout');
} finally { await browser.close(); }
