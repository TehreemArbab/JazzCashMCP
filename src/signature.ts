import { createHmac } from "node:crypto";

export type PpFields = Record<string, string | number | undefined | null>;

export function buildSecureHash(fields: PpFields, integritySalt: string): string {
  const sortedKeys = Object.keys(fields)
    .filter((key) => key !== "pp_SecureHash")
    .filter((key) => {
      const value = fields[key];
      return value !== undefined && value !== null && String(value).length > 0;
    })
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const message = [integritySalt, ...sortedKeys.map((k) => String(fields[k]))].join("&");

  return createHmac("sha256", integritySalt).update(message, "utf8").digest("hex");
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
  return expected.toLowerCase() === provided.toLowerCase();
}
