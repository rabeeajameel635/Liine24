import {
  discoverOAuthServerInfo, registerClient, startAuthorization, exchangeAuthorization, refreshAuthorization,
} from '@modelcontextprotocol/sdk/client/auth.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

export const MCP_URL = process.env.HIGGSFIELD_MCP_URL || 'https://mcp.higgsfield.ai/mcp';

const SUNO_URL = process.env.SUNO_MCP_URL || 'https://api.suno.com/mcp';
// The only tools this room can reach. The two that spend run from one place, api/make.js, after a confirmed price.
// Cutting existing files together costs nothing at Higgsfield.
const FREE = ['editing_room_render_timeline', 'editing_room_get_results'];
const READ = ['show_generations', 'balance', 'estimate_image_cost', 'estimate_video_cost', 'media_upload', 'media_confirm', 'get_presets', 'job_display', 'show_medias', ...FREE];
const SPEND = ['generate_image', 'generate_video'];
// Two houses, one way in: the owner signs in there, and the room acts with that sign-in only.
export const HF = { url: MCP_URL, scope: 'openid email offline_access', at: '__Host-hf_at', rt: '__Host-hf_rt', id: 'hf', card: { id: 'https://liine24-hf-room.vercel.app/higgs/app.json', home: 'https://liine24.com' }, back: '/higgs/api/callback', home: e => `/higgs${e ? `?e=${e}` : ''}`, read: READ, spend: SPEND };
export const SUNO = { url: SUNO_URL, scope: 'api:v0 credits:spend library:read profile:read offline_access', at: '__Host-hf_su_at', rt: '__Host-hf_su_rt', id: 'su', back: '/lines/api/sunoback', home: e => `/lines?suno=${e ? 'no' : 'yes'}`, read: ['account-usage', 'audio-retrieve'], spend: ['audio-create'] };
export class Refused extends Error {} // Higgsfield answered, and the answer was no

async function server(at) {
  const info = await discoverOAuthServerInfo(at.url);
  if (!info.authorizationServerMetadata) throw new Error('No sign-in details');
  const resource = info.resourceMetadata?.resource;
  return { url: info.authorizationServerUrl, metadata: info.authorizationServerMetadata, resource: resource ? new URL(resource) : undefined };
}

export async function beginLogin(redirectUrl, state, at = HF) {
  const s = await server(at), scope = at.scope;
  // From January 1, 2027 Higgsfield knows an app by its public card (public/app.json), not by a registration at each sign-in.
  // The card is used as soon as Higgsfield says it reads cards, and only for the address written on it.
  const known = at.card && s.metadata.client_id_metadata_document_supported === true && redirectUrl === at.card.home + at.back;
  const client = known ? { client_id: at.card.id, token_endpoint_auth_method: 'none' } : await registerClient(s.url, {
    metadata: s.metadata,
    clientMetadata: {
      client_name: 'LIINE24', redirect_uris: [redirectUrl], scope,
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none',
    },
  });
  const clientInformation = slim(client);
  const { authorizationUrl, codeVerifier } = await startAuthorization(s.url, {
    metadata: s.metadata, clientInformation, redirectUrl, scope, state, resource: s.resource,
  });
  return { authorizationUrl, codeVerifier, client: clientInformation, issuer: s.metadata.issuer };
}
const slim = c => ({ client_id: c.client_id, ...(c.client_secret && { client_secret: c.client_secret }), ...(c.token_endpoint_auth_method && { token_endpoint_auth_method: c.token_endpoint_auth_method }) });

export async function finishLogin({ code, codeVerifier, client, redirectUri }, at = HF) {
  const s = await server(at);
  return exchangeAuthorization(s.url, {
    metadata: s.metadata, clientInformation: client, authorizationCode: code, codeVerifier, redirectUri, resource: s.resource,
  });
}
export async function refresh(session, at = HF) {
  const s = await server(at);
  return refreshAuthorization(s.url, {
    metadata: s.metadata, clientInformation: session.client, refreshToken: session.refresh, resource: s.resource,
  });
}

export async function withHiggsfield(accessToken, work, { spend = false, at = HF } = {}) {
  const allowed = new Set(spend ? [...at.read, ...at.spend] : at.read);
  const client = new Client({ name: 'liine24-hf-room', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(at.url), {
    requestInit: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  try {
    await client.connect(transport, { timeout: 12000 });
    return await work(async (name, args = {}) => {
      if (!allowed.has(name)) throw new Error(`Tool not allowed here: ${name}`);
      const result = await client.callTool({ name, arguments: args }, undefined, { timeout: at.spend.includes(name) ? 45000 : 15000 });
      if (result.isError) throw new Refused((result.content || []).filter(c => c.type === 'text').map(c => c.text).join(' ').split('\n')[0].replace(/https?:\S+/g, '').slice(0, 220) || name);
      return result;
    });
  } finally { await client.close().catch(() => {}); }
}
export const isUnauthorized = e => e?.code === 401 || e?.name === 'UnauthorizedError' || /\b401\b|unauthorized/i.test(e?.message || '');
