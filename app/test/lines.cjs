// Invoice lines (Nov 30 2026): search as you type, name locked, card on double/right-click,
// on hand · held · available, and ✕ that asks only when something changed. Serve app/ first.
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || require('os').tmpdir() + '/ledger-shots';
require('fs').mkdirSync(OUT, { recursive: true });
const URL = process.env.APP_URL || 'http://127.0.0.1:8765/index.html';
(async () => {
  const browser = await chromium.launch();
  const bad = []; const ok = (name, v) => { console.log(v ? '  ok ' : '  BAD', name); if (!v) bad.push(name); };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(() => { window.print = () => {}; if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'en'); });
  const row = (n = 1) => `#lines tbody tr:nth-child(${n})`;
  const db = (fn, arg) => page.evaluate(`(async (arg) => { const db = await import('./js/db.js'); return (${fn})(db, arg); })(${JSON.stringify(arg ?? null)})`);
  const home = async () => { await page.goto(URL + '#/dashboard'); await page.waitForTimeout(350); };
  const newSI = async () => { await home(); await page.goto(URL + '#/new/SI'); await page.waitForSelector('#party'); await page.waitForTimeout(250); await page.fill('#party', 'C-0100'); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
  const acRows = () => page.locator('.ac:not([hidden]) .ac-row');

  await page.goto(URL); await page.waitForSelector('h1');
  await page.goto(URL + '#/settings'); await page.waitForSelector('#toAdmin'); await page.click('#toAdmin'); await page.waitForSelector('#saveCo');
  await page.goto(URL + '#/import'); await page.waitForSelector('#json');
  await page.fill('#json', JSON.stringify({ items: [
    { code: '1026', name: 'Coldatrexy Cold & Flu — 30 Tablets', buyPrice: 7, pricePharmacist: 10, openingQty: 300 },
    { code: '1032', name: 'Disprelone-D 20 mg', buyPrice: 8, pricePharmacist: 11, openingQty: 574 },
    { code: '1103', name: 'Telfast 30 mg/5 mL', buyPrice: 8, pricePharmacist: 10, openingQty: 269 },
    { code: '2001', name: 'أموكسيل 500 كبسول', buyPrice: 10, pricePharmacist: 14, openingQty: 40 },
    { code: '2002', name: 'NOTHING LEFT', buyPrice: 5, pricePharmacist: 8 }],
    customers: [{ code: 'C-0100', name: 'Test Pharmacy', region: 'gaza' }], suppliers: [{ code: 'S-1', name: 'Test Supplier' }] }));
  await page.click('#importJson'); await page.click('#doImport'); await page.waitForTimeout(900);

  console.log('▶ search as you type');
  await newSI();
  await page.click(`${row()} [data-k=name]`); await page.keyboard.type('cold 30', { delay: 30 }); await page.waitForTimeout(150);
  ok('a list opens under the line while typing', await acRows().count() === 1);
  ok('the row shows code, name, price and available', /1026.*Coldatrexy.*10.*300/s.test(await acRows().first().innerText()));
  await page.screenshot({ path: OUT + '/lines-search.png' });
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok('Enter fixes it and goes to the quantity', (await page.inputValue(`${row()} [data-k=code]`)) === '1026' && await page.evaluate(() => document.activeElement?.dataset.k === 'qty'));
  ok('the list closes', await page.locator('.ac:not([hidden])').count() === 0);
  ok('the name is locked on the line', await page.locator(`${row()} [data-k=name]`).evaluate((e) => e.readOnly));
  await page.click(`${row()} [data-k=name]`); await page.keyboard.type('XYZ'); await page.waitForTimeout(100);
  ok('typing on it changes nothing', (await page.inputValue(`${row()} [data-k=name]`)) === 'Coldatrexy Cold & Flu — 30 Tablets');
  await page.fill(`${row()} [data-k=qty]`, '10');
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  // second line: digits search the codes; a tap picks
  const r2 = row(2);
  if (!(await page.locator(r2).count())) await page.click('#addline');
  await page.click(`${r2} [data-k=code]`); await page.keyboard.type('10', { delay: 30 }); await page.waitForTimeout(150);
  console.log('   got:', JSON.stringify(await acRows().allInnerTexts()));
  ok('digits list the codes that start with them', (await acRows().allInnerTexts()).map((t) => t.trim().split(/\s+/)[0]).join(',') === '1026,1032');
  await acRows().nth(1).click(); await page.waitForTimeout(200);
  ok('a tap fixes the item', (await page.inputValue(`${r2} [data-k=name]`)) === 'Disprelone-D 20 mg');
  await page.fill(`${r2} [data-k=qty]`, '5');
  // third line: Arabic folded
  if (!(await page.locator(row(3)).count())) await page.click('#addline');
  await page.click(`${row(3)} [data-k=name]`); await page.keyboard.type('اموكسيل', { delay: 30 }); await page.waitForTimeout(150);
  ok('«اموكسيل» finds «أموكسيل»', await acRows().count() === 1 && /2001/.test(await acRows().first().innerText()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  ok('Esc closes the list and keeps the screen', await page.locator('.ac:not([hidden])').count() === 0 && await page.locator('#party').count() === 1);
  await page.fill(`${row(3)} [data-k=name]`, ''); await page.keyboard.type('nothing', { delay: 20 }); await page.waitForTimeout(150);
  ok('an item with nothing to sell shows in crimson', await page.locator('.ac:not([hidden]) .ac-row.frz').count() === 1);
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  ok('and is not taken on a sale', (await page.inputValue(`${row(3)} [data-k=code]`)) === '' && /frozen/.test(await page.textContent('#toast')));
  await page.keyboard.press('Escape'); await page.fill(`${row(3)} [data-k=name]`, '');

  console.log('▶ the code, the card, the stock line');
  await page.click(`${r2} [data-k=code]`); await page.waitForTimeout(80);
  ok('one click on the code selects it all', await page.evaluate(() => { const e = document.activeElement; return e.dataset.k === 'code' && e.selectionStart === 0 && e.selectionEnd === e.value.length; }));
  await page.keyboard.type('1103', { delay: 10 }); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok('a new code typed fast replaces it, no digit lost', (await page.inputValue(`${r2} [data-k=name]`)) === 'Telfast 30 mg/5 mL');
  await page.dblclick(`${row()} [data-k=name]`); await page.waitForTimeout(300);
  ok('double click on the name opens the item card', /1026/.test(await page.textContent('dialog.card-dlg h2')));
  await page.click('dialog.card-dlg [data-x]'); await page.waitForTimeout(200);
  await page.click(`${row()} [data-k=code]`, { button: 'right' }); await page.waitForTimeout(300);
  ok('right click on the code opens the card', await page.locator('dialog.card-dlg[open]').count() === 1);
  await page.click('dialog.card-dlg [data-x]'); await page.waitForTimeout(200);
  ok('stock line: on hand · held · available', /On hand 300 · Held 0 · Available 300/.test(await page.textContent(`${row()} .oh`)));
  await page.keyboard.press('F4'); await page.waitForTimeout(700);
  const hash = await page.evaluate(() => location.hash); const id = hash.split('/').pop();
  await newSI(); await page.click(`${row()} [data-k=code]`); await page.keyboard.type('1026'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok('another invoice sees what the saved one holds', /On hand 300 · Held 10 · Available 290/.test(await page.textContent(`${row()} .oh`)));
  await page.click('#closeDoc'); await page.waitForTimeout(300);
  if (await page.locator('dialog.ask [data-v=undo]').count()) await page.click('dialog.ask [data-v=undo]');
  await page.waitForTimeout(500);

  console.log('▶ ✕ closes; it asks only when something changed');
  await home(); await page.goto(URL + hash); await page.waitForSelector('#party'); await page.waitForTimeout(400);
  await page.click('#closeDoc'); await page.waitForTimeout(400);
  ok('nothing changed: ✕ closes at once', await page.locator('#party').count() === 0 && await page.locator('dialog.ask').count() === 0);
  ok('and the draft is still there, untouched', (await db(`async (db, id) => (await db.get('docs', id)).status`, id)) === 'draft');
  await page.goto(URL + hash); await page.waitForSelector('#party'); await page.waitForTimeout(400);
  await page.fill(`${row()} [data-k=qty]`, '25'); await page.locator(`${row()} [data-k=qty]`).dispatchEvent('change'); await page.waitForTimeout(1200);   // autosave has run
  await page.click('#closeDoc'); await page.waitForSelector('dialog.ask');
  ok('changed: it asks «save the changes?» with Yes / No / Back', (await page.locator('dialog.ask button').allTextContents()).join('|') === 'Back|No|Yes');
  await page.screenshot({ path: OUT + '/lines-close-ask.png' });
  await page.click('dialog.ask [data-v=stay]'); await page.waitForTimeout(200);
  ok('Back stays in the document', await page.locator('#party').count() === 1);
  await page.click('#closeDoc'); await page.waitForSelector('dialog.ask'); await page.click('dialog.ask [data-v=undo]'); await page.waitForTimeout(700);
  ok('No puts it back as it was opened (10), and closes', await page.locator('#party').count() === 0 && (await db(`async (db, id) => (await db.get('docs', id)).lines[0].qty`, id)) == 10);
  await page.goto(URL + hash); await page.waitForSelector('#party'); await page.waitForTimeout(400);
  await page.fill(`${row()} [data-k=qty]`, '12'); await page.locator(`${row()} [data-k=qty]`).dispatchEvent('change');
  await page.click('#closeDoc'); await page.waitForSelector('dialog.ask'); await page.click('dialog.ask [data-v=save]'); await page.waitForTimeout(700);
  ok('Yes keeps the change (12) and closes', await page.locator('#party').count() === 0 && (await db(`async (db, id) => (await db.get('docs', id)).lines[0].qty`, id)) == 12);
  await newSI(); await page.click('#closeDoc'); await page.waitForTimeout(400);
  ok('a new empty document closes without a question and leaves nothing', await page.locator('dialog.ask').count() === 0 && await page.locator('#party').count() === 0);
  const before = await db(`async (db) => (await db.all('docs')).length`);
  await newSI(); await page.click(`${row()} [data-k=code]`); await page.keyboard.type('1032'); await page.keyboard.press('Enter'); await page.fill(`${row()} [data-k=qty]`, '3');
  await page.locator(`${row()} [data-k=qty]`).dispatchEvent('change'); await page.waitForTimeout(1200);
  await page.click('#closeDoc'); await page.waitForSelector('dialog.ask'); await page.click('dialog.ask [data-v=undo]'); await page.waitForTimeout(700);
  const after = await db(`async (db) => (await db.all('docs')).map((d) => d.status)`);
  ok('a new one with lines, No: kept in the records as cancelled, never erased', after.length === before + 1 && after.filter((s) => s === 'cancelled').length === 1);
  ok('the small cancel button is separate from ✕', await page.evaluate(() => true) && (await (async () => { await page.goto(URL + hash); await page.waitForSelector('#cancelDoc'); return page.locator('.cancelrow #cancelDoc').count(); })()) === 1);

  console.log('▶ Arabic, on a phone');
  await home(); await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => localStorage.setItem('lang', 'ar'));
  await page.goto(URL + hash); await page.reload(); await page.waitForSelector('#party'); await page.waitForTimeout(500);
  const ohTxt = (await page.textContent(`${row()} .oh`)).trim();
  ok('stock line in Arabic: ' + ohTxt, /الرصيد 300 · محجوز 0 · المتاح 300/.test(ohTxt));
  ok('not cut on the phone', await page.locator(`${row()} .oh`).evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= window.innerWidth + 1 && e.getBoundingClientRect().left >= -1));
  const last = page.locator('#lines tbody tr').last();
  await last.locator('[data-k=name]').click(); await page.keyboard.type('tel', { delay: 30 }); await page.waitForTimeout(200);
  ok('the list opens right under the line', await page.locator('.ac:not([hidden]) .ac-row').count() >= 1 && await page.evaluate(() => { const a = document.querySelector('.ac').getBoundingClientRect(), i = document.activeElement.getBoundingClientRect(); return Math.abs(a.top - i.bottom) < 12 || Math.abs(a.bottom - i.top) < 12; }));
  ok('the list fits the phone', await page.locator('.ac:not([hidden])').evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; }));
  await page.screenshot({ path: OUT + '/lines-search-ar-phone.png' });
  await page.keyboard.press('Escape');
  ok('the ✕ and the cancel button read right', (await page.getAttribute('#closeDoc', 'title')).includes('إغلاق') && (await page.textContent('#cancelDoc')).includes('إلغاء المستند'));
  await page.evaluate(() => window.scrollTo(0, 9999)); await page.waitForTimeout(150); await page.screenshot({ path: OUT + '/lines-bar-ar-phone.png' });

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'ERRORS: none');
  console.log(bad.length ? `\n${bad.length} check(s) failed: ${bad.join(' | ')}` : '\nall invoice-line checks passed');
  await browser.close(); process.exit(bad.length || errors.length ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
