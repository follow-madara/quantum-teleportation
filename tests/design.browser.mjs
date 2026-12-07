import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {experimentPages} from '../dist/experiment-shell.js';

const require = createRequire(resolve(process.env.QUANTUM_BROWSER_TOOLS ?? '.', 'package.json'));
const {chromium} = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
const base = process.env.QUANTUM_BASE_URL ?? 'http://127.0.0.1:4173';
const capture = process.argv.includes('--screenshots');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({viewport: {width: 1440, height: 1120}, reducedMotion: 'reduce'});
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));

async function assertLayout(width) {
  await page.setViewportSize({width, height: width < 800 ? 844 : 1120});
  await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth, null, {timeout: 2500});
}
async function screenshot(name) {
  if (!capture) return;
  await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
  await page.mouse.move(0, 0);
  await page.screenshot({path: resolve('docs/screenshots', 'design-test-' + name + '.png'), fullPage: true, animations: 'disabled'});
}
async function audit() {
  const {violations} = await new AxeBuilder({page}).analyze();
  assert.deepEqual(violations.map(item => ({id: item.id, targets: item.nodes.map(node => node.target)})), [], page.url());
}
async function verifyMenu(current) {
  const navigation = page.getByRole('navigation', {name: 'Эксперименты'});
  assert.deepEqual(await navigation.locator(':scope > *').allTextContents(), experimentPages.map(([, title]) => title));
  assert.deepEqual(await navigation.locator('[aria-current=page]').allTextContents(), current ? [current] : []);
}
async function widthsAndScreens(name) {
  for (const width of [320, 390, 768, 1024, 1440, 1920]) await assertLayout(width);
  for (const [width, size] of [[1440, 'desktop'], [390, 'mobile']]) {
    await assertLayout(width);
    await screenshot(name + '-' + size);
    await audit();
  }
  await assertLayout(1440);
}

try {
  await page.goto(base + '/');
  await page.locator('#scene canvas').waitFor();
  await verifyMenu();
  assert.deepEqual(await page.locator('#directory a').evaluateAll(links => links.map(link => link.getAttribute('href'))),
    experimentPages.map(([href]) => href));
  await widthsAndScreens('home');
  await page.locator('.qst-skip').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'next-action');
  await page.keyboard.press('Enter');
  for (let i = 0; i < 4; i++) await page.locator('#next-action').click();
  assert.match(await page.locator('#outcome').textContent(), /^[01]{2}$/);
  assert.equal(await page.locator('#message').textContent(), 'Доставлено');
  assert.match(await page.locator('#fidelity').textContent(), /100/);
  assert.match(await page.locator('#step-detail').textContent(), /Проверка пройдена/);
  await screenshot('home-result');
  await page.locator('#next-action').click();
  await page.getByRole('button', {name: 'Начать заново'}).click();
  assert.equal(await page.locator('#fidelity').textContent(), '—');
  await page.getByRole('button', {name: 'Боб', exact: true}).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button', {name: 'Обзор', exact: true}).getAttribute('aria-pressed'), 'true');

  await page.goto(base + '/quantum-state-transfer.html?stage=4');
  await page.locator('[data-scene] canvas').waitFor();
  await verifyMenu(experimentPages[0][1]);
  await widthsAndScreens('transfer');
  await page.locator('.qst-brand').click();
  assert.equal(new URL(page.url()).pathname, '/');
  await page.locator('#scene canvas').waitFor();

  await page.goto(base + '/quantum-repeaters.html?level=terrain');
  await page.locator('[data-scene] canvas').waitFor();
  await verifyMenu(experimentPages[1][1]);
  await page.locator('[data-action=primary]').click();
  await page.locator('[data-route-panel]').evaluate(node => { node.open = true; });
  await page.locator('[data-action=example]').click();
  assert.match(await page.locator('[data-budget]').textContent(), /80/);
  await page.locator('[data-route-panel]').evaluate(node => { node.open = false; });
  await widthsAndScreens('repeaters');

  await page.goto(base + '/cv-teleportation.html');
  await verifyMenu(experimentPages[2][1]);
  await page.locator('#sample').click();
  await page.locator('#experiment-action').click();
  await page.locator('#experiment-action').click();
  assert.equal(await page.locator('#cv-bench').getAttribute('data-phase'), 'complete');
  await widthsAndScreens('image');

  await page.goto(base + '/tomography.html');
  await verifyMenu(experimentPages[3][1]);
  await page.locator('#batch').selectOption('32');
  for (let i = 0; i < 4; i++) await page.locator('#experiment-action').click();
  assert.equal(await page.locator('#copies').textContent(), '128');
  await widthsAndScreens('tomography');

  await page.getByRole('link', {name: 'Прежний симулятор со сферами Блоха'}).click();
  assert.equal(new URL(page.url()).pathname, '/bloch-simulator.html');
  await page.locator('[data-local-id=scene] canvas').waitFor();
  await widthsAndScreens('bloch');
  assert.deepEqual(errors, []);
  console.log('PASS home protocol, shared navigation, four experiment workflows, legacy route, 320–1920 px and axe on all six pages');
} finally {
  await browser.close();
}
