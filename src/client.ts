import type { Config } from "./config.js";
import { withSecureHash, type PpFields } from "./signature.js";
import { defaultExpiry, defaultTxnRefNo, formatJazzCashDateTime } from "./time.js";

export interface HostedCheckoutInput {
  amountPaisa: number;
  description: string;
  billReference: string;
  txnRefNo?: string;
  txnDateTime?: string;
  txnExpiryDateTime?: string;
  returnUrl?: string;
  ppmpf?: { 1?: string; 2?: string; 3?: string; 4?: string; 5?: string };
}

export interface HostedCheckoutResult {
  actionUrl: string;
  method: "POST";
  fields: Record<string, string>;
  htmlForm: string;
}

export interface MobileWalletInput {
  amountPaisa: number;
  description: string;
  billReference: string;
  mobileNumber: string;
  cnic: string;
  txnRefNo?: string;
  txnDateTime?: string;
  txnExpiryDateTime?: string;
  ppmpf?: { 1?: string; 2?: string; 3?: string; 4?: string; 5?: string };
}

export interface InquiryInput {
  txnRefNo: string;
}

export interface RefundInput {
  txnRefNo: string;
  amountPaisa: number;
  description: string;
  moreInformation1?: string;
  moreInformation2?: string;
  moreInformation3?: string;
  moreInformation4?: string;
  moreInformation5?: string;
}

export class JazzCashClient {
  constructor(private readonly config: Config) {}

  buildHostedCheckout(input: HostedCheckoutInput): HostedCheckoutResult {
    const now = new Date();
    const returnUrl = input.returnUrl ?? this.config.returnUrl;
    if (!returnUrl) {
      throw new Error("returnUrl is required (pass it in the call or set JAZZCASH_RETURN_URL).");
    }
    const fields: PpFields = {
      pp_Version: this.config.defaultVersion,
      pp_Language: this.config.defaultLanguage,
      pp_MerchantID: this.config.merchantId,
      pp_Password: this.config.password,
      pp_TxnRefNo: input.txnRefNo ?? defaultTxnRefNo(now),
      pp_Amount: String(input.amountPaisa),
      pp_TxnCurrency: this.config.defaultCurrency,
      pp_TxnDateTime: input.txnDateTime ?? formatJazzCashDateTime(now),
      pp_BillReference: input.billReference,
      pp_Description: input.description,
      pp_TxnExpiryDateTime: input.txnExpiryDateTime ?? defaultExpiry(now, 1),
      pp_ReturnURL: returnUrl,
      ppmpf_1: input.ppmpf?.[1] ?? "",
      ppmpf_2: input.ppmpf?.[2] ?? "",
      ppmpf_3: input.ppmpf?.[3] ?? "",
      ppmpf_4: input.ppmpf?.[4] ?? "",
      ppmpf_5: input.ppmpf?.[5] ?? "",
    };

    const signed = withSecureHash(fields, this.config.integritySalt);
    const stringFields = stringify(signed);
    return {
      actionUrl: this.config.hostedCheckoutUrl,
      method: "POST",
      fields: stringFields,
      htmlForm: renderForm(this.config.hostedCheckoutUrl, stringFields),
    };
  }

  async chargeMobileWallet(input: MobileWalletInput): Promise<unknown> {
    const now = new Date();
    const fields: PpFields = {
      pp_Version: this.config.defaultVersion,
      pp_TxnType: "MWALLET",
      pp_Language: this.config.defaultLanguage,
      pp_MerchantID: this.config.merchantId,
      pp_Password: this.config.password,
      pp_TxnRefNo: input.txnRefNo ?? defaultTxnRefNo(now),
      pp_Amount: String(input.amountPaisa),
      pp_TxnCurrency: this.config.defaultCurrency,
      pp_TxnDateTime: input.txnDateTime ?? formatJazzCashDateTime(now),
      pp_BillReference: input.billReference,
      pp_Description: input.description,
      pp_TxnExpiryDateTime: input.txnExpiryDateTime ?? defaultExpiry(now, 1),
      pp_MobileNumber: input.mobileNumber,
      pp_CNIC: input.cnic,
      ppmpf_1: input.ppmpf?.[1] ?? "",
      ppmpf_2: input.ppmpf?.[2] ?? "",
      ppmpf_3: input.ppmpf?.[3] ?? "",
      ppmpf_4: input.ppmpf?.[4] ?? "",
      ppmpf_5: input.ppmpf?.[5] ?? "",
    };
    return this.postJson(this.config.mobileWalletUrl, withSecureHash(fields, this.config.integritySalt));
  }

  async inquireTransaction(input: InquiryInput): Promise<unknown> {
    const fields: PpFields = {
      pp_MerchantID: this.config.merchantId,
      pp_Password: this.config.password,
      pp_TxnRefNo: input.txnRefNo,
    };
    return this.postJson(this.config.inquiryUrl, withSecureHash(fields, this.config.integritySalt));
  }

  async refundTransaction(input: RefundInput): Promise<unknown> {
    const fields: PpFields = {
      pp_MerchantID: this.config.merchantId,
      pp_Password: this.config.password,
      pp_TxnRefNo: input.txnRefNo,
      pp_Amount: String(input.amountPaisa),
      pp_TxnCurrency: this.config.defaultCurrency,
      pp_MoreInfo1: input.moreInformation1 ?? "",
      pp_MoreInfo2: input.moreInformation2 ?? "",
      pp_MoreInfo3: input.moreInformation3 ?? "",
      pp_MoreInfo4: input.moreInformation4 ?? "",
      pp_MoreInfo5: input.moreInformation5 ?? input.description,
    };
    return this.postJson(this.config.refundUrl, withSecureHash(fields, this.config.integritySalt));
  }

  private async postJson(url: string, body: PpFields): Promise<unknown> {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(stringify(body)),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`JazzCash ${response.status} ${response.statusText} from ${url}: ${text}`);
    }
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text, contentType: response.headers.get("content-type") };
    }
  }
}

function stringify(fields: PpFields): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null) continue;
    out[k] = String(v);
  }
  return out;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => {
    switch (c) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      default: return c;
    }
  });
}

function renderForm(action: string, fields: Record<string, string>): string {
  const inputs = Object.entries(fields)
    .map(([k, v]) => `  <input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}" />`)
    .join("\n");
  return `<form action="${escapeHtml(action)}" method="POST" id="jazzcash-checkout">\n${inputs}\n  <button type="submit">Pay with JazzCash</button>\n</form>`;
}
