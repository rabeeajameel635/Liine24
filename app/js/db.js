// Local database (IndexedDB). Phase 1 storage; Phase 3 mirrors the same records to the cloud.
// There is intentionally NO delete function in this module. Posted records are append-only.
import { buildPosting, reverse, seriesKey, formatNumber, isBalanced, SCHEMA_VERSION, computeTotals, isSpellingFix, stockOnHand, stockShortage, unitsOut, negApprovalCovers, negApprovalStale } from './core.js';

const DB_NAME = 'ledger-app';
export const STORES = {
  settings: { keyPath: 'key' },
  items: { keyPath: 'id', indexes: ['code'] },
  parties: { keyPath: 'id', indexes: ['kind', 'code'] },
  docs: { keyPath: 'id', indexes: ['type', 'status', 'partyId'] },
  ledger: { keyPath: 'seq', autoIncrement: true, indexes: ['docId', 'partyId', 'account'] },
  stock: { keyPath: 'seq', autoIncrement: true, indexes: ['docId', 'itemId'] },
  seqs: { keyPath: 'series' },
  printlog: { keyPath: 'seq', autoIncrement: true, indexes: ['docId'] },
  audit: { keyPath: 'seq', autoIncrement: true },
};

let db;
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const done = (tx) => new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('Transaction aborted')); });
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
const now = () => new Date().toISOString();

// When the books live online (cloud.js), `mem` is their working copy and nothing is kept in this browser.
// `fresh` re-reads the online books; a write that finds them changed elsewhere is run once more after it.
let fresh = null;
export function useMemory(mem, refresh) { db = mem; fresh = refresh; return db; }
const again = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { if (e?.code !== 'stale' || !fresh) throw e; await fresh(); return fn(...a); } };

export async function open() {
  db = await new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, SCHEMA_VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const [name, o] of Object.entries(STORES)) {
        if (d.objectStoreNames.contains(name)) continue;
        const s = d.createObjectStore(name, { keyPath: o.keyPath, autoIncrement: !!o.autoIncrement });
        for (const i of o.indexes || []) s.createIndex(i, i);
      }
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  return db;
}

export async function all(store) { return req(db.transaction(store).objectStore(store).getAll()); }
export async function get(store, key) { return req(db.transaction(store).objectStore(store).get(key)); }
export async function byIndex(store, index, value) {
  return req(db.transaction(store).objectStore(store).index(index).getAll(value));
}

export async function getSettings() {
  const rows = await all('settings');
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    companyName: 'My Company', companyNameAr: '', taxNo: '', address: '', phone: '',
    vatRate: 16, pricesIncludeVat: true, roundTotals: true, fontScale: 'normal', adminPin: '', branch: '', copiesInvoice: 2, copiesVoucher: 2,
    ...s,
  };
}
async function setSetting_(key, value, user) {
  const tx = db.transaction(['settings', 'audit'], 'readwrite');
  tx.objectStore('settings').put({ key, value });
  tx.objectStore('audit').add({ at: now(), user, action: 'setting', ref: key, detail: key === 'adminPin' ? '***' : key === 'logo' && value ? `image · ${String(value).length} chars` : typeof value === 'object' ? JSON.stringify(value) : value });
  return done(tx);
}

// master data: items and parties can be added or edited, never deleted (deactivate instead)
// A record "has movements" once any posted entry or stock move points to it.
// One code is one account with one name: after the first movement the name is locked.
// To correct it, deactivate the record (it stays in every report) and add a new one.
export async function hasMovements(store, id) {
  if (!id) return false;
  const tx = db.transaction(['ledger', 'stock']);
  if (store === 'items') return (await req(tx.objectStore('stock').index('itemId').count(id))) > 0;
  return (await req(tx.objectStore('ledger').index('partyId').count(id))) > 0;
}

