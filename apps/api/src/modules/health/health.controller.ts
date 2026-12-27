import { Controller, Get, Header, HttpStatus, Optional } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import { Public } from "../../common/auth/auth-context";
import { AppError } from "../../common/errors/app-error";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { JobQueue } from "../../infra/queue/job-queue";

@ApiTags("health")
@Public()
@SkipThrottle()
@Controller("health")
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly queue?: JobQueue
  ) {}

  @Get()
  @ApiOperation({ summary: "Liveness and readiness check" })
  async check() {
    const start = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new AppError(
        "SERVICE_UNAVAILABLE",
        "Database is unreachable",
        HttpStatus.SERVICE_UNAVAILABLE
      );
    }

    return {
      status: "ok",
      database: "up",
      dbLatencyMs: Date.now() - start,
      queueDriver: this.queue?.driver ?? "memory",
      uptime: Math.round(process.uptime()),
    };
  }

  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  @ApiOperation({ summary: "Prometheus-compatible process metrics" })
  async metrics(): Promise<string> {
    let dbUp = 1;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbUp = 0;
    }

    const mem = process.memoryUsage();
    const uptime = process.uptime();
    return [
      "# HELP ig_api_up API process availability",
      "# TYPE ig_api_up gauge",
      "ig_api_up 1",
      "# HELP ig_api_database_up Database availability",
      "# TYPE ig_api_database_up gauge",
      `ig_api_database_up ${dbUp}`,
      "# HELP ig_api_memory_rss_bytes Resident memory size in bytes",
      "# TYPE ig_api_memory_rss_bytes gauge",
      `ig_api_memory_rss_bytes ${mem.rss}`,
      "# HELP process_uptime_seconds Process uptime in seconds",
      "# TYPE process_uptime_seconds gauge",
      `process_uptime_seconds ${uptime.toFixed(2)}`,
      "# HELP nodejs_heap_used_bytes Node.js V8 heap used in bytes",
      "# TYPE nodejs_heap_used_bytes gauge",
      `nodejs_heap_used_bytes ${mem.heapUsed}`,
      "",
    ].join("\n");
  }
}
