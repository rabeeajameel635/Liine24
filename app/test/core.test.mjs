import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTotals, buildPosting, reverse, isBalanced, trialBalance, statement, stockOnHand,
  sequenceGaps, amountInWords, intToArabic, similarNames, validateImport, nextPartyCode, seriesKey, formatNumber,
} from '../js/core.js';

const settings = { vatRate: 16, pricesIncludeVat: true };

test('VAT is extracted from VAT-inclusive totals (prices include VAT)', () => {
  const t = computeTotals([{ qty: 100, bonus: 50, price: 12.5, disc: 0 }], settings);
  assert.equal(t.totalC, 125000);
  assert.equal(t.vatC, Math.round(125000 * 0.16 / 1.16));
  assert.equal(t.netC + t.vatC, t.totalC);
  assert.equal(t.bonusTotal, 50);
});

test('line discount percent and invoice discount amount', () => {
  const t = computeTotals([{ qty: 10, price: 10, disc: 50 }, { qty: 1, price: 50 }], { ...settings, invoiceDiscount: 5 });
  assert.equal(t.subtotalC, 10000);
  assert.equal(t.grossC, 9500);
});

test('VAT-exclusive mode adds VAT on top', () => {
  const t = computeTotals([{ qty: 1, price: 100 }], { vatRate: 16, pricesIncludeVat: false });
  assert.equal(t.totalC, 11600);
});

test('every document type posts balanced entries, and reversals cancel out', () => {
  const items = { a: { buyPrice: 11.6 } };
  const pi = buildPosting({ type: 'PI', partyId: 's1', lines: [{ itemId: 'a', qty: 100, bonus: 25, price: 11.6 }] }, { items, settings });
  assert.ok(isBalanced(pi.entries));
  assert.equal(pi.moves[0].qty, 125);
  const moves = pi.moves;
  const si = buildPosting({ type: 'SI', partyId: 'c1', lines: [{ itemId: 'a', qty: 50, bonus: 10, price: 20 }] }, { moves, items, settings });
  assert.ok(isBalanced(si.entries));
  assert.equal(si.moves[0].qty, -60);
  const cogs = si.entries.find((e) => e.account === '5100').debitC;
  // unit cost = 100*10 net / 125 units = 8.00 ; 60 units => 480.00
  assert.equal(cogs, 48000);
  for (const type of ['SR', 'PR']) {
    const p = buildPosting({ type, partyId: 'x', lines: [{ itemId: 'a', qty: 5, price: 20 }] }, { moves, items, settings });
    assert.ok(isBalanced(p.entries), type);
  }
  for (const type of ['RV', 'PV', 'CN', 'DN', 'OB']) {
    const p = buildPosting({ type, partyId: 'x', amount: 123.45, cashAccount: '1110' }, { settings });
    assert.ok(isBalanced(p.entries), type);
  }
  const all = [...si.entries, ...reverse(si).entries];
  const tb = trialBalance(all);
  assert.ok(tb.balanced);
  assert.ok(tb.rows.every((r) => r.balDebitC === 0 && r.balCreditC === 0));
  const stock = stockOnHand([...si.moves, ...reverse(si).moves]);
  assert.equal(stock.a.qty, 0);
});

test('amount must be positive on vouchers', () => {
  assert.throws(() => buildPosting({ type: 'RV', partyId: 'c', amount: 0 }, { settings }));
});

test('customer statement runs a balance', () => {
  const docs = [{ id: 'd1' }, { id: 'd2' }];
  const entries = [
    { docId: 'd1', account: '1200', partyId: 'c', debitC: 10000, creditC: 0, date: '2026-01-01', seq: 1 },
    { docId: 'd2', account: '1200', partyId: 'c', debitC: 0, creditC: 4000, date: '2026-01-05', seq: 2 },
  ];
  const s = statement(entries, docs, 'c');
  assert.equal(s.closing, 6000);
  assert.equal(s.rows[1].balanceC, 6000);
  const s2 = statement(entries, docs, 'c', 'customer', { from: '2026-01-03' });
  assert.equal(s2.opening, 10000);
});

