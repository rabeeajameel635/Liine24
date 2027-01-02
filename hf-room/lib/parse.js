// Higgsfield answers as structured data, as JSON text, or as a compact table ("items[3]{id,type}:").
// All three end up as the same simple items.
const texts = r => (r?.content || []).filter(c => c.type === 'text').map(c => c.text);

function cells(line) {
  const out = []; let cur = '', quoted = false, was = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '\\' && i + 1 < line.length) { const n = line[++i]; cur += n === 'n' ? '\n' : n === 't' ? '\t' : n; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') { quoted = true; was = true; }
    else if (ch === ',') { out.push(was ? cur : cur.trim()); cur = ''; was = false; }
    else cur += ch;
  }
  out.push(was ? cur : cur.trim());
  return out.map(v => (v === 'null' ? null : v));
}
export function parseTable(text) {
  const lines = text.split('\n'), out = {};
  for (let i = 0; i < lines.length; i++) {
    const head = lines[i].match(/^\s*(\w+)\[(\d+)\]\{([^}]*)\}:\s*$/);
    if (head) {
      const keys = head[3].split(',').map(k => k.trim());
      out[head[1]] = lines.slice(i + 1, i + 1 + Number(head[2])).map(l => { const c = cells(l.trim()); return Object.fromEntries(keys.map((k, n) => [k, c[n] ?? null])); });
      i += Number(head[2]);
      continue;
    }
    const pair = lines[i].match(/^\s*(\w+):\s*(.+)$/);
    if (pair) out[pair[1]] = cells(pair[2])[0];
  }
  return out;
}
export function payload(result) {
  if (result?.structuredContent && Object.keys(result.structuredContent).length) return result.structuredContent;
  for (const t of texts(result)) {
    try { const v = JSON.parse(t); if (v && typeof v === 'object') return v; } catch { /* a table, or words */ }
  }
  return parseTable(texts(result).join('\n'));
}

const https = v => (typeof v === 'string' && /^https:\/\//.test(v) ? v : null);
const deepUrl = (v, depth = 0) => {
  if (https(v)) return v;
  if (!v || typeof v !== 'object' || depth > 4) return null;
  for (const k of ['rawUrl', 'raw_url', 'raw', 'url', 'minUrl', 'min_url', 'min', ...Object.keys(v)]) { const u = deepUrl(v[k], depth + 1); if (u) return u; }
  return null;
};
const DONE = /^(completed|succeeded|success|done)$/i, FAILED = /^(failed|error|nsfw|canceled|cancelled|ip_detected)$/i;

export function toItem(g) {
  const id = String(g.id ?? g.job_id ?? '');
  if (!id) return null;
  const first = Array.isArray(g.results) ? g.results[0] : g.results;
  const url = https(g.url) || deepUrl(first) || null;
  const raw = String(g.status ?? (url ? 'completed' : 'queued'));
  const type = ['video', 'image', 'audio', '3d'].includes(g.type) ? g.type
    : /\.(mp4|mov|webm)(\?|$)/i.test(url || '') ? 'video' : /\.(mp3|wav|m4a|flac)(\?|$)/i.test(url || '') ? 'audio' : 'image';
  let at = g.createdAt ?? g.created_at ?? null;
  at = at === null ? null : /^[\d.]+$/.test(String(at)) ? Number(at) * (Number(at) < 1e11 ? 1000 : 1) : Date.parse(at) || null;
  // The shape, when the job says it, so a page can keep the right place for the picture before it arrives.
  const { width: w, height: h, aspect_ratio: r } = g.params || {}, [a, b] = String(r || '').split(':').map(Number), n = w > 0 && h > 0 ? w / h : a > 0 && b > 0 ? a / b : 0;
  const thumb = https(g.thumbnail_url ?? g.thumbnail ?? g.poster ?? first?.thumbnail_url ?? first?.minUrl ?? first?.min_url);
  return {
    id, type, url, at, thumb,
    state: DONE.test(raw) ? 'done' : FAILED.test(raw) ? 'failed' : 'working',
    model: String(g.model ?? g.params?.model ?? ''),
    prompt: typeof (g.prompt ?? g.params?.prompt) === 'string' ? (g.prompt ?? g.params.prompt) : '',
    ...(n && { n: Math.round(n * 1000) / 1000 }),
  };
}
export function toFeed(result) {
  const p = payload(result);
  const list = Array.isArray(p) ? p : p.items ?? p.generations ?? p.jobs ?? p.data;
  if (!Array.isArray(list)) throw new Error('Unknown answer from Higgsfield');
  const next = p.next_cursor ?? p.nextCursor ?? null;
  return { items: list.map(toItem).filter(Boolean), next: next === null || next === '' ? null : String(next) };
}
export function toCredits(result) {
  const p = payload(result);
  for (const k of ['credits', 'available_credits', 'balance', 'total_credits']) {
    const n = Number(p?.[k]); if (p?.[k] != null && Number.isFinite(n)) return n;
  }
  const m = texts(result).join(' ').match(/([\d,]+(?:\.\d+)?)\s*credits/i);
  return m ? Number(m[1].replace(/,/g, '')) : null;
}
// The words a job was made from: a field when there is one, otherwise the quoted text that ends the job's own line.
export function toWords(result, id) {
  const find = (v, depth = 0) => {
    if (!v || typeof v !== 'object' || depth > 6) return ''; if (typeof v.prompt === 'string' && v.prompt.trim()) return v.prompt;
    for (const x of Object.values(v)) { const p = find(x, depth + 1); if (p) return p; } return '';
  };
  const field = find(result?.structuredContent); if (field) return field.trim();
  for (const t of texts(result)) { const at = t.indexOf(`- ${id} `); if (at < 0) continue; const m = t.slice(at).replace(/file name: "[^"]*"/, '').match(/^[^"]*"([\s\S]*)"\s*$/); if (m) return m[1].trim(); }
  return '';
}
