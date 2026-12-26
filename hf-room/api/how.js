// Shows the page GPT wrote, alone in a box: it cannot reach the site, the network, or the owner's sign-in.
import { letIn } from '../lib/pass.js';
import { read } from '../lib/store.js';
import { ID } from './lines.js';
const HEAR = `<script>addEventListener('message',e=>{if(e.source===parent&&typeof e.data?.seek==='number'){try{window.seek(e.data.seek)}catch(x){}}});parent.postMessage('how-ready','*')</script>`;
export async function GET(request) {
  if (!await letIn(request)) return new Response(null, { status: 403 });
  const id = new URL(request.url).searchParams.get('id'), r = ID.test(id || '') && await read(`ep/${id}`), html = r && r.doc.how?.html;
  if (!html) return new Response(null, { status: 404 });
  const at = html.toLowerCase().lastIndexOf('</html>');
  return new Response(html.slice(0, at) + HEAR + '</html>', { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'content-security-policy': "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'" } });
}