test('sequence gaps are detected per series', () => {
  assert.deepEqual(sequenceGaps([{ number: 'x', series: 'SI-26', seqNo: 1 }, { number: 'x', series: 'SI-26', seqNo: 2 }]), []);
  assert.equal(sequenceGaps([{ number: 'x', series: 'SI-26', seqNo: 1 }, { number: 'x', series: 'SI-26', seqNo: 3 }]).length, 1);
});

test('numbering helpers', () => {
  assert.equal(seriesKey('SI', '2026-05-08'), 'SI-26');
  assert.equal(formatNumber('SI-26', 7), 'SI-26-000007');
  assert.equal(nextPartyCode('CUS', ['CUS-0001', 'CUS-0009']), 'CUS-0010');
});

test('Arabic amount in words', () => {
  assert.equal(intToArabic(54614), 'أربعة وخمسون ألف وستمائة وأربعة عشر');
  assert.equal(intToArabic(2000), 'ألفان');
  assert.equal(intToArabic(3000), 'ثلاثة آلاف');
  assert.match(amountInWords(1769.5), /^فقط ألف وسبعمائة وتسعة وستون شيكل وخمسون أغورة لا غير$/);
});

test('similar customer names are flagged (ة vs ه)', () => {
  const list = [{ name: 'صيدلية الرحمة' }, { name: 'صيدلية الأمل' }];
  assert.equal(similarNames('صيدلية الرحمه', list).length, 1);
  assert.equal(similarNames('صيدلية النور', list).length, 0);
});

test('AI import contract is validated', () => {
  assert.ok(validateImport({ items: [{ name: 'Panadol', buyPrice: 5 }] }).ok);
  assert.ok(!validateImport({ invoice: { lines: [] } }).ok);
  assert.ok(!validateImport({ customers: [{ name: 'X', region: 'north' }] }).ok);
});

test('void of a sale does not distort inventory buckets or average cost', async () => {
  const { buildPosting, reverse, stockOnHand, avgCostC } = await import('../js/core.js');
  const items = { a: {} };
  const os = buildPosting({ type: 'OS', lines: [{ itemId: 'a', qty: 1000, price: 11.6 }] }, { items, settings });
  const si = buildPosting({ type: 'SI', partyId: 'c', lines: [{ itemId: 'a', qty: 100, bonus: 50, price: 12.5 }] }, { moves: os.moves, items, settings });
  const all = [...os.moves, ...si.moves, ...reverse(si).moves];
  const s = stockOnHand(all).a;
  assert.deepEqual([s.qty, s.in, s.out, s.bonusOut], [1000, 1000, 0, 0]);
  assert.equal(avgCostC(all, 'a'), 1000); // 11.60 incl. VAT -> 10.00 cost per unit
});

test('numeric codes start at 1001 and skip typed non-numeric codes', async () => {
  const { nextNumericCode } = await import('../js/core.js');
  assert.equal(nextNumericCode([]), '1001');
  assert.equal(nextNumericCode(['1001', '1007', 'ABC', '07100x']), '1008');
});

