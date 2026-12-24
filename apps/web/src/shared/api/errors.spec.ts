import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import { ApiError, toApiError } from "./errors";

describe("ApiError helpers", () => {
  it("preserves ApiError instances and exposes fieldErrors", () => {
    const err = new ApiError(400, "VALIDATION_ERROR", "Invalid payload", {
      fields: { username: "Already taken" },
    });
    expect(toApiError(err)).toBe(err);
    expect(err.fieldErrors).toEqual({ username: "Already taken" });
  });

  it("maps AxiosError without response to NETWORK_ERROR", () => {
    const axiosErr = new AxiosError("connect ECONNREFUSED", "ECONNREFUSED");
    const mapped = toApiError(axiosErr);
    expect(mapped.status).toBe(0);
    expect(mapped.code).toBe("NETWORK_ERROR");
  });

  it("maps generic errors to UNKNOWN", () => {
    const mapped = toApiError(new Error("boom"));
    expect(mapped.code).toBe("UNKNOWN");
    expect(mapped.message).toBe("boom");
  });
});
