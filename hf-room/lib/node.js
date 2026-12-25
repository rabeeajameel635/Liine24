// Lets a web-style route (Request in, Response out) run behind a plain Node server.
export const node = route => async (req, res) => {
  const fn = route[req.method];
  if (!fn) { res.statusCode = 405; return res.end(); }
  const url = new URL(req.url, `https://${req.headers['x-forwarded-host'] || req.headers.host}`);
  const r = await fn(new Request(url, { method: req.method, headers: Object.entries(req.headers).filter(([k]) => !k.startsWith(':')).map(([k, v]) => [k, String(v)]) }));
  res.statusCode = r.status;
  r.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); });
  if (r.headers.getSetCookie().length) res.setHeader('set-cookie', r.headers.getSetCookie());
  res.end(Buffer.from(await r.arrayBuffer()));
};
