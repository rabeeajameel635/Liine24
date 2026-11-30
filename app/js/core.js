// Ledger core: pure functions, no storage, no DOM. Tested in test/core.test.mjs.
// Rules locked in projects/accounting-system/README.md:
//  - posted documents never change; corrections are reversals
//  - numbers are given at posting, per series, without gaps
//  - balances and stock are always derived from ledger entries and stock moves

export const SCHEMA_VERSION = 1;

export const ACCOUNTS = {
  '1100': { name: 'Cash box', type: 'asset' },
  '1110': { name: 'Bank', type: 'asset' },
  '1120': { name: 'Cheques on hand', type: 'asset' },
  '1200': { name: 'Accounts receivable', type: 'asset' },
  '1300': { name: 'Inventory', type: 'asset' },
  '2100': { name: 'Accounts payable', type: 'liability' },
  '2200': { name: 'VAT', type: 'liability' },
  '3100': { name: 'Opening balances / equity', type: 'equity' },
  '4100': { name: 'Sales', type: 'income' },
  '4110': { name: 'Sales returns', type: 'income' },
  '4120': { name: 'Sales discounts (credit notes)', type: 'income' },
  '4200': { name: 'Other income (debit notes)', type: 'income' },
  '5100': { name: 'Cost of goods sold', type: 'expense' },
  '1250': { name: 'Employee advances', type: 'asset' },
  '1400': { name: 'Company assets', type: 'asset' },
  '5200': { name: 'Expenses and salaries', type: 'expense' },
};
// The keys above are the fixed internal link every posting uses; they never change.
// What people see is their own account code (Rabee's chart, Nov 2026), editable in Accounts setup.
export const DEFAULT_ACCOUNT_CODES = {
  '1100': '100', '1110': '101', '5200': '102', '4100': '103', '1400': '104',
  '1200': '1300', '2100': '2300', '1250': '3300',
  '1120': '105', '1300': '106', '2200': '2400', '3100': '3100', '4110': '4110', '4120': '4120', '4200': '4200', '5100': '5100',
};
// codes must be filled in, digits only, and unique
export function checkAccountCodes(codes) {
  const errors = []; const seen = {};
  for (const k of Object.keys(ACCOUNTS)) {
    const c = String(codes[k] ?? '').trim();
    if (!/^\d{1,8}$/.test(c)) { errors.push(`${ACCOUNTS[k].name}: code must be digits`); continue; }
    if (seen[c]) errors.push(`${c} is used twice (${seen[c]} and ${ACCOUNTS[k].name})`); else seen[c] = ACCOUNTS[k].name;
  }
  return errors;
}

export const CASH_ACCOUNTS = ['1100', '1110', '1120'];

export const DOC_TYPES = {
  SI: { name: 'Sales invoice', party: 'customer', lines: true, stock: -1 },
  SR: { name: 'Sales return', party: 'customer', lines: true, stock: +1 },
  PI: { name: 'Purchase invoice', party: 'supplier', lines: true, stock: +1 },
  PR: { name: 'Purchase return', party: 'supplier', lines: true, stock: -1 },
  RV: { name: 'Receipt voucher', party: 'customer', lines: false },
  PV: { name: 'Payment voucher', party: 'supplier', lines: false },
  CN: { name: 'Credit note', party: 'customer', lines: false },
  DN: { name: 'Debit note', party: 'customer', lines: false },
  OB: { name: 'Opening balance', party: 'any', lines: false },
  OS: { name: 'Opening stock', party: 'none', lines: true, stock: +1 },
  // journal voucher (Rabee, Nov 2026): every void is posted as its own numbered journal voucher that reverses
  // the voided document; the voucher and the voided document stay out of statements unless asked for
  JV: { name: 'Journal voucher', party: 'none', lines: false },
};

