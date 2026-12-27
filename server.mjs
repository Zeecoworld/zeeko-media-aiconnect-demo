// Serves index.html, the Zeeko Media MCP server at /api/mcp, and the discovery
// documents (/mcp/server-card and /.well-known/ai-catalog.json), the way a
// real site serves its tools. Zero dependencies: Node's built-in http only.
//
// Run:  node server.mjs        (page at http://localhost:7207)
// The MCP server is stateless over Streamable HTTP; see mcp.mjs.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { handleMcpMessage, readJsonBody } from './mcp.mjs';
import { serveDiscovery } from './discovery.mjs';

const PORT = Number(process.env.PORT ?? 7207);
// Sites that may call this server from another origin, separated by commas,
// or *. Empty while the page and the server share one origin.
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN ?? '';

function allowedOrigins() {
  return ALLOWED_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
}

// Cross-origin guard for /api/mcp, mirroring the official example: a request
// from another origin goes through only when ALLOWED_ORIGIN names it.
// Returns true when this function already answered the request.
function guardOrigin(request, response) {
  const origin = request.headers.origin;
  if (!origin) return false; // Same-origin / non-browser request.
  const allowed = allowedOrigins();
  if (allowed.includes('*') || allowed.includes(origin)) {
    if (request.method === 'OPTIONS') {
      response.writeHead(204, {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers': request.headers['access-control-request-headers'] ?? 'content-type',
        'access-control-max-age': '600',
        'access-control-expose-headers': 'mcp-session-id',
      }).end();
      return true;
    }
    response.setHeader('access-control-allow-origin', origin);
    response.setHeader('access-control-expose-headers', 'mcp-session-id');
    return false;
  }
  response.writeHead(403).end();
  return true;
}

async function handleMcp(request, response) {
  if (guardOrigin(request, response)) return;
  if (request.method !== 'POST') {
    response.writeHead(405, { allow: 'POST' }).end();
    return;
  }
  const parsed = await readJsonBody(request);
  if ('error' in parsed) {
    response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(parsed.error));
    return;
  }
  const reply = handleMcpMessage(parsed.value);
  if (reply === null) {
    response.writeHead(202).end(); // Notification: no reply.
    return;
  }
  response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(reply));
}

async function handlePage(response) {
  const page = await readFile(new URL('./index.html', import.meta.url));
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page);
}

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  if (serveDiscovery(request, response, pathname, PORT)) return;
  const handled = pathname === '/api/mcp' ? handleMcp(request, response) : handlePage(response);
  handled.catch((error) => {
    console.error(error);
    if (!response.headersSent) response.writeHead(500);
    response.end();
  });
}).listen(PORT, () => console.log(`Zeeko Media AI Connect demo on http://localhost:${PORT}`));
