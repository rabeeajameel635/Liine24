import {
  discoverOAuthServerInfo, registerClient, startAuthorization, exchangeAuthorization, refreshAuthorization,
} from '@modelcontextprotocol/sdk/client/auth.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

export const MCP_URL = process.env.HIGGSFIELD_MCP_URL || 'https://mcp.higgsfield.ai/mcp';

// The only tools this room can reach. The two that spend run from one place, api/make.js, after a confirmed price.
const READ = ['show_generations', 'balance', 'estimate_image_cost', 'estimate_video_cost', 'media_upload', 'media_confirm'];
const SPEND = ['generate_image', 'generate_video'];
export class Refused extends Error {} // Higgsfield answered, and the answer was no

async function server() {
  const info = await discoverOAuthServerInfo(MCP_URL);
  if (!info.authorizationServerMetadata) throw new Error('No sign-in details from Higgsfield');
  const resource = info.resourceMetadata?.resource;
  return { url: info.authorizationServerUrl, metadata: info.authorizationServerMetadata, resource: resource ? new URL(resource) : undefined };
}

export async function beginLogin(redirectUrl, state) {
  const s = await server();
  const scope = 'openid email offline_access';
  const client = await registerClient(s.url, {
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

export async function finishLogin({ code, codeVerifier, client, redirectUri }) {
  const s = await server();
  return exchangeAuthorization(s.url, {
    metadata: s.metadata, clientInformation: client, authorizationCode: code, codeVerifier, redirectUri, resource: s.resource,
  });
}
export async function refresh(session) {
  const s = await server();
  return refreshAuthorization(s.url, {
    metadata: s.metadata, clientInformation: session.client, refreshToken: session.refresh, resource: s.resource,
  });
}

export async function withHiggsfield(accessToken, work, { spend = false } = {}) {
  const allowed = new Set(spend ? [...READ, ...SPEND] : READ);
  const client = new Client({ name: 'liine24-hf-room', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(MCP_URL), {
    requestInit: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  try {
    await client.connect(transport, { timeout: 12000 });
    return await work(async (name, args = {}) => {
      if (!allowed.has(name)) throw new Error(`Tool not allowed here: ${name}`);
      const result = await client.callTool({ name, arguments: args }, undefined, { timeout: SPEND.includes(name) ? 45000 : 15000 });
      if (result.isError) throw new Refused((result.content || []).filter(c => c.type === 'text').map(c => c.text).join(' ').split('\n')[0].replace(/https?:\S+/g, '').slice(0, 220) || name);
      return result;
    });
  } finally { await client.close().catch(() => {}); }
}
export const isUnauthorized = e => e?.code === 401 || e?.name === 'UnauthorizedError' || /\b401\b|unauthorized/i.test(e?.message || '');
