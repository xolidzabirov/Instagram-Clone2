import { describe, expect, it } from "vitest";
import { PasswordService } from "./password.service";

describe("PasswordService", () => {
  const service = new PasswordService();

  it("hashes and verifies passwords with argon2", async () => {
    const hash = await service.hash("StrongPass123!");
    expect(hash).not.toBe("StrongPass123!");
    expect(await service.verify(hash, "StrongPass123!")).toBe(true);
    expect(await service.verify(hash, "WrongPass")).toBe(false);
  });

  it("returns false for dummy timing checks and malformed hashes", async () => {
    expect(await service.verify("not-an-argon2-hash", "StrongPass123!")).toBe(false);
    expect(await service.verifyAgainstDummy("StrongPass123!")).toBe(false);
  });
});
