// Stock cover and selling below zero, in Chromium. Serve app/ first:  python3 -m http.server 8765  (inside app/)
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
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? 'urgent order for the hospital' : undefined));
  await page.addInitScript(() => { window.print = () => {}; if (!localStorage.getItem('lang')) localStorage.setItem('lang', 'en'); });
  const toast = async () => (await page.textContent('#toast')).trim();
  const q = (n = 1) => `#lines tbody tr:nth-child(${n}) [data-k=qty]`;
  const code = (n = 1) => `#lines tbody tr:nth-child(${n}) [data-k=code]`;
  const db = (fn, arg) => page.evaluate(`(async (arg) => { const db = await import('./js/db.js'); const core = await import('./js/core.js'); return (${fn})(db, core, arg); })(${JSON.stringify(arg ?? null)})`);
  const home = async () => { await page.goto(URL + '#/dashboard'); await page.waitForTimeout(350); if (await page.locator('dialog [data-v=discard]').count()) { await page.click('dialog [data-v=discard]'); await page.waitForTimeout(200); } };
  const role = async (btn) => { await home(); await page.goto(URL + '#/settings'); await page.waitForSelector(btn); await page.click(btn); await page.waitForTimeout(600); await home(); };
  const newDoc = async (type, party) => { await home(); await page.goto(URL + '#/new/' + type); await page.waitForSelector('#party'); await page.waitForTimeout(250); await page.fill('#party', party); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
  const setQty = async (v, n = 1) => { await page.fill(q(n), String(v)); await page.locator(q(n)).dispatchEvent('change'); await page.waitForTimeout(250); };
  const postAll = async () => { await page.keyboard.press('F9'); await page.waitForTimeout(500); };
  const yesAll = async () => { for (let i = 0; i < 3 && await page.locator('dialog.ask:not(.stockdlg) [data-v=yes]').count(); i++) { await page.click('dialog.ask:not(.stockdlg) [data-v=yes]'); await page.waitForTimeout(500); } await page.waitForTimeout(800); };
  const inv = () => db(`async (db, core) => { const led = await db.all('ledger'); const st = await db.all('stock'); const sum = (a) => led.filter((e) => e.account === a).reduce((s, e) => s + e.debitC - e.creditC, 0); const cs = core.costState(st); return { a1300: sum('1300'), a5100: sum('5100'), value: Object.values(cs).reduce((s, x) => s + x.valueC, 0), oh: Object.fromEntries(Object.entries(core.stockOnHand(st)).map(([k, v]) => [k, v.qty])) }; }`);

  await page.goto(URL); await page.waitForSelector('h1');
  await page.goto(URL + '#/settings'); await page.waitForSelector('#toAdmin'); await page.click('#toAdmin'); await page.waitForSelector('#saveCo');
  await page.goto(URL + '#/import'); await page.waitForSelector('#json');
  await page.fill('#json', JSON.stringify({ items: [
    { code: '2001', name: 'ALPHA HUNDRED', buyPrice: 8, pricePharmacist: 12, openingQty: 100 },
    { code: '2002', name: 'BETA FIFTY', buyPrice: 5, pricePharmacist: 8, openingQty: 50 }],
    customers: [{ code: 'C-0100', name: 'Test Pharmacy', region: 'gaza' }], suppliers: [{ code: 'S-1', name: 'Test Supplier' }] }));
  await page.click('#importJson'); await page.click('#doImport'); await page.waitForTimeout(900);
  const itemId = await db(`async (db) => (await db.all('items')).find((i) => i.code === '2001').id`);
  const base = await inv();
  const val = (id) => db(`async (db, core, id) => core.costState(await db.all('stock'), id)[id].valueC`, id);
  const v0 = await val(itemId); // 100 units at the buying price, VAT taken out
  ok('opening: 100 on hand, stock value equals the inventory account', base.oh[itemId] === 100 && base.value === base.a1300 && v0 > 0);

  console.log('▶ 150 typed where 100 exist: the screen comes up at once');
  await newDoc('SI', 'C-0100');
  await page.fill(code(), '2001'); await page.waitForTimeout(150);
  await setQty(100); ok('a quantity the stock covers raises nothing', await page.locator('dialog.stockdlg').count() === 0);
  await setQty(150); await page.waitForSelector('dialog.stockdlg');
  const nums = (await page.locator('dialog.stockdlg .stocknums b').allTextContents()).map((s) => s.trim());
  ok('it shows in stock 100, wanted 150, short 50', nums.join(',') === '100,150,50');
  await page.screenshot({ path: OUT + '/neg-popup.png' });
  await page.click('dialog.stockdlg [data-v=fit]'); await page.waitForTimeout(200);
  ok('"Make it 100" sets the quantity to what exists', (await page.inputValue(q())) === '100');
  await setQty(150); await page.waitForSelector('dialog.stockdlg'); await page.click('dialog.stockdlg [data-v=edit]'); await page.waitForTimeout(150);
  ok('"Edit quantity" goes back to the box', await page.evaluate(() => document.activeElement?.dataset.k === 'qty'));
  await page.locator(q()).dispatchEvent('change'); await page.waitForSelector('dialog.stockdlg'); await page.click('dialog.stockdlg [data-v=keep]'); await page.waitForTimeout(200);
  ok('"Keep" leaves 150 and paints the row', (await page.inputValue(q())) === '150' && await page.locator('#lines tbody tr:nth-child(1)').evaluate((tr) => tr.classList.contains('shortrow')));
  await page.locator(q()).dispatchEvent('change'); await page.waitForTimeout(250);
  ok('the same quantity is not asked about twice', await page.locator('dialog.stockdlg').count() === 0);
  await page.keyboard.press('F4'); await page.waitForTimeout(700);
  ok('it saves as a draft', /Draft saved/.test(await toast()));
  const hash = await page.evaluate(() => location.hash); const docId = hash.split('/').pop();

  console.log('▶ the accountant cannot post it, by the screen or behind it');
  await role('#toAcc');
  await page.goto(URL + hash); await page.waitForSelector('#party'); await page.waitForTimeout(300);
  await postAll(); await page.waitForSelector('dialog.stockdlg');
  ok('posting stops on the stock screen', /Not posted/.test(await page.textContent('dialog.stockdlg h3')));
  ok('no approve button for the accountant', await page.locator('dialog.stockdlg [data-v=yes]').count() === 0);
  await page.screenshot({ path: OUT + '/neg-stop-accountant.png' });
  await page.click('dialog.stockdlg [data-v=no]'); await page.waitForTimeout(500);
  ok('the document is still a draft', await db(`async (db, core, id) => (await db.get('docs', id)).status`, docId) === 'draft');
  const direct = await db(`async (db, core, id) => { const s = Object.fromEntries((await db.all('settings')).map((x) => [x.key ?? x.id, x.value ?? x])); try { await db.post(id, { name: 'acc', role: 'accountant' }, s); return 'POSTED'; } catch (e) { return e.message; } }`, docId);
  ok('the books refuse it too: ' + direct.slice(0, 60), /Not enough stock/.test(direct));
  await page.goto(URL + '#/manager'); await page.waitForSelector('h1'); await page.waitForTimeout(300);
  ok('the manager page is closed to the accountant', /Only the admin/.test(await page.textContent('#main')));

  console.log('▶ the admin approves that one document, with a reason');
  await role('#toAdmin');
  await page.goto(URL + '#/manager'); await page.waitForSelector('.mcard');
  ok('the page lists the waiting document', await page.locator('.mcard').count() === 1 && /Waiting for approval/.test(await page.textContent('.mcard')));
  await page.screenshot({ path: OUT + '/neg-manager.png' });
  await page.click('.mcard [data-approve]'); await page.waitForTimeout(700);
  ok('approved from the page, with name and reason', /Approved/.test(await page.textContent('.mcard .pill')) && /urgent order/.test(await page.textContent('.mcard')));
  await page.click('.mcard [data-revoke]'); await page.waitForTimeout(700);
  ok('and taken back', /Waiting for approval/.test(await page.textContent('.mcard')));
  await page.click('.mcard [data-open]'); await page.waitForSelector('#party'); await page.waitForTimeout(300);
  await postAll(); await page.waitForSelector('dialog.stockdlg');
  await page.click('dialog.stockdlg [data-v=yes]'); await page.waitForTimeout(200);
  ok('no reason, no approval', await page.locator('dialog.stockdlg').count() === 1 && /reason is required/.test(await toast()));
  await page.fill('dialog.stockdlg .ans', 'urgent order, purchase arrives tomorrow'); await page.screenshot({ path: OUT + '/neg-stop-admin.png' });
  await page.click('dialog.stockdlg [data-v=yes]'); await page.waitForTimeout(600); await yesAll();
  const d1 = await db(`async (db, core, id) => db.get('docs', id)`, docId);
  ok('posted, carrying who approved and why', d1.status === 'posted' && d1.negOk?.reason?.startsWith('urgent order') && d1.negOk.units[itemId] === 150);
  ok('the approval and the posting are in the audit log', await db(`async (db) => { const a = await db.all('audit'); return a.some((x) => x.action === 'approve below zero') && a.some((x) => /BELOW ZERO/.test(x.detail || '')); }`));
  const neg = await inv();
  ok('stock is now -50, and the value still equals the inventory account', neg.oh[itemId] === -50 && neg.value === neg.a1300);
  const prov = Math.round(v0 * 1.5) - v0; // what the 50 missing units went out at, for now
  ok('cost of goods sold took all 150 at the cost known then (50 of them provisional)', neg.a5100 - base.a5100 === Math.round(v0 * 1.5) && (await val(itemId)) === -prov);
  await page.goto(URL + '#/manager'); await page.waitForSelector('h1'); await page.waitForTimeout(400);
  ok('the page shows the item below zero', /2001/.test(await page.textContent('#main')) && /-50/.test(await page.textContent('#main')));

  console.log('▶ the purchase that covers it posts the cost difference by itself');
  await newDoc('PI', 'S-1');
  await page.fill(code(), '2001'); await page.waitForTimeout(150);
  await page.fill(q(), '200'); await page.fill('#lines tbody tr:nth-child(1) [data-k=price]', '9');
  await postAll(); await yesAll();
  const cov = await inv();
  const pm = await db(`async (db, core, id) => (await db.all('stock')).find((m) => m.itemId === id && m.type === 'PI')`, itemId);
  const true50 = Math.round(pm.valueC * 50 / 200); // what those 50 really cost, at the new price
  console.log('  (opening value', v0, '| purchase value', pm.valueC, '| provisional', prov, '| true', true50, '| adjustment', pm.adjC, ')');
  ok('150 on hand, valued at the new price only, equal to the inventory account', cov.oh[itemId] === 150 && (await val(itemId)) === pm.valueC - true50 && cov.value === cov.a1300);
  ok('cost of goods sold is now the 100 at the old cost + the 50 at the new one', cov.a5100 - base.a5100 === v0 + true50);
  ok('the purchase carries the adjustment: true cost less provisional', pm.adjC === true50 - prov && pm.adjC > 0);
  await page.goto(URL + '#/manager'); await page.waitForSelector('h1'); await page.waitForTimeout(400);
  ok('nothing is below zero any more', await page.locator('h2.mh').nth(1).locator('b').textContent().then((s) => s.trim() === '0'));

  console.log('▶ an approval dies when a quantity changes');
  await newDoc('SI', 'C-0100');
  await page.fill(code(), '2002'); await page.waitForTimeout(150);
  await setQty(60); await page.waitForSelector('dialog.stockdlg'); await page.click('dialog.stockdlg [data-v=keep]'); await page.waitForTimeout(200);
  await page.keyboard.press('F4'); await page.waitForTimeout(700);
  const hash2 = await page.evaluate(() => location.hash); const doc2 = hash2.split('/').pop();
  await db(`async (db, core, id) => db.approveNegative(id, 'test approval', { name: 'admin', role: 'admin' })`, doc2);
  ok('approved for 60', (await db(`async (db, core, id) => db.get('docs', id)`, doc2)).negOk?.reason === 'test approval');
  await home(); await page.goto(URL + hash2); await page.waitForSelector('#party'); await page.waitForTimeout(300);
  await setQty(70); if (await page.locator('dialog.stockdlg').count()) await page.click('dialog.stockdlg [data-v=keep]');
  await page.keyboard.press('F4'); await page.waitForTimeout(700);
  ok('saving 70 voids it', !(await db(`async (db, core, id) => db.get('docs', id)`, doc2)).negOk && await db(`async (db) => (await db.all('audit')).some((x) => x.action === 'negative approval void')`));
  await home(); await page.goto(URL + hash2); await page.waitForSelector('#party'); await page.waitForTimeout(300);
  await postAll(); await page.waitForSelector('dialog.stockdlg');
  ok('and posting asks again', /Not posted/.test(await page.textContent('dialog.stockdlg h3')));
  await page.click('dialog.stockdlg [data-v=no]'); await page.waitForTimeout(400);

  console.log('▶ Arabic, on a phone');
  await home(); await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => localStorage.setItem('lang', 'ar'));
  await page.goto(URL + '#/manager'); await page.reload(); await page.waitForSelector('.mcard'); await page.waitForTimeout(500);
  ok('the page is titled صلاحيات المدير', (await page.textContent('h1')).trim() === 'صلاحيات المدير');
  ok('no English left on it', !/[A-Za-z]{4,}/.test((await page.locator('#main').innerText()).replace(/BETA FIFTY|Test Pharmacy|C-0100|admin/g, '')));
  ok('no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: OUT + '/neg-manager-ar-phone.png', fullPage: true });
  await page.goto(URL + hash2); await page.waitForSelector('#party'); await page.waitForTimeout(400);
  await setQty(80); await page.waitForSelector('dialog.stockdlg');
  ok('the stock screen reads الرصيد لا يكفي', /الرصيد لا يكفي/.test(await page.textContent('dialog.stockdlg h3')));
  ok('and fits the phone', await page.locator('dialog.stockdlg').evaluate((d) => d.getBoundingClientRect().width <= window.innerWidth));
  await page.screenshot({ path: OUT + '/neg-popup-ar-phone.png' });
  await page.click('dialog.stockdlg [data-v=edit]');

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'ERRORS: none');
  console.log(bad.length ? `\n${bad.length} check(s) failed: ${bad.join(' | ')}` : '\nall stock-cover checks passed');
  await browser.close(); process.exit(bad.length || errors.length ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