test('rounding rule: one decimal per line, total to the shekel, half goes down', async () => {
  const { computeTotals, buildPosting, docTotalsOpts, roundShekelHalfDown, round1, isBalanced } = await import('../js/core.js');
  assert.equal(roundShekelHalfDown(30060), 30100);
  assert.equal(roundShekelHalfDown(30040), 30000);
  assert.equal(roundShekelHalfDown(30050), 30000);
  assert.equal(roundShekelHalfDown(30051), 30100);
  assert.equal(round1(27.492), 27.5); assert.equal(round1(18.25), 18.3); assert.equal(round1(12.5), 12.5);
  const lines = [{ itemId: 'a', qty: 3, price: 33.4 }, { itemId: 'b', qty: 1, price: 0.25 }];
  const t = computeTotals(lines, { vatRate: 16, pricesIncludeVat: true, roundTotals: true });
  assert.equal(t.lines[0].amountC, 10020);          // 100.2
  assert.equal(t.lines[1].amountC, 30);             // 0.25 → 0.3
  assert.equal(t.subtotalC, 10050);
  assert.equal(t.totalC, 10000);                    // 100.5 → 100
  assert.equal(t.roundC, -50);
  assert.equal(t.vatC + t.netC, t.totalC);          // VAT taken from the rounded total
  // posted with the rule: the entry balances with no rounding account
  const doc = { type: 'SI', partyId: 'p', lines, invoiceDiscount: 0 };
  const { entries } = buildPosting(doc, { settings: { vatRate: 16, pricesIncludeVat: true, roundTotals: true }, items: { a: {}, b: {} } });
  assert.ok(isBalanced(entries));
  assert.equal(entries.find((e) => e.account === '1200').debitC, 10000);
  // a document posted before the rule keeps its printed numbers
  const old = { type: 'SI', lines, settingsAtPost: { vatRate: 16, pricesIncludeVat: true } };
  assert.equal(docTotalsOpts(old, { roundTotals: true }).roundTotals, false);
  assert.equal(computeTotals(lines, docTotalsOpts(old, {})).totalC, 10045);
  // vouchers and opening stock never round
  assert.equal(docTotalsOpts({ type: 'OS', lines: [] }, { roundTotals: true }).roundTotals, false);
  assert.equal(docTotalsOpts({ type: 'RV' }, { roundTotals: true }).roundTotals, false);
});

test('names with movements take spelling fixes only', async () => {
  const { isSpellingFix } = await import('../js/core.js');
  assert.ok(isSpellingFix('PARACETAMOL 500MG 20T', 'PARACETAMOL 500 MG 20T'));
  assert.ok(isSpellingFix('صيدلية الرحمه', 'صيدلية الرحمة'));
  assert.ok(isSpellingFix('OMEPRAZOL 20MG', 'OMEPRAZOLE 20MG'));
  assert.ok(!isSpellingFix('PARACETAMOL 500MG 20T', 'IBUPROFEN 400MG 20T'));
  assert.ok(!isSpellingFix('صيدلية الشفاء', 'صيدلية النور'));
});

test('statement including saved drafts marks them and keeps posted rows first', async () => {
  const { draftEntries, statement } = await import('../js/core.js');
  const posted = [{ account: '1200', partyId: 'p', debitC: 10000, creditC: 0, docId: 'd1', date: '2026-11-01', number: 'SI-26-000001', type: 'SI', seq: 1 }];
  const docs = [
    { id: 'd2', type: 'RV', status: 'draft', partyId: 'p', date: '2026-11-01', amount: 40, cashAccount: '1100' },
    { id: 'd3', type: 'SI', status: 'draft', partyId: 'p', date: '2026-11-02', lines: [{ itemId: 'a', qty: 1, price: 25.3 }] },
    { id: 'd4', type: 'RV', status: 'draft', partyId: 'q', date: '2026-11-02', amount: 5 },
    { id: 'd5', type: 'RV', status: 'draft', partyId: 'p', date: '2026-11-02', amount: 0 },
  ];
  const extra = draftEntries(docs, { vatRate: 16, pricesIncludeVat: true, roundTotals: true }, { partyId: 'p', except: 'd3' });
  assert.equal(extra.length, 1);
  const st = statement([...posted, ...extra], docs, 'p', 'customer');
  assert.deepEqual(st.rows.map((r) => [r.docId, !!r.draft, r.balanceC]), [['d1', false, 10000], ['d2', true, 6000]]);
  const all = statement([...posted, ...draftEntries(docs, { roundTotals: true }, { partyId: 'p' })], docs, 'p', 'customer');
  assert.equal(all.closing, 10000 - 4000 + 2500);   // 25.3 → 25 shekels (rounded total)
});