export const REGIONS = { gaza: 'Gaza', middle: 'Middle Area', south: 'South' };
// Regions directory (Rabee, Nov 2026): each region has a two-digit code; customers carry the region key,
// so renaming or recoding a region never touches a customer or a number.
export const DEFAULT_REGIONS = [
  { key: 'gaza', code: '01', name: 'Gaza and North' },
  { key: 'middle', code: '02', name: 'Middle Area' },
  { key: 'south', code: '03', name: 'South' },
];
export function checkRegions(list) {
  const errors = []; const seen = {};
  for (const r of list) {
    if (!/^\d{2}$/.test(String(r.code || ''))) errors.push(`${r.name || r.key}: region code must be two digits`);
    else if (seen[r.code]) errors.push(`Region code ${r.code} is used twice`); else seen[r.code] = 1;
    if (!String(r.name || '').trim()) errors.push(`Region ${r.code || r.key}: name is required`);
  }
  return errors;
}
export const CUSTOMER_TYPES = {
  pharmacy: 'Pharmacy', warehouse: 'Medical warehouse', cosmetics: 'Medical cosmetics center', other: 'Other',
};
export const PAY_METHODS = { cash: 'Cash', cheque: 'Cheque', transfer: 'Bank transfer', wallet: 'Wallet app' };

// Money is kept in agorot (integer) internally to avoid float drift.
export const toCents = (x) => Math.round((Number(x) || 0) * 100);
export const fromCents = (c) => c / 100;
export const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100;

