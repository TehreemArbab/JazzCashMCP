import { strict as assert } from "node:assert";
import test from "node:test";
import { buildSecureHash, verifyIpnSignature, withSecureHash } from "./signature.js";

const integritySalt = "abc";
const baseFields = {
  pp_Amount: "100",
  pp_TxnRefNo: "T1",
};

test("buildSecureHash matches a known JazzCash hash fixture", () => {
  assert.equal(
    buildSecureHash(baseFields, integritySalt),
    "52800a2a79b97db34067d636c03a8fcae70545c37e2d7d4d62c861528b14bba6",
  );
});

test("verifyIpnSignature accepts a valid callback payload", () => {
  const signed = withSecureHash(baseFields, integritySalt);

  assert.deepEqual(verifyIpnSignature(signed, integritySalt), {
    valid: true,
    reason: "valid",
    checkedFieldCount: 2,
    ignoredFieldKeys: [],
  });
});

test("verifyIpnSignature compares secure hashes case-insensitively", () => {
  const signed = withSecureHash(baseFields, integritySalt);
  const result = verifyIpnSignature({
    ...signed,
    pp_SecureHash: signed.pp_SecureHash.toUpperCase(),
  }, integritySalt);

  assert.equal(result.valid, true);
  assert.equal(result.reason, "valid");
});

test("verifyIpnSignature reports missing secure hashes", () => {
  assert.deepEqual(verifyIpnSignature(baseFields, integritySalt), {
    valid: false,
    reason: "missing_secure_hash",
    checkedFieldCount: 2,
    ignoredFieldKeys: [],
  });

  assert.deepEqual(verifyIpnSignature({ ...baseFields, pp_SecureHash: "" }, integritySalt), {
    valid: false,
    reason: "missing_secure_hash",
    checkedFieldCount: 2,
    ignoredFieldKeys: [],
  });
});

test("verifyIpnSignature reports secure hash mismatches", () => {
  const result = verifyIpnSignature({
    ...baseFields,
    pp_SecureHash: "0".repeat(64),
  }, integritySalt);

  assert.deepEqual(result, {
    valid: false,
    reason: "secure_hash_mismatch",
    checkedFieldCount: 2,
    ignoredFieldKeys: [],
  });
});

test("verifyIpnSignature rejects malformed secure hashes without throwing", () => {
  for (const pp_SecureHash of ["abc", "z".repeat(64)]) {
    const result = verifyIpnSignature({
      ...baseFields,
      pp_SecureHash,
    }, integritySalt);

    assert.deepEqual(result, {
      valid: false,
      reason: "secure_hash_mismatch",
      checkedFieldCount: 2,
      ignoredFieldKeys: [],
    });
  }
});

test("verifyIpnSignature ignores non-JazzCash fields", () => {
  const signed = withSecureHash(baseFields, integritySalt);
  const result = verifyIpnSignature({
    ...signed,
    order_id: "INV-1023",
    webhook_source: "example-app",
  }, integritySalt);

  assert.deepEqual(result, {
    valid: true,
    reason: "valid",
    checkedFieldCount: 2,
    ignoredFieldKeys: ["order_id", "webhook_source"],
  });
});
