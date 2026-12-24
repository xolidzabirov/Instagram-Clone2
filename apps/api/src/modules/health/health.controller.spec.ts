import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../common/errors/app-error";
import type { PrismaService } from "../../infra/prisma/prisma.service";
import { HealthController } from "./health.controller";

describe("HealthController", () => {
  it("returns ok with database up when SELECT 1 succeeds", async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]) } as unknown as PrismaService;
    const controller = new HealthController(prisma);

    const res = await controller.check();
    expect(res.status).toBe("ok");
    expect(res.database).toBe("up");
    expect(res.dbLatencyMs).toBeGreaterThanOrEqual(0);
  });

  it("throws SERVICE_UNAVAILABLE when database ping fails", async () => {
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error("down")) } as unknown as PrismaService;
    const controller = new HealthController(prisma);

    await expect(controller.check()).rejects.toThrow(AppError);
  });

  it("renders Prometheus text metrics", async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]) } as unknown as PrismaService;
    const controller = new HealthController(prisma);

    const text = await controller.metrics();
    expect(text).toContain("ig_api_up 1");
    expect(text).toContain("ig_api_database_up 1");
    expect(text).toContain("ig_api_memory_rss_bytes");
  });
});
