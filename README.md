# mcp-jazzcash

An open-source [Model Context Protocol](https://modelcontextprotocol.io) server for **JazzCash** — Pakistan's largest mobile-money platform. Plug it into Claude Desktop, Cursor, Cline, or any MCP-aware agent and let it create checkouts, charge mobile wallets, inquire transactions, and issue refunds.

> Sandbox-by-default. Bring your own merchant credentials. No secrets bundled.

## Why this exists

The Pakistani payments stack is fragmented and English-language documentation for AI agents is thin. This MCP gives any agent a stable, typed interface to JazzCash so you don't have to teach it the signature scheme, field names, and gotchas every time.

## Tools

| Tool | What it does |
|---|---|
| `jazzcash_create_hosted_checkout` | Builds a signed Hosted Checkout (Page Redirection) form. Returns the action URL, hidden fields, and a ready-to-use HTML snippet your app can serve. |
| `jazzcash_charge_mobile_wallet` | Server-to-server MWALLET charge. Customer authorizes via MPIN on their phone. |
| `jazzcash_inquire_transaction` | Status lookup by `pp_TxnRefNo`. |
| `jazzcash_refund_transaction` | Full or partial refund (requires merchant role). |
| `jazzcash_environment_info` | Reports active environment, endpoint URLs, and which credentials are present (no secrets returned). |

All amounts are passed as **PKR paisa** (rupees × 100) to avoid float rounding.

## Install

```bash
npm install
npm run build
```

## Configure

Copy `.env.example` to `.env` and fill in credentials from your JazzCash merchant portal:

```bash
JAZZCASH_MERCHANT_ID=MC...
JAZZCASH_PASSWORD=...
JAZZCASH_INTEGRITY_SALT=...
JAZZCASH_ENV=sandbox
JAZZCASH_RETURN_URL=https://yourapp.example.com/jazzcash/callback
```

You get sandbox credentials at <https://sandbox.jazzcash.com.pk>. Move to production by switching `JAZZCASH_ENV=production` and swapping in your live merchant credentials.

## Wire it into Claude Desktop

Add this to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "jazzcash": {
      "command": "node",
      "args": ["C:/path/to/mcp-jazzcash/dist/index.js"],
      "env": {
        "JAZZCASH_MERCHANT_ID": "MC...",
        "JAZZCASH_PASSWORD": "...",
        "JAZZCASH_INTEGRITY_SALT": "...",
        "JAZZCASH_ENV": "sandbox",
        "JAZZCASH_RETURN_URL": "https://yourapp.example.com/jazzcash/callback"
      }
    }
  }
}
```

Restart Claude Desktop. Ask it: *"Using the JazzCash MCP, create a hosted checkout for PKR 1500 with description 'Order #1023' and bill reference 'INV1023'."* It should call `jazzcash_create_hosted_checkout` and hand you back the form.

## How the signature works

JazzCash uses **HMAC-SHA256** over alphabetically sorted, non-empty `pp_*` fields, joined with `&`, with the merchant's Integrity Salt as both the HMAC key and a prepended salt:

```
message = integritySalt + "&" + sortedField1Value + "&" + sortedField2Value + ...
hash    = hex(HMAC_SHA256(key=integritySalt, message))
```

`pp_SecureHash` itself is excluded. Empty values are skipped. The implementation is in [`src/signature.ts`](./src/signature.ts) — small enough to audit in 30 seconds.

## Endpoint configurability

Default endpoint URLs ship for both sandbox and production. If JazzCash rotates a path, override the relevant `JAZZCASH_*_URL` env var without changing code:

```bash
JAZZCASH_MOBILE_WALLET_URL=https://sandbox.jazzcash.com.pk/.../DoMWalletTransaction
```

## Status

Early days (`v0.1`). Bugs and PRs welcome. Roadmap:

- [ ] Card/Tokenization tools (Authorize, Capture, Retrieve/Delete Token)
- [ ] IPN webhook signature verification helper
- [ ] Voucher / OTC payment flow
- [ ] CLI (`mcp-jazzcash inspect`) for hash debugging

## Contributing

Issues and PRs welcome. Please don't paste real merchant credentials in bug reports — use the placeholder `JAZZCASH_*` names.

## License

MIT. Not affiliated with or endorsed by JazzCash, Mobilink Microfinance Bank, or VEON.