test('a sale never stops at zero: stock goes below zero until the purchase arrives', async () => {
  const { buildPosting, stockOnHand, isBalanced } = await import('../js/core.js');
  const items = { a: { buyPrice: 11.6 } };
  const settings = { vatRate: 16, pricesIncludeVat: true, roundTotals: true };
  const os = buildPosting({ type: 'OS', lines: [{ itemId: 'a', qty: 5, price: 11.6 }] }, { items, settings });
  const sale = buildPosting({ type: 'SI', partyId: 'p', lines: [{ itemId: 'a', qty: 8, price: 20 }] }, { moves: os.moves, items, settings });
  assert.ok(isBalanced(sale.entries));
  assert.equal(stockOnHand([...os.moves, ...sale.moves]).a.qty, -3);
  const buy = buildPosting({ type: 'PI', partyId: 's', lines: [{ itemId: 'a', qty: 10, price: 11.6 }] }, { items, settings });
  assert.equal(stockOnHand([...os.moves, ...sale.moves, ...buy.moves]).a.qty, 7);
});

test('account codes: Rabee\'s chart as default, codes digits-only and unique', async () => {
  const { DEFAULT_ACCOUNT_CODES, checkAccountCodes } = await import('../js/core.js');
  assert.equal(DEFAULT_ACCOUNT_CODES['1100'], '100'); assert.equal(DEFAULT_ACCOUNT_CODES['1110'], '101');
  assert.equal(DEFAULT_ACCOUNT_CODES['5200'], '102'); assert.equal(DEFAULT_ACCOUNT_CODES['4100'], '103'); assert.equal(DEFAULT_ACCOUNT_CODES['1400'], '104');
  assert.equal(DEFAULT_ACCOUNT_CODES['1200'], '1300'); assert.equal(DEFAULT_ACCOUNT_CODES['2100'], '2300'); assert.equal(DEFAULT_ACCOUNT_CODES['1250'], '3300');
  assert.deepEqual(checkAccountCodes(DEFAULT_ACCOUNT_CODES), []);
  assert.equal(checkAccountCodes({ ...DEFAULT_ACCOUNT_CODES, '1110': '100' }).length, 1);
  assert.equal(checkAccountCodes({ ...DEFAULT_ACCOUNT_CODES, '1110': 'B1' }).length, 1);
});

test('regions directory: two-digit codes, unique, named', async () => {
  const { DEFAULT_REGIONS, checkRegions } = await import('../js/core.js');
  assert.deepEqual(DEFAULT_REGIONS.map((r) => r.code), ['01', '02', '03']);
  assert.deepEqual(checkRegions(DEFAULT_REGIONS), []);
  assert.equal(checkRegions([...DEFAULT_REGIONS, { key: 'r4', code: '03', name: 'X' }]).length, 1);
  assert.equal(checkRegions([{ key: 'r5', code: '4', name: 'X' }]).length, 1);
});

test('VAT 0 (all prices final, tax inside): no VAT line, purchase stock at the full net', () => {
  const s0 = { vatRate: 0, pricesIncludeVat: true, roundTotals: false };
  const tot = computeTotals([{ itemId: 'a', qty: 10, price: 29, disc: 5 }], s0);
  assert.equal(tot.vatC, 0); assert.equal(tot.totalC, 27550); assert.equal(tot.netC, 27550);
  const pi = buildPosting({ type: 'PI', partyId: 's1', lines: [{ itemId: 'a', qty: 10, price: 29, disc: 5 }] }, { items: { a: { id: 'a' } }, settings: s0 });
  assert.ok(isBalanced(pi.entries));
  assert.ok(!pi.entries.some((e) => e.account === '1250' || e.account === '2200'), 'no VAT account touched');
  assert.equal(pi.moves[0].valueC, 27550);
});

test('purchase stock value equals the inventory debit, rounding and invoice discount included', () => {
  const s = { vatRate: 0, pricesIncludeVat: true, roundTotals: true };
  const lines = [{ itemId: 'a', qty: 3, price: 10.3, disc: 10 }, { itemId: 'b', qty: 7, price: 4.45, disc: 10 }, { itemId: 'c', qty: 1, price: 99.9, disc: 10 }];
  for (const invoiceDiscount of [0, 12.35]) {
    const r = buildPosting({ type: 'PI', partyId: 's1', lines, invoiceDiscount }, { items: { a: {}, b: {}, c: {} }, settings: s });
    const inv = r.entries.filter((e) => e.account === '1300').reduce((x, e) => x + e.debitC - e.creditC, 0);
    assert.equal(r.moves.reduce((x, m) => x + m.valueC, 0), inv);
    assert.ok(isBalanced(r.entries));
  }
});

