// End-to-end checks over a real HTTP server: the page serves, the MCP
// endpoint answers initialize / tools/list / tools/call, malformed JSON gets
// the JSON-RPC parse error, and the discovery documents resolve.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const PORT = 7299;
const BASE = `http://localhost:${PORT}`;
let child;

before(async () => {
  child = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('.', import.meta.url).pathname,
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'pipe',
  });
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(`${BASE}/`);
      if (res.ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not start');
});

after(() => {
  child.kill();
});

async function mcp(body, raw = false) {
  const res = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: raw ? body : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

test('the page serves and carries the AI Connect chat', async () => {
  const res = await fetch(`${BASE}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /<aiconnect-chat/);
  assert.match(html, /aiconnect-elements/);
  assert.match(html, /mcp="\/api\/mcp"/);
});

test('initialize answers with the requested protocol version', async () => {
  const { json } = await mcp({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '0' } } });
  assert.equal(json.result.protocolVersion, '2025-03-26');
  assert.equal(json.result.serverInfo.name, 'zeeko-media');
});

test('tools/list names both service tools', async () => {
  const { json } = await mcp({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.deepEqual(json.result.tools.map((t) => t.name).sort(), ['get_service', 'search_services']);
});

test('tools/call search_services filters by niche', async () => {
  const { json } = await mcp({
    jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: { name: 'search_services', arguments: { niche: 'fashion', maxPriceUsd: 2000 } },
  });
  const services = JSON.parse(json.result.content[0].text);
  assert.deepEqual(services.map((s) => s.id), ['launch']);
});

test('tools/call get_service returns the full package', async () => {
  const { json } = await mcp({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'get_service', arguments: { id: 'retainer' } },
  });
  const service = JSON.parse(json.result.content[0].text);
  assert.equal(service.priceNote, '$2,500 / month');
});

test('an unknown tool is an isError reply, not a crash', async () => {
  const { json } = await mcp({
    jsonrpc: '2.0', id: 5, method: 'tools/call',
    params: { name: 'nope', arguments: {} },
  });
  assert.equal(json.result.isError, true);
});

test('malformed JSON gets the JSON-RPC parse error', async () => {
  const { json } = await mcp('{not json', true);
  assert.equal(json.error.code, -32700);
});

test('a notification gets 202 with no body', async () => {
  const res = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  });
  assert.equal(res.status, 202);
});

test('the server card and AI catalog resolve', async () => {
  const card = await fetch(`${BASE}/mcp/server-card`);
  assert.equal(card.status, 200);
  const cardJson = await card.json();
  assert.equal(cardJson.remotes[0].url, `${BASE}/api/mcp`);
  const catalog = await fetch(`${BASE}/.well-known/ai-catalog.json`);
  assert.equal(catalog.status, 200);
});
