// Lets a web-style route (Request in, Response out) run behind a plain Node server.
export const node = route => async (req, res) => {
  const fn = route[req.method];
  if (!fn) { res.statusCode = 405; return res.end(); }
  const url = new URL(req.url, `https://${req.headers['x-forwarded-host'] || req.headers.host}`);
  let body; if (req.method === 'POST') { const parts = []; let size = 0; for await (const c of req) { size += c.length; if (size > 65536) { res.statusCode = 413; return res.end(); } parts.push(c); } body = Buffer.concat(parts); }
  const r = await fn(new Request(url, { method: req.method, body, headers: Object.entries(req.headers).filter(([k]) => !k.startsWith(':')).map(([k, v]) => [k, String(v)]) }));
  res.statusCode = r.status;
  r.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
  if (r.headers.getSetCookie().length) res.setHeader('set-cookie', r.headers.getSetCookie());
  res.end(Buffer.from(await r.arrayBuffer()));
};
