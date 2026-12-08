import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {mkdir} from 'node:fs/promises';

const require = createRequire(resolve(process.env.QUANTUM_BROWSER_TOOLS ?? '.', 'package.json'));
const {chromium} = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
const base = process.env.QUANTUM_BASE_URL ?? 'http://127.0.0.1:4173';
const capture = process.argv.includes('--screenshots');
const directory = resolve('docs/screenshots');
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const context = await browser.newContext({viewport: {width: 1440, height: 1100}});
const errors = [], responses = [];
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.on('response', response => { if (response.status() >= 400) responses.push(`${response.status()} ${response.url()}`); });
let rafCounter = 0;

async function screenshot(name, fullPage = false) {
  if (!capture) return;
  await mkdir(directory, {recursive: true});
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(0, 0);
  await page.screenshot({path: `${directory}/${name}.png`, fullPage});
}
async function fixture({level = 'plain', random = 'seeded', reducedMotion = 'no-preference'} = {}) {
  await page.emulateMedia({reducedMotion});
  await page.route('**/repeaters-main.js', route => route.fulfill({contentType: 'application/javascript', body: ''}));
  await page.goto(`${base}/quantum-repeaters.html?level=${level}`);
  await page.evaluate(async ({random}) => {
    const {mountRepeaters} = await import('./repeaters-app.js');
    let seed = 147;
    const draw = random === 'zero' ? () => 0 : () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    window.repeaterTest = mountRepeaters(document.getElementById('repeaters'), {syncUrl: true, random: draw});
  }, {random});
  await page.waitForSelector('[data-scene] canvas');
}
async function route(ids) {
  await page.locator('[data-action=primary]').click();
  for (const id of ids) await page.locator(`[data-add-site=${id}]`).click();
}
async function install(id, type, purification = false) {
  await page.locator('[data-equipment-panel]').evaluate(node => { node.open = true; });
  await page.locator(`[data-select-site=${id}]`).click();
  await page.locator('[name=repeater-type]').selectOption(type);
  if (type === 'advanced') await page.locator('[name=purification]').setChecked(purification);
  await page.locator('[data-action=apply-site]').click();
}
async function assertLayout() {
  await page.waitForFunction(() => {
    const host = document.querySelector('[data-scene]'), canvas = host.querySelector('canvas');
    const ratio = Math.min(devicePixelRatio, 2);
    return Math.abs(canvas.width - Math.floor(host.clientWidth * ratio)) <= 1
      && Math.abs(canvas.height - Math.floor(host.clientHeight * ratio)) <= 1;
  });
  const layout = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('.qst-3d-label:not([hidden])')].map(node => node.getBoundingClientRect());
    const scene = document.querySelector('[data-scene]').getBoundingClientRect();
    return {overflow: document.documentElement.scrollWidth > innerWidth,
      escaped: labels.some(r => r.left < scene.left || r.right > scene.right || r.top < scene.top || r.bottom > scene.bottom),
      overlaps: labels.some((a, i) => labels.slice(i + 1).some(b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top))};
  });
  assert.deepEqual(layout, {overflow: false, escaped: false, overlaps: false});
}
async function assertAxe() {
  const report = await new AxeBuilder({page}).analyze();
  assert.deepEqual(report.violations.map(item => ({id: item.id, targets: item.nodes.map(node => node.target)})), []);
}