test('statement: a voided invoice and its journal voucher stay out unless voided is asked for; a return shows', () => {
  const docs = [
    { id: 'si1', type: 'SI', status: 'posted', number: 'SI-1' },
    { id: 'si2', type: 'SI', status: 'voided', number: 'SI-2', voidJvId: 'jv1' },
    { id: 'jv1', type: 'JV', status: 'posted', number: 'JV-1', voidOf: 'si2' },
    { id: 'sr1', type: 'SR', status: 'posted', number: 'SR-1' },
  ];
  const e = (docId, date, d, c) => ({ account: '1200', partyId: 'c1', docId, date, debitC: d, creditC: c });
  const entries = [e('si1', '2026-01-05', 10000, 0), e('si2', '2026-01-06', 5000, 0), e('jv1', '2026-02-01', 0, 5000), e('sr1', '2026-02-02', 0, 2000)];
  const plain = statement(entries, docs, 'c1', 'customer', { from: '2026-01-01', to: '2026-12-31' });
  assert.deepEqual(plain.rows.map((r) => r.docId), ['si1', 'sr1']);
  assert.equal(plain.closing, 8000); assert.equal(plain.opening, 0);
  const all = statement(entries, docs, 'c1', 'customer', { from: '2026-01-01', to: '2026-12-31', voided: true });
  assert.deepEqual(all.rows.map((r) => [r.docId, r.voided]), [['si1', false], ['si2', true], ['jv1', true], ['sr1', false]]);
  assert.equal(all.closing, 8000);
});

test('frozen items: manual, automatic at zero available, held by saved outgoing drafts only', async () => {
  const { heldByDrafts, frozenKind } = await import('../js/core.js');
  const docs = [
    { id: 'a', type: 'SI', status: 'draft', lines: [{ itemId: 'x', qty: 30, bonus: 6 }, { itemId: 'y', qty: 5 }] },
    { id: 'b', type: 'SI', status: 'draft', lines: [{ itemId: 'x', qty: 10 }] },
    { id: 'c', type: 'SI', status: 'posted', lines: [{ itemId: 'x', qty: 99 }] },      // posted: already in the stock
    { id: 'd', type: 'SI', status: 'cancelled', lines: [{ itemId: 'x', qty: 99 }] },
    { id: 'e', type: 'PI', status: 'draft', lines: [{ itemId: 'x', qty: 500 }] },      // a saved purchase holds nothing
    { id: 'f', type: 'PR', status: 'draft', lines: [{ itemId: 'y', qty: 2 }] },        // a saved purchase return does
    { id: 'g', type: 'RV', status: 'draft', amount: 5 },
  ];
  assert.deepEqual(heldByDrafts(docs), { x: 46, y: 7 });
  assert.deepEqual(heldByDrafts(docs, 'a'), { x: 10, y: 2 });
  assert.equal(frozenKind({ id: 'x' }, 46, 46), 'auto');
  assert.equal(frozenKind({ id: 'x' }, 47, 46), '');
  assert.equal(frozenKind({ id: 'x' }, 0, 0), 'auto');
  assert.equal(frozenKind({ id: 'x' }, -3, 0), 'auto');
  assert.equal(frozenKind({ id: 'x', frozen: true }, 1000, 0), 'manual');
  assert.equal(frozenKind({ id: 'x', frozen: false }, 1000, 0), '');
  assert.equal(frozenKind(null, 5, 0), '');
});

