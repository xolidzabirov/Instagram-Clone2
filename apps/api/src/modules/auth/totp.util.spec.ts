import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, buildOtpAuthUri, generateTotpCode, generateTotpSecret, verifyTotpToken } from "./totp.util";

describe("totp.util", () => {
  it("round-trips base32 encoding and decoding", () => {
    const raw = Buffer.from("12345678901234567890");
    expect(base32Encode(raw)).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")).toEqual(raw);
  });

  it("matches RFC 6238 SHA1 test vector at T=59s", () => {
    const secret = base32Encode(Buffer.from("12345678901234567890"));
    expect(generateTotpCode(secret, 59_000)).toBe("287082");
  });

  it("verifies generated tokens within ±1 step window and builds otpauth URI", () => {
    const secret = generateTotpSecret();
    const now = 1_700_000_000_000;
    const code = generateTotpCode(secret, now - 30_000);
    expect(verifyTotpToken(secret, code, 1, now)).toBe(true);
    expect(verifyTotpToken(secret, "000000", 0, now)).toBe(false);
    expect(buildOtpAuthUri("demo", secret)).toContain("otpauth://totp/Instagram%20Clone%3Ademo");
  });
});
