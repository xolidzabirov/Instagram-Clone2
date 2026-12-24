import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../infra/prisma/prisma.service";
import { ReconcileService } from "./reconcile.service";

describe("ReconcileService", () => {
  it("runs counter reconciliation queries across users, posts, and comments", async () => {
    const executeRaw = vi.fn().mockResolvedValue(0);
    const prisma = { $executeRaw: executeRaw } as unknown as PrismaService;
    const service = new ReconcileService(prisma);

    await service.reconcileCounters();

    expect(executeRaw).toHaveBeenCalledTimes(3);
  });

  it("registers and cleans up the interval timer on lifecycle hooks", () => {
    const prisma = { $executeRaw: vi.fn() } as unknown as PrismaService;
    const service = new ReconcileService(prisma);

    service.onModuleInit();
    service.onModuleDestroy();
    service.onModuleDestroy();
  });
});