test('moving average: the stock value is always the inventory account, and selling below zero is corrected by the purchase that covers it', async () => {
  const { buildPosting, reverse, costState, avgCostC, stockOnHand, isBalanced } = await import('../js/core.js');
  const settings = { vatRate: 0, pricesIncludeVat: true, roundTotals: false };
  const items = { a: { id: 'a', buyPrice: 8 } };
  const led = []; let moves = [];
  const post = (doc) => { const p = buildPosting(doc, { moves, items, settings }); assert.ok(isBalanced(p.entries)); led.push(...p.entries); moves = [...moves, ...p.moves]; return p; };
  const acct = (a) => led.filter((e) => e.account === a).reduce((s, e) => s + e.debitC - e.creditC, 0);
  post({ type: 'PI', partyId: 's', lines: [{ itemId: 'a', qty: 100, price: 8 }] });
  post({ type: 'SI', partyId: 'c', lines: [{ itemId: 'a', qty: 150, price: 12 }] });
  assert.equal(acct('5100'), 120000);                       // all 150 at 8.00, 50 of them provisional
  assert.deepEqual([stockOnHand(moves).a.qty, costState(moves).a.valueC, acct('1300')], [-50, -40000, -40000]);
  const buy = post({ type: 'PI', partyId: 's', lines: [{ itemId: 'a', qty: 200, price: 9 }] });
  assert.equal(buy.moves[0].adjC, 5000);                    // 50 units really cost 9.00, not 8.00
  assert.equal(acct('5100'), 125000);                       // 100 x 8 + 50 x 9
  assert.deepEqual([stockOnHand(moves).a.qty, costState(moves).a.valueC, acct('1300')], [150, 135000, 135000]);   // 150 x 9.00
  assert.equal(avgCostC(moves, 'a'), 900);
  // voiding that purchase puts everything back, the correction included
  const rev = reverse(buy); led.push(...rev.entries); moves = [...moves, ...rev.moves];
  assert.deepEqual([stockOnHand(moves).a.qty, costState(moves).a.valueC, acct('1300'), acct('5100')], [-50, -40000, -40000, 120000]);
  // a purchase that covers only part corrects only that part
  const part = post({ type: 'PI', partyId: 's', lines: [{ itemId: 'a', qty: 20, price: 9 }] });
  assert.equal(part.moves[0].adjC, 2000);
  assert.deepEqual([stockOnHand(moves).a.qty, costState(moves).a.valueC, acct('1300')], [-30, -24000, -24000]);   // still 30 short at 8.00
  post({ type: 'PI', partyId: 's', lines: [{ itemId: 'a', qty: 30, price: 10 }] });
  assert.deepEqual([stockOnHand(moves).a.qty, costState(moves).a.valueC, acct('1300')], [0, 0, 0]);
  assert.equal(acct('5100'), 100 * 800 + 20 * 900 + 30 * 1000);   // every unit sold at what it really cost
});

test('moving average: random books stay exact to the cent', async () => {
  const { buildPosting, reverse, costState, stockOnHand, isBalanced } = await import('../js/core.js');
  let seed = 20261129; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let round = 0; round < 40; round++) {
    const settings = { vatRate: [0, 16][rnd(2)], pricesIncludeVat: !!rnd(2), roundTotals: !!rnd(2) };
    const ids = ['a', 'b', 'c']; const items = Object.fromEntries(ids.map((id) => [id, { id, buyPrice: 5 + rnd(20) }]));
    const led = []; let moves = []; const posted = [];
    for (let n = 0; n < 60; n++) {
      const k = rnd(10);
      if (k === 9 && posted.length) { const p = posted.splice(rnd(posted.length), 1)[0]; const r = reverse(p); led.push(...r.entries); moves = [...moves, ...r.moves]; continue; }
      const type = k < 3 ? 'PI' : k < 7 ? 'SI' : k === 7 ? 'SR' : 'PR';
      const lines = Array.from({ length: 1 + rnd(3) }, () => ({ itemId: ids[rnd(3)], qty: 1 + rnd(120), bonus: rnd(4) ? 0 : rnd(10), price: (300 + rnd(2500)) / 100, disc: rnd(3) ? 0 : rnd(15) }));
      const p = buildPosting({ type, partyId: 'p', lines, invoiceDiscount: rnd(4) ? 0 : rnd(10) }, { moves, items, settings });
      assert.ok(isBalanced(p.entries), 'balanced');
      led.push(...p.entries); moves = [...moves, ...p.moves]; posted.push(p);
      const inv = led.filter((e) => e.account === '1300').reduce((s, e) => s + e.debitC - e.creditC, 0);
      const st = costState(moves);
      assert.equal(Object.values(st).reduce((s, x) => s + x.valueC, 0), inv, `stock value is the inventory account (round ${round}, step ${n}, ${type})`);
      const oh = stockOnHand(moves);
      for (const id of ids) if (st[id]) assert.equal(st[id].qty, oh[id].qty);
    }
  }
});

