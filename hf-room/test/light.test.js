import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
const dir = new URL('../site/light/', import.meta.url), D = JSON.parse(await readFile(new URL('data.json', dir), 'utf8'));
const words = s => s.trim().split(/\s+/).length, https = u => new URL(u).protocol === 'https:';
test('every school is whole: its three pictures, its links, its strip and its light', async () => {
  const tabs = new Set(D.tabs.map(t => t[0])), ids = new Set();
  for (const s of D.schools) {
    assert.ok(!ids.has(s.id), s.id); ids.add(s.id); assert.ok(tabs.has(s.tab), s.id);
    for (const k of ['a', 'b', 'a-s']) await access(new URL(`img/${s.id}-${k}.webp`, dir));
    for (const k of ['name', 'by', 'idea', 'feel', 'use', 'note', 'line']) assert.ok(s[k], `${s.id} ${k}`);
    for (const k of ['light', 'colour', 'camera']) assert.ok(s[k] && words(s[k]) <= 2, `${s.id} ${k}`);
    assert.ok(https(s.src) && https(s.now.url)); assert.ok(s.now.year >= 2022, s.id); assert.ok(['said', 'self', 'ours'].includes(s.tie)); assert.ok(s.before, s.id);
    assert.ok(s.palette.length >= 1 && s.lamps.length >= 1 && s.feels.length >= 1); assert.ok(s.feels.every(f => D.feelings.includes(f)), s.id);
    assert.ok(!/[؀-ۿ]/.test(s.note), `${s.id} note is English`);
  }
  for (const f of D.feelings) assert.ok(D.schools.filter(s => s.feels.includes(f)).length >= 2, f);
});
test('the law points at schools that exist, and a clip in the book names one', () => {
  const ids = new Set(D.schools.map(s => s.id)), L = D.law;
  for (const m of L.map) assert.ok(ids.has(m.see)); for (const f of [...L.add, ...L.drop]) { assert.ok(['doc', 'rule', 'view', 'half', 'no'].includes(f.v)); if (f.v !== 'view') assert.ok(https(f.url), f.t); }
  for (const c of D.clips) { assert.ok(ids.has(c.school)); assert.ok(c.title && c.rule && c.iconic && c.strip.length && Array.isArray(c.cuts)); }
});
test('nothing he reads carries the word he does not want', async () => {
  const page = await readFile(new URL('index.html', dir), 'utf8'); assert.doesNotMatch(JSON.stringify(D) + page, /\bAPI\b/i);
});