export function fmt(x, digits = 2) {
  const n = Number(x) || 0;
  return n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

// ---------- totals ----------
// lines: [{ qty, bonus, price, disc }]  disc = percent on the line
// pricesIncludeVat: prices on lines already include VAT (Gaza pharma default)
// Rounding rule (Rabee, Nov 2026): price and line amount to one decimal; the grand total to the
// nearest shekel, with exactly half going down (300.5 → 300, 300.6 → 301). VAT and net are taken
// from the rounded total, so the entry stays balanced and needs no rounding account.
export const round1 = (x) => Math.round(Math.round((Number(x) || 0) * 1000) / 100) / 10;
export const roundShekelHalfDown = (c) => { const r = ((c % 100) + 100) % 100; return r > 50 ? c - r + 100 : c - r; };
// the totals options a document uses: posted documents keep the rule they were posted with
export function docTotalsOpts(doc, settings = {}) {
  const snap = doc.settingsAtPost;
  const src = snap || settings;
  const roundTotals = doc.type !== 'OS' && !!DOC_TYPES[doc.type]?.lines && (snap ? !!snap.roundTotals : (settings.roundTotals ?? true));
  return { vatRate: src.vatRate ?? 16, pricesIncludeVat: src.pricesIncludeVat ?? true, invoiceDiscount: doc.invoiceDiscount || 0, roundTotals };
}

// A name with movements may only get a spelling fix (Rabee, Nov 2026): a few letters, not a new name.
export function isSpellingFix(a, b) {
  const n = (x) => String(x || '').trim().replace(/\s+/g, ' ').toLowerCase();
  a = n(a); b = n(b); if (a === b) return true; if (!a || !b) return false;
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return d[b.length] <= Math.max(2, Math.floor(Math.max(a.length, b.length) * 0.2));
}

export function computeTotals(lines, { vatRate = 16, pricesIncludeVat = true, invoiceDiscount = 0, roundTotals = false } = {}) {
  const out = lines.map((l) => {
    const qty = Number(l.qty) || 0;
    const price = Number(l.price) || 0;
    const disc = Math.min(100, Math.max(0, Number(l.disc) || 0));
    const v = qty * price * (1 - disc / 100);
    const amountC = roundTotals ? Math.round(Math.round(v * 1000) / 100) * 10 : Math.round(v * 100);
    return { ...l, amountC };
  });
  const subtotalC = out.reduce((s, l) => s + l.amountC, 0);
  const discC = Math.min(subtotalC, Math.max(0, toCents(invoiceDiscount)));
  const grossC = subtotalC - discC;
  const r = (Number(vatRate) || 0) / 100;
  let netC, vatC, totalC, roundC = 0;
  if (pricesIncludeVat) {
    totalC = roundTotals ? roundShekelHalfDown(grossC) : grossC;
    roundC = totalC - grossC;
    vatC = Math.round((totalC * r) / (1 + r));
    netC = totalC - vatC;
  } else {
    netC = grossC;
    vatC = Math.round(netC * r);
    totalC = netC + vatC;
    if (roundTotals) { const t = roundShekelHalfDown(totalC); roundC = t - totalC; netC += roundC; totalC = t; }
  }
  // net value of each line after invoice discount and VAT, used for stock cost on purchases
  const factor = subtotalC ? netC / subtotalC : 0;
  out.forEach((l) => { l.netC = Math.round(l.amountC * factor); });
  const qtyTotal = out.reduce((s, l) => s + (Number(l.qty) || 0), 0);
  const bonusTotal = out.reduce((s, l) => s + (Number(l.bonus) || 0), 0);
  return { lines: out, subtotalC, discC, grossC, roundC, netC, vatC, totalC, qtyTotal, bonusTotal };
}

// ---------- cost: perpetual moving average ----------
// Every stock move changes the value of the item's stock by dvC (cents, signed): what comes in adds what the
// inventory account received for it, what goes out takes its cost with it. So for every item
//   value on hand = sum of dvC      and      average cost = value on hand / quantity on hand,
// and the sum over all items is the balance of the inventory account, to the cent.
// Moves are read in the order they were posted.
// Moves posted before Nov 29 2026 carry no dvC: what came in is worth its valueC, what went out is costed here
// at the average of that moment (which is what was posted for it).
const unitOf = (s, fallbackC = 0) => (s.qty > 0 && s.valueC > 0 ? s.valueC / s.qty
  : s.qty < 0 && s.valueC < 0 ? s.valueC / s.qty        // below zero: the provisional cost the missing units went out at
    : s.lastC || fallbackC);
// the cost of taking `units` out: the average, and the last units take whatever value is left (no cent stays behind)
const issueCostC = (s, units, fallbackC = 0) => (s.qty > 0 && units === s.qty && s.valueC > 0 ? s.valueC : Math.round(unitOf(s, fallbackC) * units));
const applyMove = (s, qty, dvC) => { s.qty += qty; s.valueC += dvC; if (s.qty > 0 && s.valueC > 0) s.lastC = s.valueC / s.qty; };
export function costState(moves, onlyItem = null) {
  const st = {};
  for (const m of moves) {
    if (onlyItem && m.itemId !== onlyItem) continue;
    const s = (st[m.itemId] ||= { qty: 0, valueC: 0, lastC: 0 });
    let dv = m.dvC;
    if (dv === undefined) {
      const inbound = m.reversal ? m.qty < 0 : m.qty > 0;          // a receipt, or the void of one
      dv = inbound ? (m.valueC || 0) : (m.qty < 0 ? -issueCostC(s, -m.qty) : Math.round(unitOf(s) * m.qty));
    }
    if (m.qty > 0 && s.qty <= 0 && dv > 0) s.lastC = dv / m.qty;
    applyMove(s, m.qty, dv);
  }
  return st;
}
// average cost per unit, in cents (not rounded)
export function avgCostC(moves, itemId, fallbackC = 0) {
  const s = costState(moves, itemId)[itemId];
  return s ? unitOf(s, fallbackC) : fallbackC;
}

// ---------- stock cover (Rabee, Nov 29 2026) ----------
// A sale or a purchase return is posted only when the posted stock covers it. Selling below zero is an exception
// the admin approves for one document and its exact quantities; the approval is void the moment a quantity changes.
export function unitsOut(doc) {
  const u = {};
  if (!((DOC_TYPES[doc?.type]?.stock || 0) < 0)) return u;
  for (const l of doc.lines || []) if (l.itemId) u[l.itemId] = (u[l.itemId] || 0) + (Number(l.qty) || 0) + (Number(l.bonus) || 0);
  for (const k of Object.keys(u)) if (!u[k]) delete u[k];
  return u;
}
// onHand: stockOnHand(moves). heldByOthers: heldByDrafts(docs, doc.id), or nothing for the posting test.
// Returns the items the document cannot be given in full: [{ itemId, want, have, short }]
export function stockShortage(doc, onHand = {}, heldByOthers = {}) {
  const out = [];
  for (const [itemId, want] of Object.entries(unitsOut(doc))) {
    const have = (onHand[itemId]?.qty || 0) - (heldByOthers[itemId] || 0);
    if (want > have) out.push({ itemId, want, have, short: want - Math.max(have, 0) });
  }
  return out;
}
export function negApprovalCovers(doc, shortage) {
  const ok = doc?.negOk?.units;
  return !!ok && shortage.every((x) => ok[x.itemId] === x.want);
}
// an approval stays only while every quantity it was given for is unchanged
export function negApprovalStale(doc) {
  if (!doc?.negOk?.units) return false;
  const u = unitsOut(doc);
  return Object.entries(doc.negOk.units).some(([id, n]) => (u[id] || 0) !== n);
}

// ---------- posting ----------
// Returns { entries, moves } for a document. Entries: { account, debitC, creditC, partyId }
export function buildPosting(doc, { moves = [], items = {}, settings = {} } = {}) {
  const t = DOC_TYPES[doc.type];
  if (!t) throw new Error('Unknown document type ' + doc.type);
  const entries = [];
  const sm = [];
  const E = (account, debitC, creditC, partyId = null) => {
    if (!debitC && !creditC) return;
    entries.push({ account, debitC: debitC || 0, creditC: creditC || 0, partyId });
  };
  const p = doc.partyId || null;

  if (t.lines) {
    const tot = computeTotals(doc.lines, docTotalsOpts(doc, settings));
    const r = (settings.vatRate ?? 16) / 100;
    let costC = 0;
    const cs = costState(moves);
    const stOf = (id) => (cs[id] ||= { qty: 0, valueC: 0, lastC: 0 });
    for (const l of tot.lines) {
      if (!l.itemId) continue;
      const units = (Number(l.qty) || 0) + (Number(l.bonus) || 0);
      if (!units) continue;
      const item = items[l.itemId] || {};
      const fallback = toCents(item.buyPrice || 0) / ((settings.pricesIncludeVat ?? true) ? 1 + r : 1);
      if (doc.type === 'PI' || doc.type === 'OS') {
        sm.push({ itemId: l.itemId, qty: units, valueC: l.netC, bonus: Number(l.bonus) || 0, batch: l.batch || '', expiry: l.expiry || '' });
      } else {
        const s = stOf(l.itemId), sign = t.stock;
        // what goes out leaves at the average (the last units take all the value left); a return comes back at the average
        const vC = sign < 0 ? issueCostC(s, units, fallback) : Math.round(unitOf(s, fallback) * units);
        costC += vC;
        const dvC = doc.type === 'PR' ? -l.netC : sign * vC;      // a purchase return leaves at the price on the return
        sm.push({ itemId: l.itemId, qty: sign * units, valueC: sign > 0 ? vC : 0, dvC, bonus: Number(l.bonus) || 0, batch: l.batch || '', expiry: l.expiry || '' });
        if (doc.type !== 'PR') applyMove(s, sign * units, dvC);
      }
    }
    // cost corrections that go with this document: debit (+) or credit (-) to cost of goods sold, against inventory
    let adjC = 0;
    // stock that comes in carries exactly what the inventory account receives: the invoice discount and
    // the rounding are spread over the lines by value (the last cent goes to the biggest line)
    if (doc.type === 'PI' || doc.type === 'OS') {
      const inC = sm.reduce((x, m) => x + m.valueC, 0), want = tot.netC;
      if (inC && inC !== want) {
        let left = want;
        sm.forEach((m) => { m.valueC = Math.round(m.valueC * want / inC); left -= m.valueC; });
        if (left) sm.reduce((big, m) => (m.valueC > big.valueC ? m : big), sm[0]).valueC += left;
      }
      // Stock that was sold below zero went out at a provisional cost. The units of this receipt that cover it
      // now have a real cost: the difference is posted to cost of goods sold, so the value left in stock is
      // exactly the units left at what they cost.
      for (const m of sm) {
        const s = stOf(m.itemId);
        let a = 0;
        if (s.qty < 0 && m.qty > 0) {
          const covered = Math.min(-s.qty, m.qty);
          const prov = covered === -s.qty ? -s.valueC : Math.round(unitOf(s) * covered);     // what those units were costed at
          a = Math.round(m.valueC * covered / m.qty) - prov;
        }
        if (a) m.adjC = a;
        m.dvC = m.valueC - a; adjC += a;
        if (m.qty > 0 && s.qty + m.qty <= 0) s.lastC = m.valueC / m.qty;
        applyMove(s, m.qty, m.dvC);
      }
    }
    if (doc.type === 'PR') {
      // spread the return's net over its lines the same way, then: a return that empties the item leaves no value behind
      const outC = sm.reduce((x, m) => x - m.dvC, 0), want = tot.netC;
      if (outC && outC !== want) {
        let left = want;
        sm.forEach((m) => { m.dvC = -Math.round(-m.dvC * want / outC); left += m.dvC; });
        if (left) sm.reduce((big, m) => (m.dvC < big.dvC ? m : big), sm[0]).dvC -= left;
      }
      for (const m of sm) {
        const s = stOf(m.itemId);
        applyMove(s, m.qty, m.dvC);
        if (s.qty === 0 && s.valueC !== 0) { const a = s.valueC; m.adjC = (m.adjC || 0) + a; m.dvC -= a; adjC += a; s.valueC = 0; }
      }
    }
    const adjust = () => { if (adjC > 0) { E('5100', adjC, 0); E('1300', 0, adjC); } else if (adjC < 0) { E('1300', -adjC, 0); E('5100', 0, -adjC); } };
    if (doc.type === 'SI') {
      E('1200', tot.totalC, 0, p); E('4100', 0, tot.netC); E('2200', 0, tot.vatC);
      E('5100', costC, 0); E('1300', 0, costC);
    } else if (doc.type === 'SR') {
      E('4110', tot.netC, 0); E('2200', tot.vatC, 0); E('1200', 0, tot.totalC, p);
      E('1300', costC, 0); E('5100', 0, costC);
    } else if (doc.type === 'PI') {
      E('1300', tot.netC, 0); E('2200', tot.vatC, 0); E('2100', 0, tot.totalC, p); adjust();
    } else if (doc.type === 'PR') {
      // purchase returns leave at the price on the return, VAT reclaimed back
      E('2100', tot.totalC, 0, p); E('1300', 0, tot.netC); E('2200', 0, tot.vatC);
      // the moves of a return carry no receipt value; what left the stock value is in dvC and follows the credit
      sm.forEach((m) => { m.valueC = 0; }); adjust();
    } else if (doc.type === 'OS') {
      E('1300', tot.netC, 0); E('3100', 0, tot.netC); adjust();
    }
    return { entries, moves: sm, totals: tot };
  }

  const a = toCents(doc.amount);
  if (a <= 0) throw new Error('Amount must be greater than zero');
  const cash = CASH_ACCOUNTS.includes(doc.cashAccount) ? doc.cashAccount : '1100';
  if (doc.type === 'RV') { E(cash, a, 0); E('1200', 0, a, p); }
  else if (doc.type === 'PV') { E('2100', a, 0, p); E(cash, 0, a); }
  else if (doc.type === 'CN') { E('4120', a, 0); E('1200', 0, a, p); }
  else if (doc.type === 'DN') { E('1200', a, 0, p); E('4200', 0, a); }
  else if (doc.type === 'OB') {
    // positive = they owe us (customer) / we owe them (supplier)
    if (doc.partyKind === 'supplier') { E('3100', a, 0); E('2100', 0, a, p); }
    else { E('1200', a, 0, p); E('3100', 0, a); }
  }
  return { entries, moves: sm, totals: { totalC: a } };
}

export function reverse(posting) {
  return {
    entries: posting.entries.map((e) => ({ ...e, debitC: e.creditC, creditC: e.debitC, reversal: true })),
    moves: posting.moves.map((m) => ({ ...m, qty: -m.qty, valueC: -m.valueC, ...(m.dvC !== undefined ? { dvC: -m.dvC } : {}), ...(m.adjC ? { adjC: -m.adjC } : {}), reversal: true })),
  };
}

export function isBalanced(entries) {
  const d = entries.reduce((s, e) => s + e.debitC, 0);
  const c = entries.reduce((s, e) => s + e.creditC, 0);
  return d === c;
}

// ---------- numbering ----------
export function seriesKey(type, date, branch = '') {
  const yy = String(new Date(date || Date.now()).getFullYear()).slice(-2);
  return [type, branch, yy].filter(Boolean).join('-');
}
export function formatNumber(series, n) {
  return `${series}-${String(n).padStart(6, '0')}`;
}
// items and parties get plain numbers: 1001, 1002, ... (codes typed by the user are kept as they are)
export function nextNumericCode(existing, start = 1001) {
  let max = start - 1;
  for (const c of existing) if (/^\d+$/.test(String(c))) max = Math.max(max, Number(c));
  return String(max + 1);
}
export function nextPartyCode(prefix, existing) {
  let max = 0;
  for (const c of existing) {
    const m = String(c || '').match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${String(max + 1).padStart(4, '0')}`;
}

// ---------- reports ----------
export function trialBalance(entries) {
  const acc = {};
  for (const e of entries) {
    const a = (acc[e.account] ||= { account: e.account, debitC: 0, creditC: 0 });
    a.debitC += e.debitC; a.creditC += e.creditC;
  }
  const rows = Object.values(acc).sort((x, y) => x.account.localeCompare(y.account)).map((a) => {
    const bal = a.debitC - a.creditC;
    return { ...a, name: ACCOUNTS[a.account]?.name || a.account, balDebitC: bal > 0 ? bal : 0, balCreditC: bal < 0 ? -bal : 0 };
  });
  const tot = rows.reduce((s, r) => ({ d: s.d + r.balDebitC, c: s.c + r.balCreditC }), { d: 0, c: 0 });
  return { rows, totalDebitC: tot.d, totalCreditC: tot.c, balanced: tot.d === tot.c };
}

// statement for one party on AR (customer) or AP (supplier)
// Saved (draft) documents as they would hit the party's account, for a statement "including saved".
// Nothing is written: these rows exist only on screen, marked saved, after the posted rows of their day.
export function draftEntries(docs, settings = {}, { partyId = null, except = null } = {}) {
  const out = [];
  for (const d of docs) {
    if (d.status !== 'draft' || !d.partyId || d.id === except || (partyId && d.partyId !== partyId)) continue;
    let posting;
    try { posting = buildPosting(d, { settings }); } catch { continue; }
    const mine = posting.entries.filter((e) => e.partyId);
    for (const e of mine) out.push({ ...e, docId: d.id, date: d.date, number: '', type: d.type, draft: true, seq: 1e15 });
    // a saved document with nothing to post yet (no quantity, no amount) still shows, at zero, so it can be opened
    const side = DOC_TYPES[d.type]?.party;
    if (!mine.length && (side === 'customer' || side === 'supplier')) out.push({ account: side === 'supplier' ? '2100' : '1200', debitC: 0, creditC: 0, partyId: d.partyId, docId: d.id, date: d.date, number: '', type: d.type, draft: true, seq: 1e15 });
  }
  return out;
}

// A voided document and the journal voucher that reverses it cancel each other out: by default neither shows
// in a statement (a return or a credit note does show). voided: true brings both in, each marked as voided.
export const isVoidRow = (doc) => !!doc && (doc.status === 'voided' || (doc.type === 'JV' && !!doc.voidOf));
export function statement(entries, docs, partyId, kind = 'customer', { from, to, voided = false } = {}) {
  const account = kind === 'supplier' ? '2100' : '1200';
  const byDoc = new Map(docs.map((d) => [d.id, d]));
  const rows = entries
    .filter((e) => e.account === account && e.partyId === partyId)
    .map((e) => { const doc = byDoc.get(e.docId); return { ...e, doc, voided: isVoidRow(doc) }; })
    .filter((r) => voided || !r.voided)
    .sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.seq ?? 0) - (b.seq ?? 0));
  let bal = 0, opening = 0;
  const out = [];
  for (const r of rows) {
    const delta = kind === 'supplier' ? r.creditC - r.debitC : r.debitC - r.creditC;
    if (from && r.date < from) { opening += delta; bal += delta; continue; }
    if (to && r.date > to) continue;
    bal += delta;
    out.push({ ...r, balanceC: bal });
  }
  return { opening, rows: out, closing: bal };
}

export function stockOnHand(moves) {
  // a reversal undoes its original: it reduces the same in/out bucket instead of adding to the opposite one
  const q = {};
  for (const m of moves) {
    const s = (q[m.itemId] ||= { qty: 0, in: 0, out: 0, bonusIn: 0, bonusOut: 0 });
    s.qty += m.qty;
    const b = m.bonus || 0;
    if (!m.reversal) {
      if (m.qty > 0) { s.in += m.qty; s.bonusIn += b; } else { s.out += -m.qty; s.bonusOut += b; }
    } else if (m.qty > 0) { s.out -= m.qty; s.bonusOut -= b; }
    else { s.in -= -m.qty; s.bonusIn -= b; }
  }
  return q;
}

// Frozen items (Rabee, Nov 2026). An item with nothing left to sell is frozen: no new sales invoice takes it and
// it stays off the lists given to pharmacies and salesmen, but it keeps every report, and purchases and returns
// still take it (that is what brings it back).
//   manual: the admin froze it (item.frozen), whatever the stock; only the admin unfreezes it
//   auto:   posted stock minus what saved (unposted) outgoing documents already hold is zero or less;
//           it is worked out, never stored, so it lifts by itself when stock arrives
export function heldByDrafts(docs, exceptId = null) {
  const h = {};
  for (const d of docs) {
    if (d.status !== 'draft' || d.id === exceptId || !((DOC_TYPES[d.type]?.stock || 0) < 0)) continue;
    for (const l of d.lines || []) if (l.itemId) h[l.itemId] = (h[l.itemId] || 0) + (Number(l.qty) || 0) + (Number(l.bonus) || 0);
  }
  return h;
}
export function frozenKind(item, onHandQty = 0, heldQty = 0) {
  if (!item) return '';
  if (item.frozen === true) return 'manual';
  return (Number(onHandQty) || 0) - (Number(heldQty) || 0) <= 0 ? 'auto' : '';
}

// gaps inside every series; numbers must run 1..n without holes
export function sequenceGaps(docs) {
  const bySeries = {};
  for (const d of docs) if (d.number) (bySeries[d.series] ||= []).push(d.seqNo);
  const gaps = [];
  for (const [s, ns] of Object.entries(bySeries)) {
    ns.sort((a, b) => a - b);
    for (let i = 0; i < ns.length; i++) if (ns[i] !== i + 1) { gaps.push({ series: s, expected: i + 1, found: ns[i] }); break; }
  }
  return gaps;
}

// ---------- item search as you type (Nov 30 2026) ----------
// Arabic letters folded (أ إ آ ٱ → ا, ة → ه, ى ئ → ي, ؤ → و, no harakat or tatweel), Arabic digits read as digits,
// any punctuation is a space. Every word typed must be found, in any order, in the code or the name.
// Rank: the code exactly, the code's start, the name's start, a word's start, inside a word.
export const foldText = (s) => String(s ?? '').toLowerCase()
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6F0))
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/[\u064B-\u065F\u0670ـ]/g, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function searchItems(items, query, limit = 8) {
  const q = foldText(query); if (!q) return [];
  const toks = q.split(' ');
  const hits = [];
  for (const it of items) {
    const code = foldText(it.code), name = foldText(it.name), words = name.split(' ');
    let score = code === q ? 1000 : code.startsWith(q) ? 800 : name.startsWith(q) ? 400 : 0;
    let ok = true;
    for (const t of toks) {
      if (code.startsWith(t)) score += 50;
      else if (words[0].startsWith(t)) score += 40;
      else if (words.some((w) => w.startsWith(t))) score += 30;
      else if (name.includes(t)) score += 10;
      // «الأطفال» still finds «للأطفال» / «بالأطفال»: the article dropped
      else if (t.length > 4 && t.startsWith('ال') && name.includes(t.slice(2))) score += 8;
      else { ok = false; break; }
    }
    if (ok) hits.push({ it, score });
  }
  hits.sort((a, b) => b.score - a.score || String(a.it.code).localeCompare(String(b.it.code), undefined, { numeric: true }));
  return hits.slice(0, limit).map((h) => h.it);
}

// ---------- similar names (for duplicate warnings) ----------
const normAr = (s) => String(s || '').toLowerCase()
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ًٌٍَُِّْ]/g, '')
  .replace(/^(صيدليه|صيدلية|pharmacy)\s*/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
function lev(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
export function similarNames(name, list) {
  const a = normAr(name);
  if (!a) return [];
  return list.filter((x) => {
    const b = normAr(x.name);
    if (!b) return false;
    if (a === b) return true;
    const d = lev(a, b);
    return d <= Math.max(1, Math.floor(Math.min(a.length, b.length) / 5));
  });
}

// ---------- amount in Arabic words (shekel) ----------
const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة',
  'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
function below1000(n) {
  const parts = [];
  const h = Math.floor(n / 100), rest = n % 100;
  if (h) parts.push(HUNDREDS[h]);
  if (rest) {
    if (rest < 20) parts.push(ONES[rest]);
    else {
      const o = rest % 10, t = Math.floor(rest / 10);
      parts.push(o ? `${ONES[o]} و${TENS[t]}` : TENS[t]);
    }
  }
  return parts.join(' و');
}
function scale(n, one, two, few, many) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return `${below1000(n)} ${few}`;
  return `${below1000(n)} ${many}`;
}
export function intToArabic(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'صفر';
  const parts = [];
  const bil = Math.floor(n / 1e9), mil = Math.floor((n % 1e9) / 1e6), th = Math.floor((n % 1e6) / 1e3), rest = n % 1e3;
  if (bil) parts.push(scale(bil, 'مليار', 'ملياران', 'مليارات', 'مليار'));
  if (mil) parts.push(scale(mil, 'مليون', 'مليونان', 'ملايين', 'مليون'));
  if (th) parts.push(scale(th, 'ألف', 'ألفان', 'آلاف', 'ألف'));
  if (rest) parts.push(below1000(rest));
  return parts.join(' و');
}
export function amountInWords(x) {
  const c = Math.round(Math.abs(Number(x) || 0) * 100);
  const sh = Math.floor(c / 100), ag = c % 100;
  let s = `فقط ${intToArabic(sh)} شيكل`;
  if (ag) s += ` و${intToArabic(ag)} أغورة`;
  return s + ' لا غير';
}

// ---------- AI / Excel import validation ----------
// The contract Claude must produce (Rabee: only Claude works on these books, never ChatGPT). See app/AI-IMPORT.md
export function validateImport(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object') return { ok: false, errors: ['Not a JSON object'] };
  const kinds = ['items', 'customers', 'suppliers', 'invoice'];
  if (!kinds.some((k) => k in obj)) errors.push('Expected one of: ' + kinds.join(', '));
  for (const [i, it] of (obj.items || []).entries()) {
    if (!it.name) errors.push(`items[${i}]: name is required`);
    for (const f of ['buyPrice', 'pricePublic', 'pricePharmacist', 'openingQty'])
      if (it[f] != null && isNaN(Number(it[f]))) errors.push(`items[${i}].${f}: must be a number`);
  }
  for (const k of ['customers', 'suppliers'])
    for (const [i, c] of (obj[k] || []).entries()) {
      if (!c.name) errors.push(`${k}[${i}]: name is required`);
      if (c.region && !REGIONS[c.region]) errors.push(`${k}[${i}].region: use gaza, middle or south`);
      if (c.openingBalance != null && isNaN(Number(c.openingBalance))) errors.push(`${k}[${i}].openingBalance: must be a number`);
    }
  if (obj.invoice) {
    const inv = obj.invoice;
    if (!['SI', 'SR', 'PI', 'PR'].includes(inv.type || 'SI')) errors.push('invoice.type must be SI, SR, PI or PR');
    if (!Array.isArray(inv.lines) || !inv.lines.length) errors.push('invoice.lines must be a non-empty array');
    for (const [i, l] of (inv.lines || []).entries()) {
      if (!l.itemCode && !l.itemName) errors.push(`invoice.lines[${i}]: itemCode or itemName required`);
      if (!(Number(l.qty) > 0) && !(Number(l.bonus) > 0)) errors.push(`invoice.lines[${i}]: qty or bonus must be > 0`);
    }
  }
  return { ok: errors.length === 0, errors };
}