try {
  for (const file of ['quantum-repeaters.html', 'repeaters-app.js', 'repeaters-scene.js', 'repeaters-view.js', 'repeaters-main.js', 'repeaters.css', 'vendor/three.module.js']) {
    const response = await context.request.get(`${base}/${file}`); assert.equal(response.status(), 200, file);
  }
  await fixture({level: 'terrain'});
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({width, height: 1100}); await page.waitForTimeout(100); await assertLayout();
  }
  await page.setViewportSize({width: 1440, height: 1100});
  await screenshot('repeaters-landscape-desktop', true);
  await assertAxe();
  await page.evaluate(() => document.querySelectorAll('details').forEach(node => { node.open = true; }));
  await assertAxe();
  console.log('PASS responsive widths, collision-free labels, axe in collapsed and expanded states');

  await fixture();
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').textContent(), 'Перейти к действию эксперимента');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('data-action'), 'primary');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('data-add-site'), 'm');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('data-add-site'), 'b');
  await page.keyboard.press('Enter');
  await page.locator('[name=repeater-type]').selectOption('advanced');
  await page.locator('[data-action=apply-site]').click();
  assert.match(await page.locator('[data-error]').textContent(), /Бюджета недостаточно/);
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).budget.spent, 360);
  await page.locator('[name=repeater-type]').selectOption('basic'); await page.locator('[data-action=apply-site]').click();
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).budget.spent, 490);
  await page.locator('[data-route-panel]').evaluate(node => { node.open = true; });
  await page.locator('[data-select-edge=am]').click();
  await page.locator('[name=cable-type]').selectOption('lowLoss'); await page.locator('[data-action=apply-cable]').click();
  assert.match(await page.locator('[data-error]').textContent(), /Бюджета недостаточно/);
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).budget.spent, 490);
  await install('m', 'none');
  await page.locator('[data-select-edge=am]').click();
  await page.locator('[name=cable-type]').selectOption('lowLoss'); await page.locator('[data-action=apply-cable]').click();
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).budget.spent, 504);
  await install('m', 'optical');
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).design.repeaters.m.type, 'optical');
  console.log('PASS keyboard route building, all edit controls and atomic budget rejection');

  await fixture({random: 'zero'});
  await route(['m', 'b']); await install('m', 'basic');
  await page.locator('[data-action=step]').click();
  assert.ok((await page.evaluate(() => window.repeaterTest.snapshot)).simulation.pending);
  await page.locator('[data-equipment-panel]').evaluate(node => { node.open = true; });
  await page.locator('[data-select-site=a]').click();
  assert.match(await page.locator('[data-memory]').textContent(), /сравнение/);
  await page.locator('[data-action=step]').click();
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).metrics.pairsDelivered, 1);
  await page.locator('[data-view=cityA]').focus(); await page.keyboard.press('Enter');
  assert.equal(await page.locator('[data-view=cityA]').getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator(':focus').getAttribute('data-view'), 'overview');
  await page.locator('[data-scene] canvas').click({position: await page.locator('[data-scene] canvas').evaluate(node => ({x: node.clientWidth / 2, y: node.clientHeight / 2}))});
  assert.equal(await page.locator('[data-selection-title]').textContent(), 'Пункт 1');
  const edgePosition = await page.evaluate(async () => {
    const T = await import('./vendor/three.module.js');
    const canvas = document.querySelector('[data-scene] canvas');
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const span = Math.max(14.11, 7.96 * aspect);
    const camera = new T.OrthographicCamera(-span / 2, span / 2, span / aspect / 2, -span / aspect / 2, .1, 100);
    camera.position.set(10, 12, 14); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const point = new T.Vector3(-1.9, .29, 0).project(camera);
    return {x: (point.x + 1) * canvas.clientWidth / 2, y: (1 - point.y) * canvas.clientHeight / 2};
  });
  await page.locator('[data-scene] canvas').click({position: edgePosition});
  assert.equal(await page.locator('[data-selection-title]').textContent(), 'Город A — Пункт 1');
  await page.locator('[data-action=reset]').click();
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).metrics.pairsDelivered, 0);
  console.log('PASS manual delivery, endpoint memory, camera keyboard, 3D site and edge raycasting and reset');

  await fixture({level: 'terrain'});
  await route(['south1', 'south2', 'south3', 'b']);
  for (const id of ['south1', 'south2', 'south3']) await install(id, 'advanced');
  await page.locator('[data-equipment-panel]').evaluate(node => { node.open = false; });
  await page.locator('[data-route-panel]').evaluate(node => { node.open = false; });
  await page.locator('[data-statistics-panel]').evaluate(node => { node.open = true; });
  await page.locator('[name=runMode]').selectOption('continuous'); await page.locator('[name=speed]').selectOption('500');
  await page.locator('[data-action=primary]').click();
  await page.waitForFunction(() => window.repeaterTest.snapshot.metrics.pairsDelivered >= 35);
  await screenshot('repeaters-network-running-desktop', true);
  await page.locator('[data-action=primary]').click();
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).running, false);
  const time = await page.evaluate(() => window.repeaterTest.snapshot.metrics.durationSeconds);
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(() => window.repeaterTest.snapshot.metrics.durationSeconds), time);
  await assertAxe();
  await page.setViewportSize({width: 390, height: 844}); await page.waitForTimeout(100); await assertLayout();
  await page.locator('[data-statistics-panel]').evaluate(node => { node.open = false; });
  await screenshot('repeaters-network-mobile', true);
  await assertAxe();
  console.log('PASS continuous trials, natural outcomes, pause, desktop and mobile network');

  await page.setViewportSize({width: 1440, height: 1100});
  await fixture({level: 'purification'});
  await route(['r1', 'r2', 'r3', 'r4', 'r5', 'b']);
  for (const id of ['r1', 'r2', 'r3', 'r4', 'r5']) await install(id, 'advanced');
  for (const id of ['r1', 'r2', 'r3', 'r4', 'r5']) await install(id, 'advanced', true);
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).budget.spent, 3240);
  await page.locator('[data-equipment-panel]').evaluate(node => { node.open = false; });
  await page.locator('[data-route-panel]').evaluate(node => { node.open = false; });
  await page.locator('[data-statistics-panel]').evaluate(node => { node.open = true; });
  await page.locator('[name=runMode]').selectOption('continuous'); await page.locator('[name=speed]').selectOption('500'); await page.locator('[data-action=primary]').click();
  await page.waitForFunction(() => window.repeaterTest.snapshot.metrics.pairsDelivered >= 55, null, {timeout: 60000});
  await page.locator('[data-action=primary]').click();
  const purified = await page.evaluate(() => window.repeaterTest.snapshot);
  assert.ok(purified.metrics.purificationAttempts > 0);
  assert.ok(purified.metrics.purificationFailures > 0);
  await screenshot('repeaters-purification-desktop', true);
  await page.locator('[data-level-select]').selectOption('backbone');
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).budget.spent, 0);
  assert.equal(await page.locator('h1').textContent(), 'Межрегиональная магистраль');
  console.log('PASS purification consumes resources, long natural series, level switching');

  await fixture({reducedMotion: 'reduce'});
  await route(['m', 'b']); await install('m', 'basic');
  await page.evaluate(() => {
    window.testRafCalls = 0;
    const original = window.requestAnimationFrame;
    window.requestAnimationFrame = callback => { window.testRafCalls++; return original(callback); };
  });
  await page.locator('[data-view=cityB]').click();
  for (let i = 0; i < 4; i++) await page.locator('[data-action=step]').click();
  await page.waitForTimeout(100);
  rafCounter = await page.evaluate(() => window.testRafCalls);
  assert.equal(rafCounter, 0);
  await page.locator('[data-action=primary]').click();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setIdleOverride', {isUserActive: true, isScreenUnlocked: false});
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal((await page.evaluate(() => window.repeaterTest.snapshot)).running, false);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {configurable: true, get: () => false});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await cdp.detach();
  await page.locator('[data-action=primary]').click();
  await page.evaluate(async () => {
    const mainContext = document.querySelector('[data-scene] canvas').getContext('webgl2');
    window.repeaterTest.destroy();
    window.testMainContextLost = mainContext.isContextLost();
    window.testContexts = [];
    const {mountRepeaters} = await import('./repeaters-app.js');
    for (let i = 0; i < 5; i++) {
      const host = document.createElement('div'); document.body.append(host);
      const instance = mountRepeaters(host);
      const canvas = host.querySelector('canvas'); const gl = canvas.getContext('webgl2');
      instance.destroy(); instance.destroy();
      window.testContexts.push(gl.isContextLost());
      if (host.childElementCount) throw new Error('DOM was retained after destroy');
      host.remove();
    }
    window.repeaterTest.destroy(); window.repeaterTest.destroy();
  });
  assert.deepEqual(await page.evaluate(() => window.testContexts), [true, true, true, true, true]);
  assert.equal(await page.evaluate(() => window.testMainContextLost), true);
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(() => window.repeaterTest.snapshot.status), 'destroyed');
  console.log('PASS reduced motion without RAF, visibility pause, idempotent destroy and five released WebGL contexts');

  const fallbackContext = await browser.newContext();
  const fallbackPage = await fallbackContext.newPage();
  await fallbackPage.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type.startsWith('webgl') ? null : original.call(this, type, ...args); };
  });
  await fallbackPage.goto(`${base}/quantum-repeaters.html`);
  await fallbackPage.waitForSelector('.qst-fallback');
  await fallbackPage.locator('[data-action=primary]').click();
  for (const id of ['m', 'b']) await fallbackPage.locator(`[data-add-site=${id}]`).click();
  await fallbackPage.locator('[data-action=step]').click();
  assert.ok(await fallbackPage.locator('[data-metric=pairsDelivered]').isVisible());
  await fallbackContext.close();

  await page.unroute('**/repeaters-main.js');
  await page.emulateMedia({reducedMotion: 'no-preference'});
  for (const [path, selector, name] of [
    ['/bloch-simulator.html', '[data-local-id=scene] canvas', 'repeaters-navigation-legacy'],
    ['/quantum-state-transfer.html', '[data-scene] canvas', 'repeaters-navigation-transfer']
  ]) {
    await page.goto(base + path); await page.waitForSelector(selector);
    assert.equal(await page.locator('nav[aria-label="Эксперименты"] > *').count(), 4);
    await screenshot(name);
    await page.locator('a[href="quantum-repeaters.html"]').click(); await page.waitForSelector('[data-scene] canvas');
  }
  assert.deepEqual(errors, []); assert.deepEqual(responses, []);
  console.log('PASS WebGL fallback, all three pages, local HTTP resources, no page errors');
} finally {
  await browser.close();
}