async function saveMaster_(store, obj, user) {
  const tx = db.transaction([store, 'audit', 'ledger', 'stock'], 'readwrite');
  const before = obj.id ? await req(tx.objectStore(store).get(obj.id)) : null;
  if (before && before.code && obj.code !== before.code) throw new Error('Codes are permanent and cannot be changed');
  if (before && obj.name !== undefined && obj.name !== before.name) {
    const used = store === 'items'
      ? await req(tx.objectStore('stock').index('itemId').count(before.id))
      : await req(tx.objectStore('ledger').index('partyId').count(before.id));
    if (used && !isSpellingFix(before.name, obj.name)) { tx.abort(); throw new Error(`${before.code} already has movements: only a spelling fix of its name is allowed. For a different name, deactivate it and add a new one.`); }
  }
  const rec = { ...before, ...obj, id: obj.id || uid(), updatedAt: now(), createdAt: before?.createdAt || now() };
  tx.objectStore(store).put(rec);
  const changes = before ? Object.keys(rec).filter((k) => !['updatedAt'].includes(k) && JSON.stringify(before[k] ?? '') !== JSON.stringify(rec[k] ?? ''))
    .map((k) => `${k}: ${before[k] ?? ''} → ${rec[k] ?? ''}`).join(' · ') : rec.name;
  tx.objectStore('audit').add({ at: now(), user, action: before ? 'edit' : 'create', ref: `${store}:${rec.code}`, detail: changes });
  await done(tx);
  return rec;
}

async function saveDraft_(doc, user) {
  const tx = db.transaction(['docs', 'audit'], 'readwrite');
  const before = doc.id ? await req(tx.objectStore('docs').get(doc.id)) : null;
  if (before && before.status !== 'draft') throw new Error('Posted documents cannot be edited');
  const rec = { ...doc, id: doc.id || uid(), status: 'draft', createdAt: before?.createdAt || now(), createdBy: before?.createdBy || user, updatedAt: now() };
  // the admin's approval to sell below zero belongs to the saved document, never to what the editor sends,
  // and it is void the moment one of the quantities it was given for changes
  if (before?.negOk) rec.negOk = before.negOk; else delete rec.negOk;
  const stale = negApprovalStale(rec);
  if (stale) delete rec.negOk;
  tx.objectStore('docs').put(rec);
  tx.objectStore('audit').add({ at: now(), user, action: before ? 'edit draft' : 'create draft', ref: rec.type, detail: rec.id });
  if (stale) tx.objectStore('audit').add({ at: now(), user, action: 'negative approval void', ref: rec.type, detail: rec.id });
  await done(tx);
  return rec;
}

// A draft that is abandoned is marked cancelled, never erased. It never received a number.
async function cancelDraft_(docId, user) {
  const tx = db.transaction(['docs', 'audit'], 'readwrite');
  const doc = await req(tx.objectStore('docs').get(docId));
  if (!doc || doc.status !== 'draft') { tx.abort(); throw new Error('Only drafts can be cancelled'); }
  tx.objectStore('docs').put({ ...doc, status: 'cancelled', cancelledAt: now(), cancelledBy: user });
  tx.objectStore('audit').add({ at: now(), user, action: 'cancel draft', ref: doc.type, detail: doc.id });
  await done(tx);
}

