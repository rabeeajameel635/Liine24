// The owner signs in once and every device behind the lock uses that sign-in. It is kept sealed in the private store,
// never in a browser, and only a request that the lock of liine24.com let through may use it.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomUUID } from 'node:crypto';
import { refresh } from './higgsfield.js';
import { change, read } from './store.js';

const key = () => Buffer.from(hkdfSync('sha256', process.env.BLOB_READ_WRITE_TOKEN || 'a developer machine', '', 'liine24 sign-in', 32));
const seal = v => { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv), b = Buffer.concat([c.update(JSON.stringify(v)), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString('base64'); };
const unseal = s => { try { const b = Buffer.from(s, 'base64'), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()])); } catch { return null; } };
class Skip extends Error {}
const sign = at => `sign/${at.id}`, nap = ms => new Promise(r => setTimeout(r, ms));
export const isDead = e => /InvalidGrant|InvalidClient|UnauthorizedClient/.test(e?.name || '');

export async function held(at) {
  const doc = (await read(sign(at)))?.doc, s = doc?.box && unseal(doc.box);
  return s ? { ...s, gen: doc.gen } : null;
}
export async function hold(at, tokens, client, before) {
  const s = { access: tokens.access_token, until: Date.now() + (Math.max((Number(tokens.expires_in) || 3600) - 60, 30)) * 1000, refresh: tokens.refresh_token || before, client }, gen = randomUUID();
  await change(sign(at), d => { d.box = seal(s); d.gen = gen; delete d.busy; }, () => ({}));
  return { ...s, gen };
}
export const forget = (at, gen) => change(sign(at), d => { if (gen && d.gen !== gen) throw new Skip(); d.box = null; delete d.busy; }, () => ({})).catch(e => { if (!(e instanceof Skip)) throw e; });

// A renewal key works once. So one request renews, and the others wait for what it brings.
export async function renew(at, was) {
  for (let n = 0; n < 40; n++) {
    const now = await held(at);
    if (!now || now.gen !== was.gen) return now;
    if (!now.refresh) { console.error('sign-in ended', at.id, 'no renewal key'); await forget(at, was.gen); return null; }
    const mine = await change(sign(at), d => { if (d.gen !== was.gen || Date.now() - (d.busy || 0) < 20000) throw new Skip(); d.busy = Date.now(); }).catch(e => { if (e instanceof Skip) return null; throw e; });
    if (!mine) { await nap(400); continue; }
    try { return await hold(at, await refresh(now, at), now.client, now.refresh); } catch (e) {
      if (isDead(e)) { console.error('sign-in ended', at.id, e.name); await forget(at, was.gen); return null; }
      await change(sign(at), d => { if (d.gen !== was.gen) throw new Skip(); delete d.busy; }).catch(() => {});
      throw e;
    }
  }
  throw new Error('The renewal took too long');
}

// Sign-ins under way. Each press has its own, so a second press, a slow login or another tab never cancels the first.
const HOUR = 3600e3, live = d => (d.list || []).filter(x => Date.now() - x.at < HOUR);
export const waitFor = (state, v) => change('sign/wait', d => { d.list = [{ state, at: Date.now(), box: seal(v) }, ...live(d)].slice(0, 20); }, () => ({}));
export async function arrived(state) {
  const hit = live((await read('sign/wait'))?.doc || {}).find(x => x.state === state); if (!state || !hit) return null;
  await change('sign/wait', d => { d.list = live(d).filter(x => x.state !== state); });
  return unseal(hit.box);
}
