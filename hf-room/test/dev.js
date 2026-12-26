import { mockHiggsfield } from './mock.js';
const m = await mockHiggsfield({ port: 4801 }); process.env.HIGGSFIELD_MCP_URL = process.env.SUNO_MCP_URL = m.url;
const { serve } = await import('./serve.js'); console.log((await serve(4800)).url);