// Posting is one atomic transaction: number, ledger, stock and audit together or nothing.
async function post_(docId, user, settings, { allowBackdate = false, backdateReason = '' } = {}) {
  const items = Object.fromEntries((await all('items')).map((i) => [i.id, i]));
  const tx = db.transaction(['docs', 'ledger', 'stock', 'seqs', 'audit'], 'readwrite');
  const docs = tx.objectStore('docs');
  const doc = await req(docs.get(docId));
  if (!doc) throw new Error('Document not found');
  if (doc.status !== 'draft') throw new Error('Already posted');
  const moves = await req(tx.objectStore('stock').getAll());
  const series = seriesKey(doc.type, doc.date, settings.branch);
  const seq = (await req(tx.objectStore('seqs').get(series))) || { series, next: 1, lastDate: '' };
  const backdated = seq.lastDate && doc.date < seq.lastDate;
  if (backdated && !allowBackdate) { tx.abort(); throw new Error(`Date is before the last posted ${doc.type} (${seq.lastDate}). Owner approval with a reason is required.`); }
  // nothing goes out that the posted stock does not cover, unless the admin approved exactly these quantities
  const short = stockShortage(doc, stockOnHand(moves));
  if (short.length && !negApprovalCovers(doc, short)) {
    tx.abort();
    const e = new Error('Not enough stock: ' + short.map((x) => `${items[x.itemId]?.code || '?'} wants ${x.want}, has ${x.have}`).join(' · '));
    e.short = short; throw e;
  }
  const posting = buildPosting(doc, { moves, items, settings });
  if (!isBalanced(posting.entries)) { tx.abort(); throw new Error('Posting is not balanced'); }
  const number = formatNumber(series, seq.next);
  const totals = posting.totals;
  const rec = {
    ...doc, status: 'posted', series, seqNo: seq.next, number, postedAt: now(), postedBy: user,
    backdated: !!backdated, backdateReason: backdated ? backdateReason : '',
    totalC: totals.totalC, vatC: totals.vatC || 0, netC: totals.netC ?? totals.totalC,
    qtyTotal: totals.qtyTotal || 0, bonusTotal: totals.bonusTotal || 0,
    settingsAtPost: { vatRate: settings.vatRate, pricesIncludeVat: settings.pricesIncludeVat, roundTotals: settings.roundTotals ?? true },
  };
  docs.put(rec);
  tx.objectStore('seqs').put({ series, next: seq.next + 1, lastDate: doc.date > seq.lastDate ? doc.date : seq.lastDate });
  for (const e of posting.entries) tx.objectStore('ledger').add({ ...e, docId, date: doc.date, number, type: doc.type, at: now() });
  for (const m of posting.moves) tx.objectStore('stock').add({ ...m, docId, date: doc.date, number, type: doc.type, at: now() });
  tx.objectStore('audit').add({ at: now(), user, action: 'post', ref: number, detail: [backdated ? 'BACKDATED: ' + backdateReason : '', short.length ? `BELOW ZERO approved by ${doc.negOk.by}: ${doc.negOk.reason}` : ''].filter(Boolean).join(' · ') });
  await done(tx);
  return rec;
}

// The admin approves one saved document to go below zero, for the quantities it has now. A reason is required.
async function approveNegative_(docId, reason, user) {
  if (!reason || reason.trim().length < 3) throw new Error('A reason is required');
  const tx = db.transaction(['docs', 'stock', 'audit'], 'readwrite');
  const doc = await req(tx.objectStore('docs').get(docId));
  if (!doc || doc.status !== 'draft') { tx.abort(); throw new Error('Only a saved document can be approved'); }
  const short = stockShortage(doc, stockOnHand(await req(tx.objectStore('stock').getAll())));
  if (!short.length) { tx.abort(); throw new Error('The stock covers this document: no approval is needed'); }
  const all = unitsOut(doc);
  const negOk = { by: user, at: now(), reason: reason.trim(), units: Object.fromEntries(short.map((x) => [x.itemId, all[x.itemId]])), have: Object.fromEntries(short.map((x) => [x.itemId, x.have])) };
  tx.objectStore('docs').put({ ...doc, negOk });
  tx.objectStore('audit').add({ at: now(), user, action: 'approve below zero', ref: doc.type, detail: doc.id });
  await done(tx);
  return { ...doc, negOk };
}
async function revokeNegative_(docId, user) {
  const tx = db.transaction(['docs', 'audit'], 'readwrite');
  const doc = await req(tx.objectStore('docs').get(docId));
  if (!doc || doc.status !== 'draft' || !doc.negOk) { tx.abort(); throw new Error('No approval to take back'); }
  const { negOk, ...rest } = doc;
  tx.objectStore('docs').put(rest);
  tx.objectStore('audit').add({ at: now(), user, action: 'revoke below zero', ref: doc.type, detail: doc.id });
  await done(tx);
  return rest;
}

