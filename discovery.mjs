// Publishes the Zeeko Media MCP Server Card and AI Catalog so apps that open
// the page (for example the TensorPass app) can discover /api/mcp without
// site-specific configuration. Follows the same shape as the official
// bookshop example (SEP-2127 / MCP Server Card schema).

export const MCP_PATH = '/api/mcp';
export const SERVER_CARD_PATH = '/mcp/server-card';
export const AI_CATALOG_PATH = '/.well-known/ai-catalog.json';
export const SERVER_CARD_TYPE = 'application/mcp-server-card+json';
export const AI_CATALOG_TYPE = 'application/ai-catalog+json';

const SERVER_CARD_SCHEMA = 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json';

function forwardedProto(request) {
  const header = request.headers?.['x-forwarded-proto'];
  if (typeof header !== 'string') return null;
  const first = header.split(',')[0].trim().toLowerCase();
  return first === 'https' || first === 'http' ? first : null;
}

// Origin used to build the card's full endpoint URL. Assumes Host and
// X-Forwarded-Proto are supplied by a trusted reverse proxy in front of the
// server; a missing or malformed Host falls back safely to localhost.
export function requestOrigin(request, fallbackPort = 7207) {
  const scheme = request.socket?.encrypted || forwardedProto(request) === 'https' ? 'https' : 'http';
  const host = typeof request.headers?.host === 'string' ? request.headers.host.trim() : '';
  if (host && !/[\s/@?#\\]/.test(host)) {
    try {
      const parsed = new URL(`${scheme}://${host}`);
      if (parsed.origin !== 'null' && parsed.hostname && !parsed.username && !parsed.password && parsed.pathname === '/' && !parsed.search && !parsed.hash) {
        return parsed.origin;
      }
    } catch {
      // Fall through to the local fallback below.
    }
  }
  return `http://localhost:${fallbackPort}`;
}

export function serverCard(origin) {
  return {
    $schema: SERVER_CARD_SCHEMA,
    name: 'zeeko-media',
    title: 'Zeeko Media',
    version: '0.1.0',
    description: 'Find Zeeko Media AI video packages by niche and price, and get full package details.',
    remotes: [{ type: 'streamable-http', url: new URL(MCP_PATH, origin).href }],
  };
}

export function aiCatalog() {
  return {
    specVersion: '1.0',
    entries: [{ identifier: 'urn:air:zeeko-media:mcp:services', type: SERVER_CARD_TYPE, url: SERVER_CARD_PATH }],
  };
}

// Answers GET and HEAD for the Server Card and AI Catalog, 405 for other
// methods on those paths. Returns true when it answered the request.
export function serveDiscovery(request, response, pathname, fallbackPort = 7207) {
  let contentType;
  let document;
  if (pathname === SERVER_CARD_PATH) {
    contentType = SERVER_CARD_TYPE;
    document = serverCard(requestOrigin(request, fallbackPort));
  } else if (pathname === AI_CATALOG_PATH) {
    contentType = AI_CATALOG_TYPE;
    document = aiCatalog();
  } else {
    return false;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { allow: 'GET, HEAD' }).end();
    return true;
  }
  const body = JSON.stringify(document);
  response.writeHead(200, { 'content-type': contentType, 'content-length': Buffer.byteLength(body) });
  response.end(request.method === 'HEAD' ? '' : body);
  return true;
}
