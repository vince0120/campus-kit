'use strict';
// Browser half of check-duplex-set.py. It supplies the known gap, not an OCR oracle.
const path = require('node:path');
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const html = pathToFileURL(path.resolve(__dirname, '../dist/CampusKit-duplex.html')).href;

async function exercise(browser, dir, record, mode) {
  const prefix = 'p' + record.index + '-' + mode + '-';
  const file = name => path.join(dir, prefix + name);
  const page = await browser.newPage({
    hasTouch: true, viewport: {width: mode === 'native' ? 1366 : 390, height: 836}
  });
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.name));
  page.on('request', r => { if (/^https?:/i.test(r.url())) errors.push('network'); });
  const done = async () => {
    await page.waitForSelector('#busy', {state: 'hidden', timeout: 120000});
    if (await page.isVisible('#error')) throw Error(await page.innerText('#error'));
  };
  try {
    await page.context().setOffline(true);
    await page.goto(html + (record.index % 2 ? '?lang=en' : ''));
    await page.click('#load');
    await page.setInputFiles('#aFiles', file('a.pdf'));
    await page.setInputFiles('#bFiles', file('b.pdf'));
    await page.fill('#physical', String(Math.ceil(record.pages / 2)));
    await page.click('#apply');
    await done();
    assert.ok(await page.isDisabled('#export'));
    const hints = await page.locator('.folio').count();
    if (record.pages % 2) {
      await page.click('[data-cell="1-' + Math.ceil(record.pages / 2) + '"]');
      await page.click('#skip');
    }
    await page.click('[data-cell="1-' + record.patch / 2 + '"]');
    await page.setInputFiles('#patchFile', file('r.pdf'));
    await page.click('#insert');
    await done();
    const flags = await page.locator('#flags .flagRow').count();
    assert.ok(await page.isEnabled('#export'));
    await page.click('#export');
    await page.check('#confirm');
    await page.click('#apply');
    await done();
    for (const ext of ['csv', 'pdf']) {
      const [d] = await Promise.all([page.waitForEvent('download'), page.click('#' + ext)]);
      await d.saveAs(file('made.' + ext));
    }
    assert.deepEqual(errors, []);
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    return {index: record.index, mode, hints, flags};
  } finally {
    await page.close();
  }
}

(async () => {
  const dir = process.argv[2];
  if (!dir) throw Error('Run python scripts/check-duplex-set.py with local PDF files.');
  const cases = JSON.parse(await fs.readFile(path.join(dir, 'manifest.json'), 'utf8'));
  const browser = await chromium.launch({channel: process.env.CHANNEL || undefined});
  const reports = [];
  try {
    for (const item of cases) {
      assert.ok(Number.isSafeInteger(item.index) && item.index >= 0);
      for (const mode of ['native', 'scan']) {
        reports.push(await exercise(browser, dir, item, mode));
      }
    }
    await fs.writeFile(path.join(dir, 'reports.json'), JSON.stringify(reports), {flag: 'wx'});
  } finally {
    await browser.close();
  }
})().catch(e => {console.error(e.message.slice(0, 300)); process.exitCode = 1;});
