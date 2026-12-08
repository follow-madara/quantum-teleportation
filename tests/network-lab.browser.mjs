import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const require = createRequire(resolve(process.env.QUANTUM_BROWSER_TOOLS ?? '.', 'package.json'));
const {chromium} = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;
const base = process.env.QUANTUM_BASE_URL ?? 'http://127.0.0.1:4173';
const capture = process.argv.includes('--screenshots');
const directory = 'docs/screenshots/network-labs';
if (capture) await mkdir(directory,{recursive:true});

const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', args:['--no-sandbox']
});
const cases = {
  async bb84(page, press, next) {
    await page.locator('#practice-photon-5').press('Enter');
    await page.locator('#eve-basis').selectOption('1');
    await next();
    assert.match(await page.locator('#practice-result').textContent(), /№ 6.*базис X/);
    await next();
    assert.ok(await page.locator('#practice-photon-5').isDisabled());
    await press('reveal');
    assert.equal(await page.locator('#practice-view tbody tr').count(),24);
    assert.match(await page.locator('#practice-view .qst-metrics').textContent(), /1 \/ 24/);
  },
  async chsh(page, press, next) {
    await page.locator('#chsh-answer-3').selectOption('1');
    await next();
    assert.ok(await page.locator('#chsh-answer-0').isDisabled());
    await press('series');
    assert.match(await page.locator('#practice-view .qst-metrics').textContent(), /129/);
    assert.match(await page.locator('#practice-result').textContent(), /75.*85,4/);
  },
  async memory(page, press, next) {
    await page.locator('#memory-time').selectOption('5');
    await next();
    await next();
    assert.ok(await page.locator('#memory-time').isDisabled());
    await next();
    assert.match(await page.locator('#practice-result').textContent(), /После 5 мс: видность 0,7/);
    const first = await page.locator('#practice-view .qst-metrics div').first().textContent();
    await page.locator('#memory-probe').selectOption('180');
    assert.notEqual(await page.locator('#practice-view .qst-metrics div').first().textContent(),first);
  },
  async correction(page, press, next) {
    await page.locator('#code-input').selectOption('+');
    await page.locator('#code-noise').selectOption('0');
    await next();
    await next();
    await next();
    assert.match(await page.locator('#practice-result').textContent(), /синдром 00/);
    await next();
    assert.match(await page.locator('#practice-view').textContent(), /Восстановлен/);
    await next();
    assert.match(await page.locator('#practice-result').textContent(), /Без кода|без кода/);
  },
  async gate(page, press, next) {
    await page.locator('#gate-mode').selectOption('classical');
    await next();
    assert.match(await page.locator('#practice-view .qst-metrics').filter({hasText:'Средняя точность'}).textContent(), /Средняя точность50/);
    await press('reset');
    await page.locator('#gate-mode').selectOption('remote');
    await next();
    await next();
    await next();
    await next();
    assert.match(await page.locator('#practice-result').textContent(), /выберите модуль «Боб»/);
    await page.locator('#gate-node').selectOption('Боб');
    await next();
    await next();
    assert.match(await page.locator('#practice-result').textContent(), /минимум передач/);
    assert.match(await page.locator('#practice-view .qst-metrics').filter({hasText:'Средняя точность'}).textContent(), /Средняя точность100/);
  }
};

try {
  for (const [device,width,height] of [['desktop',1440,1000],['mobile',390,844]]) {
    const context = await browser.newContext({viewport:{width,height},hasTouch:device === 'mobile',reducedMotion:'reduce'});
    await context.addInitScript(() => {
      let seed = 22;
      Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32);
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base+'/network.html');
    for (const [id, exercise] of Object.entries(cases)) {
      const tab = page.locator(`#experiments [data-id="${id}"]`);
      if (device === 'mobile') await tab.tap();
      else await tab.press('Enter');
      const press = async action => {
        const target = page.locator('#practice-' + action);
        if (device === 'mobile') await target.tap();
        else await target.press('Enter');
      };
      await exercise(page, press, () => press('next'));
      for (const narrow of device === 'mobile' ? [320,390] : [768,1024,1440,1920,1440]) {
        await page.setViewportSize({width:narrow,height});
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id+' overflow at '+narrow);
      }
      const violations = (await new AxeBuilder({page}).analyze()).violations;
      assert.deepEqual(violations.map(v => [v.id,v.nodes.map(n => n.target)]), [], id+' '+device);
      if (capture) {
        await page.evaluate(() => {document.activeElement.blur(); scrollTo(0,0);});
        await page.screenshot({path:`${directory}/${id}-${device}.png`,fullPage:true});
      }
      console.log('PASS',id,device);
    }
    assert.deepEqual(errors,[]);
    await context.close();
  }
} finally { await browser.close(); }