// A void is posted as its own numbered journal voucher (JV): the voucher carries the reversing entries and
// stock moves, the voided document keeps its number and is marked voided with a link to the voucher.
// One transaction: the voucher, its entries, the voided mark and the audit line together or nothing.
async function voidDoc_(docId, reason, user, settings = {}) {
  if (!reason || reason.trim().length < 3) throw new Error('A reason is required');
  const tx = db.transaction(['docs', 'ledger', 'stock', 'seqs', 'audit'], 'readwrite');
  const docs = tx.objectStore('docs');
  const doc = await req(docs.get(docId));
  if (!doc || doc.status !== 'posted') { tx.abort(); throw new Error('Only posted documents can be voided'); }
  if (doc.type === 'JV') { tx.abort(); throw new Error('A journal voucher is not voided; post a new one'); }
  const entries = (await req(tx.objectStore('ledger').index('docId').getAll(docId))).filter((e) => !e.reversal);
  const moves = (await req(tx.objectStore('stock').index('docId').getAll(docId))).filter((m) => !m.reversal);
  const strip = ({ seq, ...r }) => r;
  const rev = reverse({ entries: entries.map(strip), moves: moves.map(strip) });
  const date = new Date().toISOString().slice(0, 10);
  const series = seriesKey('JV', date, settings.branch);
  const seq = (await req(tx.objectStore('seqs').get(series))) || { series, next: 1, lastDate: '' };
  const number = formatNumber(series, seq.next);
  const jvId = uid();
  const jv = {
    id: jvId, type: 'JV', status: 'posted', date, series, seqNo: seq.next, number, postedAt: now(), postedBy: user,
    createdAt: now(), createdBy: user, partyId: doc.partyId || '', reference: doc.number, notes: reason.trim(),
    voidOf: doc.id, voidOfNumber: doc.number, voidOfType: doc.type, totalC: doc.totalC || 0, netC: doc.netC ?? doc.totalC ?? 0, vatC: 0,
  };
  docs.put(jv);
  tx.objectStore('seqs').put({ series, next: seq.next + 1, lastDate: date > seq.lastDate ? date : seq.lastDate });
  for (const e of rev.entries) tx.objectStore('ledger').add({ ...e, docId: jvId, date, number, type: 'JV', at: now() });
  for (const m of rev.moves) tx.objectStore('stock').add({ ...m, docId: jvId, date, number, type: 'JV', at: now() });
  docs.put({ ...doc, status: 'voided', voidedAt: now(), voidedBy: user, voidReason: reason.trim(), voidJvId: jvId, voidJvNumber: number });
  tx.objectStore('audit').add({ at: now(), user, action: 'void', ref: doc.number, detail: `${number}: ${reason.trim()}` });
  await done(tx);
  return jv;
}

// Draft prints carry a watermark. The first output of a posted document is "Original", once in its life.
async function logPrint_(docId, user, channel = 'print', reason = '') {
  const tx = db.transaction(['docs', 'printlog', 'audit'], 'readwrite');
  const doc = await req(tx.objectStore('docs').get(docId));
  if (doc.status === 'draft') { await done(tx); return { label: 'DRAFT', copyNo: 0 }; }
  const prev = await req(tx.objectStore('printlog').index('docId').getAll(docId));
  const copyNo = prev.length + 1;
  tx.objectStore('printlog').add({ docId, at: now(), user, channel, copyNo, reason });
  tx.objectStore('audit').add({ at: now(), user, action: copyNo === 1 ? 'print original' : 'print copy', ref: doc.number, detail: reason });
  await done(tx);
  return { label: copyNo === 1 ? 'ORIGINAL' : 'COPY', copyNo };
}

export async function exportAll() {
  const out = { app: 'ledger-app', schema: SCHEMA_VERSION, exportedAt: now(), data: {} };
  for (const s of Object.keys(STORES)) out.data[s] = await all(s);
  const text = JSON.stringify(out.data);
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  out.sha256 = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return out;
}

export async function isEmpty() {
  for (const s of ['items', 'parties', 'docs']) if ((await all(s)).length) return false;
  return true;
}

// Restore only into an empty database, so a restore can never overwrite existing books.
export async function restoreAll(backup) {
  if (!(await isEmpty())) throw new Error('Restore works only on an empty database. Use a new browser profile or device.');
  if (backup?.app !== 'ledger-app' || !backup.data) throw new Error('This is not a backup file from this app');
  const text = JSON.stringify(backup.data);
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const hash = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (backup.sha256 && hash !== backup.sha256) throw new Error('Backup file is damaged (checksum mismatch)');
  const tx = db.transaction(Object.keys(STORES), 'readwrite');
  for (const [s, rows] of Object.entries(backup.data)) {
    if (!STORES[s]) continue;
    for (const r of rows) tx.objectStore(s).put(r);
  }
  await done(tx);
}

export const setSetting = again(setSetting_), saveMaster = again(saveMaster_), saveDraft = again(saveDraft_), cancelDraft = again(cancelDraft_),
  post = again(post_), voidDoc = again(voidDoc_), logPrint = again(logPrint_), approveNegative = again(approveNegative_), revokeNegative = again(revokeNegative_);

export { computeTotals };
