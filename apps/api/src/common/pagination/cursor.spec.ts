import { describe, expect, it } from "vitest";
import { AppError } from "../errors/app-error";
import { decodeCursor, encodeCursor, toPage } from "./cursor";

describe("cursor pagination helpers", () => {
  it("encodes and decodes a cursor round-trip", () => {
    const date = new Date("2026-10-01T12:00:00.000Z");
    const encoded = encodeCursor({ createdAt: date, id: "019a0000-0000-7000-8000-000000000001" });
    const decoded = decodeCursor(encoded);

    expect(decoded).not.toBeNull();
    expect(decoded?.createdAt.toISOString()).toBe(date.toISOString());
    expect(decoded?.id).toBe("019a0000-0000-7000-8000-000000000001");
  });

  it("returns null for undefined cursor and throws AppError on malformed input", () => {
    expect(decodeCursor(undefined)).toBeNull();
    expect(() => decodeCursor("not-valid-base64-json")).toThrow(AppError);
  });

  it("slices limit + 1 rows and emits nextCursor only when more pages exist", () => {
    const rows = [
      { id: "1", createdAt: new Date("2026-10-01T10:03:00Z") },
      { id: "2", createdAt: new Date("2026-10-01T10:02:00Z") },
      { id: "3", createdAt: new Date("2026-10-01T10:01:00Z") },
    ];

    const pageWithMore = toPage(rows, 2, (r) => r, (items) => items.map((i) => i.id));
    expect(pageWithMore.items).toEqual(["1", "2"]);
    expect(pageWithMore.nextCursor).toBeTypeOf("string");

    const lastPage = toPage(rows.slice(0, 2), 2, (r) => r, (items) => items.map((i) => i.id));
    expect(lastPage.items).toEqual(["1", "2"]);
    expect(lastPage.nextCursor).toBeNull();
  });
});