test('stock cover: what a document needs against the posted stock, and the admin approval for selling below zero', async () => {
  const { unitsOut, stockShortage, negApprovalCovers, negApprovalStale } = await import('../js/core.js');
  const doc = { id: 'd', type: 'SI', status: 'draft', lines: [{ itemId: 'x', qty: 100, bonus: 20 }, { itemId: 'x', qty: 30 }, { itemId: 'y', qty: 5 }, { itemId: 'z', qty: 0 }] };
  assert.deepEqual(unitsOut(doc), { x: 150, y: 5 });
  assert.deepEqual(unitsOut({ ...doc, type: 'PI' }), {});                    // what comes in needs no cover
  const oh = { x: { qty: 100 }, y: { qty: 5 } };
  assert.deepEqual(stockShortage(doc, oh), [{ itemId: 'x', want: 150, have: 100, short: 50 }]);
  assert.deepEqual(stockShortage(doc, oh, { y: 2 }).map((s) => s.itemId), ['x', 'y']);   // other saved invoices hold 2 of y
  assert.deepEqual(stockShortage(doc, { x: { qty: -10 } })[0], { itemId: 'x', want: 150, have: -10, short: 150 });
  assert.equal(negApprovalCovers(doc, stockShortage(doc, oh)), false);
  const ok = { ...doc, negOk: { units: { x: 150 }, by: 'admin', reason: 'purchase on the way' } };
  assert.equal(negApprovalCovers(ok, stockShortage(ok, oh)), true);
  assert.equal(negApprovalStale(ok), false);
  const changed = { ...ok, lines: [{ itemId: 'x', qty: 151 }] };
  assert.equal(negApprovalStale(changed), true);
  assert.equal(negApprovalCovers(changed, stockShortage(changed, oh)), false);
  assert.equal(negApprovalCovers(ok, stockShortage(ok, { x: { qty: 100 } }).concat({ itemId: 'y', want: 5, have: 0, short: 5 })), false);   // a new shortage is not covered
});

test('item search as you type: code first, Arabic folded, any word order', async () => {
  const { searchItems, foldText } = await import('../js/core.js');
  const I = [{ code: '1026', name: 'Coldatrexy Cold & Flu — 30 Tablets' }, { code: '1032', name: 'Disprelone-D 20 mg' }, { code: '1103', name: 'Telfast 30 mg/5 mL' },
    { code: '2001', name: 'أموكسيل 500' }, { code: '2002', name: 'شراب الكحة للأطفال' }, { code: '10', name: 'Tiny code' }];
  const s = (q) => searchItems(I, q).map((i) => i.code);
  assert.deepEqual(s('1032'), ['1032']);
  assert.equal(s('10')[0], '10', 'the exact code comes first');
  assert.deepEqual(s('10').slice(1, 3), ['1026', '1032'], 'then the codes that start with it');
  assert.deepEqual(s('30 cold'), ['1026'], 'words in any order');
  assert.deepEqual(s('اموكسيل'), ['2001'], 'hamza folded');
  assert.deepEqual(s('الاطفال'), ['2002']);
  assert.deepEqual(s('٢٠٠١'), ['2001'], 'Arabic digits');
  assert.deepEqual(s('nothing here'), []);
  assert.equal(searchItems(I, ''). length, 0);
  assert.equal(foldText('صيدليّة إبرة'), 'صيدليه ابره');
});
