import { createHmac, timingSafeEqual } from "node:crypto";

export type PpFields = Record<string, string | number | undefined | null>;
export type IpnVerificationReason = "valid" | "missing_secure_hash" | "secure_hash_mismatch";

export interface IpnVerificationResult {
  valid: boolean;
  reason: IpnVerificationReason;
  checkedFieldCount: number;
  ignoredFieldKeys: string[];
}

const SHA256_HEX_DIGEST = /^[0-9a-fA-F]{64}$/u;

export function buildSecureHash(fields: PpFields, integritySalt: string): string {
  const sortedKeys = selectHashableKeys(fields);

  const message = [integritySalt, ...sortedKeys.map((k) => String(fields[k]))].join("&");

  return createHmac("sha256", integritySalt).update(message, "utf8").digest("hex");
}

function selectHashableKeys(fields: PpFields): string[] {
  return Object.keys(fields)
    .filter((key) => key !== "pp_SecureHash")
    .filter((key) => {
      const value = fields[key];
      return value !== undefined && value !== null && String(value).length > 0;
    })
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function withSecureHash<T extends PpFields>(
  fields: T,
  integritySalt: string,
): T & { pp_SecureHash: string } {
  return { ...fields, pp_SecureHash: buildSecureHash(fields, integritySalt) };
}

export function verifySecureHash(fields: PpFields & { pp_SecureHash?: string }, integritySalt: string): boolean {
  const provided = fields.pp_SecureHash;
  if (typeof provided !== "string" || provided.length === 0) return false;
  const expected = buildSecureHash(fields, integritySalt);
  return timingSafeHashEquals(expected, provided);
}

export function verifyIpnSignature(fields: PpFields, integritySalt: string): IpnVerificationResult {
  const jazzCashFields: PpFields = {};
  const ignoredFieldKeys: string[] = [];

  for (const [key, value] of Object.entries(fields)) {
    if (isJazzCashFieldKey(key)) {
      jazzCashFields[key] = value;
    } else {
      ignoredFieldKeys.push(key);
    }
  }

  const checkedFieldCount = selectHashableKeys(jazzCashFields).length;

  const provided = jazzCashFields.pp_SecureHash;
  if (typeof provided !== "string" || provided.length === 0) {
    return { valid: false, reason: "missing_secure_hash", checkedFieldCount, ignoredFieldKeys };
  }

  const valid = verifySecureHash({ ...jazzCashFields, pp_SecureHash: provided }, integritySalt);
  return {
    valid,
    reason: valid ? "valid" : "secure_hash_mismatch",
    checkedFieldCount,
    ignoredFieldKeys,
  };
}

function isJazzCashFieldKey(key: string): boolean {
  return key.startsWith("pp_") || key.startsWith("ppmpf_");
}

function timingSafeHashEquals(expected: string, provided: string): boolean {
  const expectedBuffer = Buffer.from(expected, "hex");
  const invalidProvidedBuffer = Buffer.alloc(expectedBuffer.length);

  if (!SHA256_HEX_DIGEST.test(provided)) {
    timingSafeEqual(expectedBuffer, invalidProvidedBuffer);
    return false;
  }

  const providedBuffer = Buffer.from(provided, "hex");
  return timingSafeEqual(expectedBuffer, providedBuffer);
}
