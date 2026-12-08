import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

const require = createRequire(resolve(process.env.QUANTUM_BROWSER_TOOLS ?? '.', 'package.json'));
const {chromium} = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
const base = process.env.QUANTUM_BASE_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const context = await browser.newContext({viewport: {width: 1440, height: 1100}});
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const capture = process.argv.includes('--screenshots');
const expected = ['Передача состояния', 'Квантовые повторители', 'Телепортация изображения', 'Квантовая томография'];

async function checkHeader(current) {
  assert.deepEqual(await page.locator('.qst-experiment-nav > *').allTextContents(), expected);
  assert.equal(await page.locator('.qst-experiment-nav [aria-current=page]').count(), 1);
  assert.equal(await page.locator('.qst-experiment-nav [aria-current=page]').textContent(), current);
  assert.equal(await page.locator('.qst-header .qst-brand[href="./"]').count(), 1);
  for (const href of await page.locator('.qst-experiment-nav a').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))) {
    assert.equal((await context.request.get(`${base}/${href}`)).status(), 200);
  }
}
async function assertLayout() {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  const items = await page.locator('.qst-experiment-nav > *').evaluateAll(nodes => nodes.map(node => {
    const r = node.getBoundingClientRect(); return {x: r.x, right: r.right, height: r.height};
  }));
  const width = await page.evaluate(() => innerWidth);
  assert.ok(items.every(item => item.x >= 0 && item.right <= width && item.height >= 44));
}
async function axe() {
  const result = await new AxeBuilder({page}).analyze();
  assert.deepEqual(result.violations.map(item => ({id: item.id, targets: item.nodes.map(node => node.target)})), []);
}
async function shot(name) {
  if (!capture) return;
  await page.evaluate(() => scrollTo(0, 0)); await page.mouse.move(0, 0);
  await page.screenshot({path: resolve('docs/screenshots', name), fullPage: true});
}
try {
  for (const stage of [1, 2, 3, 4, 5]) {
    await page.goto(`${base}/quantum-state-transfer.html?stage=${stage}`);
    await page.waitForSelector('[data-scene] canvas');
    assert.equal(await page.locator('[data-scenario]').inputValue(), String(stage));
    assert.equal(await page.locator('[data-scenario] option').count(), 5);
    assert.equal(await page.locator('.qst-stages').count(), 0);
    assert.match(await page.locator('[data-attempt-progress]').textContent(), /шаг 1 из 5/);
    await checkHeader(expected[0]);
  }
  await page.locator('[data-scenario]').selectOption('3');
  for (let step = 1; step <= 5; step++) {
    assert.match(await page.locator('[data-attempt-progress]').textContent(), new RegExp(`шаг ${step} из 5`));
    await page.locator('[data-action=next]').click();
  }
  assert.equal(await page.locator('[data-attempt-progress]').textContent(), 'Попытка завершена');
  const describedBy = await page.locator('[data-action=next]').getAttribute('aria-describedby');
  assert.equal(await page.locator(`[id="${describedBy}"]`).count(), 1);
  await page.locator('[data-action=reset]').click();
  assert.match(await page.locator('[data-attempt-progress]').textContent(), /шаг 1 из 5/);
  await page.evaluate(() => { window.previousNavigationContext = document.querySelector('[data-scene] canvas').getContext('webgl2'); });
  await page.locator('[data-scenario]').selectOption('4');
  assert.equal(await page.evaluate(() => window.previousNavigationContext.isContextLost()), true);
  assert.ok(page.url().endsWith('stage=4'));
  console.log('PASS five direct scenarios, dropdown navigation, all attempt steps, reset and prior WebGL disposal');

  for (const route of [
    {path: 'quantum-state-transfer.html?stage=3', name: 'transfer', current: expected[0]},
    {path: 'quantum-repeaters.html?level=terrain', name: 'repeaters', current: expected[1]}
  ]) {
    await page.goto(`${base}/${route.path}`); await page.waitForSelector('[data-scene] canvas');
    await checkHeader(route.current);
    for (const width of [320, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({width, height: 1100}); await assertLayout();
    }
    await page.setViewportSize({width: 1440, height: 1100}); await axe();
    await shot(`navigation-${route.name}-desktop.png`);
    await page.setViewportSize({width: 390, height: 844}); await assertLayout(); await axe();
    await shot(`navigation-${route.name}-mobile.png`);
    await page.setViewportSize({width: 1440, height: 1100});
  }
  for (const level of ['plain', 'terrain', 'backbone', 'purification']) {
    await page.locator('[data-level-select]').selectOption(level);
    assert.equal(await page.locator('[data-level-select]').inputValue(), level);
    assert.equal(new URL(page.url()).searchParams.get('level'), level);
    assert.match(await page.locator('[data-network-progress]').textContent(), /выбор трассы/);
  }
  await page.locator('[data-level-select]').selectOption('plain');
  await page.locator('[data-action=primary]').click();
  for (const id of ['m', 'b']) await page.locator(`[data-add-site=${id}]`).click();
  assert.match(await page.locator('[data-network-progress]').textContent(), /Сеть подготовлена/);
  await page.locator('[data-action=step]').click();
  assert.match(await page.locator('[data-network-progress]').textContent(), /раунд|доставка|доставлена/);
  await page.locator('[data-statistics-panel] summary').click();
  await page.locator('[name=runMode]').selectOption('continuous');
  await page.locator('[data-action=primary]').click();
  await page.locator('[data-level-select]').selectOption('terrain');
  assert.equal(await page.locator('[data-action=primary]').textContent(), 'Выбрать трассу →');
  console.log('PASS shared order and active states, 320–1920px, axe, four levels, progress and switching during continuous work');

  await page.locator('.qst-experiment-nav a[href="quantum-state-transfer.html"]').click(); await page.waitForSelector('[data-scenario]');
  await page.locator('.qst-experiment-nav a[href="quantum-repeaters.html"]').click(); await page.waitForSelector('[data-level-select]');
  await page.getByRole('link', {name: 'Стенд квантовой сети', exact: true}).click();
  await page.locator('#plot').waitFor();
  assert.deepEqual(await page.locator('nav[aria-label="Эксперименты"] a').allTextContents(), expected);
  await page.getByRole('link', {name: 'К квантовым повторителям', exact: true}).click();
  await page.locator('[data-level-select]').waitFor();
  for (const route of ['bloch-simulator.html', 'teleportation.html']) {
    assert.equal((await context.request.get(`${base}/${route}`)).status(), 404);
  }
  assert.deepEqual(errors, []);
  console.log('PASS cross-page links, network stand, retired simulator routes, no JavaScript errors');
} finally { await browser.close(); }
