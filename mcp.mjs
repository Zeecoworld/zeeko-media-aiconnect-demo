// A minimal, dependency-free, stateless MCP server over Streamable HTTP.
//
// It answers the JSON-RPC requests an MCP client (here, the AI Connect chat)
// sends: initialize, ping, notifications/initialized, tools/list, tools/call.
// It speaks plain JSON responses, which Streamable HTTP allows for a single
// response, and keeps no session: like the official bookshop example it sets
// no session id, so every request is self-contained.
//
// Protocol versions: the client names the version it speaks in `initialize`
// and the server answers with the same one when it is one this server knows
// (2025-03-26, 2024-11-05); otherwise it answers 2025-03-26.

import { GET_SERVICE, SEARCH_SERVICES, SERVICE_TOOLS, getService, searchServices } from './catalog.mjs';

const KNOWN_VERSIONS = new Set(['2025-03-26', '2024-11-05']);
const DEFAULT_VERSION = '2025-03-26';

function result(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function error(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function toolText(text) {
  return { content: [{ type: 'text', text }] };
}

function toolError(text) {
  return { isError: true, content: [{ type: 'text', text }] };
}

function callTool(name, args) {
  const input = args && typeof args === 'object' ? args : {};
  if (name === SEARCH_SERVICES) {
    const found = searchServices(input);
    return 'error' in found ? toolError(found.error) : toolText(JSON.stringify(found.services));
  }
  if (name === GET_SERVICE) {
    const found = getService(input);
    return 'error' in found ? toolError(found.error) : toolText(JSON.stringify(found.service));
  }
  return toolError(`Unknown tool ${name}`);
}

// One JSON-RPC message in, one JSON-RPC message out. Returns null for a
// notification (no reply) and for an initialize that arrived as a
// notification, which the spec does not allow a reply to.
export function handleMcpMessage(message) {
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    return error(null, -32600, 'Invalid Request: expected a JSON-RPC object.');
  }
  const { jsonrpc, id, method, params } = message;
  const isNotification = id === undefined;
  if (jsonrpc !== '2.0' || typeof method !== 'string') {
    return isNotification ? null : error(id ?? null, -32600, 'Invalid Request: expected jsonrpc "2.0" and a method string.');
  }
  if (method.startsWith('notifications/')) {
    return null; // Notifications get no reply.
  }
  if (isNotification) {
    return null;
  }
  switch (method) {
    case 'initialize': {
      const requested = params?.protocolVersion;
      const version = typeof requested === 'string' && KNOWN_VERSIONS.has(requested) ? requested : DEFAULT_VERSION;
      return result(id, {
        protocolVersion: version,
        capabilities: { tools: {} },
        serverInfo: { name: 'zeeko-media', version: '0.1.0' },
      });
    }
    case 'ping':
      return result(id, {});
    case 'tools/list':
      return result(id, { tools: SERVICE_TOOLS });
    case 'tools/call': {
      if (!params || typeof params.name !== 'string') {
        return error(id, -32602, 'Invalid params: tools/call needs a tool name.');
      }
      return result(id, callTool(params.name, params.arguments));
    }
    default:
      return error(id, -32601, `Method not found: ${method}`);
  }
}

// Read a request body as JSON. Malformed JSON gets the JSON-RPC parse error
// (-32700), the way the official example's transport does it.
export async function readJsonBody(request) {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (text.trim() === '') {
    return { error: error(null, -32700, 'Parse error: empty body.') };
  }
  try {
    return { value: JSON.parse(text) };
  } catch {
    return { error: error(null, -32700, 'Parse error: body is not valid JSON.') };
  }
}
