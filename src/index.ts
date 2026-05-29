#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadConfig } from "./config.js";
import { JazzCashClient } from "./client.js";
import { verifyIpnSignature } from "./signature.js";

const config = loadConfig();
const client = new JazzCashClient(config);

const server = new McpServer({
  name: "mcp-jazzcash",
  version: "0.1.0",
});

const ppmpfShape = {
  ppmpf_1: z.string().max(50).optional(),
  ppmpf_2: z.string().max(50).optional(),
  ppmpf_3: z.string().max(50).optional(),
  ppmpf_4: z.string().max(50).optional(),
  ppmpf_5: z.string().max(50).optional(),
};

const ipnFieldValue = z.union([z.string(), z.number(), z.null()]);

server.registerTool(
  "jazzcash_create_hosted_checkout",
  {
    title: "Create JazzCash Hosted Checkout",
    description:
      "Build a signed Hosted Checkout (Page Redirection) form that redirects the customer to JazzCash to pay. Returns the action URL, hidden fields, and a ready-to-use HTML form snippet. Amount is in PKR paisa (rupees * 100).",
    inputSchema: {
      amount_paisa: z.number().int().positive().describe("Amount in PKR paisa (rupees * 100)."),
      description: z.string().min(1).max(100),
      bill_reference: z.string().min(1).max(20),
      txn_ref_no: z.string().max(20).optional().describe("Defaults to T + yyyymmddhhmmss."),
      return_url: z.string().url().optional(),
      ...ppmpfShape,
    },
  },
  async (args) => {
    const result = client.buildHostedCheckout({
      amountPaisa: args.amount_paisa,
      description: args.description,
      billReference: args.bill_reference,
      ...(args.txn_ref_no !== undefined ? { txnRefNo: args.txn_ref_no } : {}),
      ...(args.return_url !== undefined ? { returnUrl: args.return_url } : {}),
      ppmpf: {
        ...(args.ppmpf_1 !== undefined ? { 1: args.ppmpf_1 } : {}),
        ...(args.ppmpf_2 !== undefined ? { 2: args.ppmpf_2 } : {}),
        ...(args.ppmpf_3 !== undefined ? { 3: args.ppmpf_3 } : {}),
        ...(args.ppmpf_4 !== undefined ? { 4: args.ppmpf_4 } : {}),
        ...(args.ppmpf_5 !== undefined ? { 5: args.ppmpf_5 } : {}),
      },
    });
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  },
);

server.registerTool(
  "jazzcash_charge_mobile_wallet",
  {
    title: "Charge JazzCash Mobile Wallet (MWALLET)",
    description:
      "Server-to-server charge against a JazzCash mobile wallet. Customer authorizes via MPIN on their phone. Amount is in PKR paisa.",
    inputSchema: {
      amount_paisa: z.number().int().positive(),
      description: z.string().min(1).max(100),
      bill_reference: z.string().min(1).max(20),
      mobile_number: z.string().regex(/^03\d{9}$/u, "Must be a Pakistani mobile number in 03XXXXXXXXX format."),
      cnic: z.string().regex(/^\d{6}$/u, "Last 6 digits of CNIC, no dashes."),
      txn_ref_no: z.string().max(20).optional(),
      ...ppmpfShape,
    },
  },
  async (args) => {
    const result = await client.chargeMobileWallet({
      amountPaisa: args.amount_paisa,
      description: args.description,
      billReference: args.bill_reference,
      mobileNumber: args.mobile_number,
      cnic: args.cnic,
      ...(args.txn_ref_no !== undefined ? { txnRefNo: args.txn_ref_no } : {}),
      ppmpf: {
        ...(args.ppmpf_1 !== undefined ? { 1: args.ppmpf_1 } : {}),
        ...(args.ppmpf_2 !== undefined ? { 2: args.ppmpf_2 } : {}),
        ...(args.ppmpf_3 !== undefined ? { 3: args.ppmpf_3 } : {}),
        ...(args.ppmpf_4 !== undefined ? { 4: args.ppmpf_4 } : {}),
        ...(args.ppmpf_5 !== undefined ? { 5: args.ppmpf_5 } : {}),
      },
    });
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

server.registerTool(
  "jazzcash_inquire_transaction",
  {
    title: "Inquire JazzCash transaction status",
    description: "Look up the current status of a JazzCash transaction by its pp_TxnRefNo.",
    inputSchema: {
      txn_ref_no: z.string().min(1).max(20),
    },
  },
  async (args) => {
    const result = await client.inquireTransaction({ txnRefNo: args.txn_ref_no });
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

server.registerTool(
  "jazzcash_refund_transaction",
  {
    title: "Refund a JazzCash transaction",
    description:
      "Issue a full or partial refund against a previously settled JazzCash transaction. Requires the merchant account to have refund permissions enabled.",
    inputSchema: {
      txn_ref_no: z.string().min(1).max(20),
      amount_paisa: z.number().int().positive(),
      description: z.string().min(1).max(100),
    },
  },
  async (args) => {
    const result = await client.refundTransaction({
      txnRefNo: args.txn_ref_no,
      amountPaisa: args.amount_paisa,
      description: args.description,
    });
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  },
);

server.registerTool(
  "jazzcash_verify_ipn_signature",
  {
    title: "Verify JazzCash IPN signature",
    description:
      "Verifies pp_SecureHash for JazzCash callback/IPN fields using the configured Integrity Salt. Ignores non-JazzCash body fields and never returns secrets.",
    inputSchema: {
      fields: z.record(ipnFieldValue).describe("JazzCash callback/IPN fields, including pp_SecureHash."),
    },
  },
  async (args) => {
    const result = verifyIpnSignature(args.fields, config.integritySalt);
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          valid: result.valid,
          reason: result.reason,
          checked_field_count: result.checkedFieldCount,
          ignored_field_keys: result.ignoredFieldKeys,
        }, null, 2),
      }],
    };
  },
);

server.registerTool(
  "jazzcash_environment_info",
  {
    title: "Show current JazzCash environment",
    description: "Returns the active environment (sandbox/production), endpoint URLs in use, and whether credentials are configured. Does not return secrets.",
    inputSchema: {},
  },
  async () => {
    const info = {
      environment: config.environment,
      endpoints: {
        hosted_checkout: config.hostedCheckoutUrl,
        mobile_wallet: config.mobileWalletUrl,
        inquiry: config.inquiryUrl,
        refund: config.refundUrl,
      },
      credentials_configured: {
        merchant_id: Boolean(config.merchantId),
        password: Boolean(config.password),
        integrity_salt: Boolean(config.integritySalt),
        return_url: Boolean(config.returnUrl),
      },
      defaults: {
        version: config.defaultVersion,
        currency: config.defaultCurrency,
        language: config.defaultLanguage,
      },
    };
    return { content: [{ type: "text", text: JSON.stringify(info, null, 2) }] };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
