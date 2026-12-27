# Zeeko Media — AI Connect demo

A small, real project built with [TensorPass AI Connect](https://github.com/tensorpass/aiconnect):
a landing page for Zeeko Media (Isaac Yakubu's AI video service) with an AI chat
that answers visitors by searching the site's own service packages through an
MCP server — and the answers run on each visitor's own AI account, so the site
pays nothing per answer and holds no provider key.

Built by Muse for Isaac Yakubu (GitHub: `zeecoworld`) after TensorPass
shortlisted his application on 25 Dec 2026. Nothing here was sent to
TensorPass, and nothing was starred, opened or pushed on his behalf.

## What AI Connect is

AI Connect is TensorPass's open-source SDK for website AI that runs on your
visitors' AI accounts. A visitor holds a ChatGPT, Claude, Gemini, Grok or
OpenRouter account (or an API key) in AI Wallet — a browser extension, or the
TensorPass app on iOS/Android. The page's SDK sends each request to the
wallet, the wallet signs it with the visitor's own account, and the answer
streams back. The site exposes its own data and tools as an MCP server, and
the visitor's model calls those tools from the page. No site key or provider
key is needed for a visitor with a wallet; a site key adds 3 free answers in
24 hours for visitors with neither.

## What this demo shows

- `index.html` — the service page. One script tag from jsDelivr defines
  `<aiconnect-chat>` (the same pattern as the official
  `examples/web-components` bookshop). The chat is wired to `/api/mcp` with a
  system prompt that tells it to search the catalog before recommending and
  never to invent a price.
- `catalog.mjs` — the real Zeeko Media offer (Launch $2,000 / 5 videos,
  Growth $3,500, Retainer $2,500/month; ecommerce, real estate, fashion) and
  two MCP tools: `search_services` (by niche and max price) and
  `get_service` (full details by id).
- `mcp.mjs` — a dependency-free, stateless MCP server over Streamable HTTP
  (JSON-RPC `initialize`, `ping`, `tools/list`, `tools/call`), written from
  the MCP spec and the official example's behaviour, not by copying its code.
- `server.mjs` — a zero-dependency Node server (built-in `http` only) serving
  the page, `/api/mcp`, and the discovery documents.
- `discovery.mjs` — the MCP Server Card (`/mcp/server-card`) and AI Catalog
  (`/.well-known/ai-catalog.json`) so apps like TensorPass can find the tools.

## Run it

Requires Node.js 20+ only. No dependencies to install, no accounts, no keys,
no money.

```bash
node server.mjs
# Zeeko Media AI Connect demo on http://localhost:7207
```

Open http://localhost:7207 in your browser. The chat works when you connect
an AI account: install AI Wallet (Chrome Web Store / Firefox Add-ons) or sign
in to OpenRouter from the chat. Ask it, for example, "Which package fits a
fashion brand?" or "I have $2,500 — what can I get?" — it calls
`search_services` on this server and answers from the results.

## Test it

```bash
npm test
# 15 tests, 15 pass (6 catalog tests, 9 end-to-end server tests)
```

The server tests start the real server and check: the page serves with the
chat element, `initialize` answers the requested protocol version,
`tools/list` names both tools, `tools/call` filters by niche and returns full
package details, an unknown tool returns an `isError` reply instead of a
crash, malformed JSON gets the JSON-RPC parse error (-32700), notifications
get 202 with no body, and the server card and AI catalog resolve.

## Honest limits

- A full end-to-end chat answer was **not** tested here: it needs AI Wallet
  or an OpenRouter sign-in in a real browser, which this sandbox cannot do.
  The page, the MCP server and the tool calls are all verified; the
  wallet-to-provider leg is TensorPass's own, exercised by their demo at
  tensorpass.app.
- No site key is set on this demo. Visitors with a wallet or an OpenRouter
  sign-in can chat; visitors with neither see the invitation to connect.
  To add the 3 free answers, run `npx @tensorpass/aiconnect site-key
  <your-domain>` after signing in to TensorPass, and put the `tpk_...` key
  on the script tag as `data-site-key`.
- The MCP server is hand-rolled, not the official `@modelcontextprotocol/sdk`
  transport. It implements the messages the AI Connect chat sends; if the
  SDK's client ever sends a message it does not know, it answers
  `-32601 Method not found` rather than crashing.

## Files

| File | What it does |
|---|---|
| `index.html` | The page, script tag and chat element |
| `server.mjs` | Serves the page, `/api/mcp`, discovery docs |
| `mcp.mjs` | Stateless MCP JSON-RPC handler |
| `catalog.mjs` | Service packages and the two MCP tools |
| `discovery.mjs` | Server Card and AI Catalog |
| `catalog.test.mjs`, `server.test.mjs` | Tests (`npm test`) |
| `package.json` | Scripts only — zero dependencies |

## Pushing it to GitHub

```bash
cd tensorpass-aiconnect-piece
git init
git add .
git commit -m "AI Connect demo: Zeeko Media chat over its own MCP server"
gh repo create zeeko-media-aiconnect-demo --public --source=. --push
# or: create the repo on github.com and push to it
```

Suggested repo name: `zeeko-media-aiconnect-demo`.
