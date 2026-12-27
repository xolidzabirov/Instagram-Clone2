import { Inject, Injectable, Logger, Optional, type OnApplicationShutdown, type OnModuleInit } from "@nestjs/common";
import { Queue, Worker, type ConnectionOptions, type JobsOptions } from "bullmq";
import Redis from "ioredis";
import { ENV } from "../../config/config.module";
import type { Env } from "../../config/env";

export type JobHandler<T> = (payload: T) => Promise<void>;

export interface JobOptions {
  /** Total tries including the first one */
  attempts?: number;
  /** Optional delay before running (milliseconds) */
  delayMs?: number;
  /** Optional deduplication job ID */
  jobId?: string;
}

const BULLMQ_QUEUE_NAME = "ig-jobs";

/**
 * Unified background job queue.
 * - Uses BullMQ + Redis when REDIS_URL is configured (durable across restarts, shared across workers).
 * - Falls back to in-process execution with retries & delayed timers when REDIS_URL is absent.
 */
@Injectable()
export class JobQueue implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(JobQueue.name);
  private readonly handlers = new Map<string, JobHandler<unknown>>();
  private readonly running = new Set<Promise<void>>();
  private readonly timers = new Set<NodeJS.Timeout>();

  private redisConn: Redis | null = null;
  private workerConn: Redis | null = null;
  private bullQueue: Queue | null = null;
  private bullWorker: Worker | null = null;

  constructor(@Optional() @Inject(ENV) private readonly env?: Env) {}

  get driver(): "bullmq" | "memory" {
    return this.bullQueue ? "bullmq" : "memory";
  }

  onModuleInit() {
    const redisUrl = this.env?.REDIS_URL?.trim();
    if (!redisUrl || this.env?.NODE_ENV === "test") return;

    this.initBullMq(redisUrl);
  }

  private initBullMq(redisUrl: string) {
    try {
      this.redisConn = new Redis(redisUrl, {
        maxRetriesPerRequest: null,
        lazyConnect: true,
      });
      this.workerConn = new Redis(redisUrl, {
        maxRetriesPerRequest: null,
        lazyConnect: true,
      });

      this.redisConn.on("error", (err) => this.logger.warn(`Redis queue connection error: ${err.message}`));
      this.workerConn.on("error", (err) => this.logger.warn(`Redis worker connection error: ${err.message}`));

      this.bullQueue = new Queue(BULLMQ_QUEUE_NAME, {
        connection: this.redisConn as unknown as ConnectionOptions,
      });

      this.bullWorker = new Worker(
        BULLMQ_QUEUE_NAME,
        async (job) => {
          const handler = this.handlers.get(job.name);
          if (!handler) {
            throw new Error(`No handler registered for job "${job.name}"`);
          }
          await handler(job.data);
        },
        {
          connection: this.workerConn as unknown as ConnectionOptions,
          concurrency: 4,
        }
      );

      this.bullWorker.on("failed", (job, err) => {
        this.logger.error(`BullMQ job "${job?.name ?? "unknown"}" failed: ${err.message}`, err.stack);
      });

      this.logger.log("JobQueue initialized with BullMQ (Redis)");
    } catch (err) {
      this.logger.warn(`Failed to initialize BullMQ, using in-memory queue: ${err instanceof Error ? err.message : err}`);
      this.bullQueue = null;
      this.bullWorker = null;
    }
  }

  register<T>(name: string, handler: JobHandler<T>) {
    this.handlers.set(name, handler as JobHandler<unknown>);
  }

  enqueue<T>(name: string, payload: T, options: JobOptions = {}) {
    const handler = this.handlers.get(name);
    if (!handler) throw new Error(`No handler registered for job "${name}"`);

    const attempts = options.attempts ?? 3;
    const delay = options.delayMs && options.delayMs > 0 ? options.delayMs : undefined;

    if (this.bullQueue) {
      const bullOpts: JobsOptions = {
        attempts,
        backoff: { type: "exponential", delay: 200 },
        removeOnComplete: 100,
        removeOnFail: 200,
        ...(delay ? { delay } : {}),
        ...(options.jobId ? { jobId: options.jobId } : {}),
      };
      const queued = this.bullQueue
        .add(name, payload, bullOpts)
        .then(() => undefined)
        .catch((err) => {
          this.logger.warn(`BullMQ enqueue fallback to memory for "${name}": ${err instanceof Error ? err.message : err}`);
          this.enqueueInMemory(name, handler, payload, attempts, delay);
        })
        .finally(() => this.running.delete(queued));
      this.running.add(queued);
      return;
    }

    this.enqueueInMemory(name, handler, payload, attempts, delay);
  }

  private enqueueInMemory(
    name: string,
    handler: JobHandler<unknown>,
    payload: unknown,
    attempts: number,
    delayMs?: number
  ) {
    if (delayMs && delayMs > 0) {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        const job = this.run(name, handler, payload, attempts).finally(() => this.running.delete(job));
        this.running.add(job);
      }, delayMs);
      timer.unref();
      this.timers.add(timer);
      return;
    }

    const job = this.run(name, handler, payload, attempts).finally(() => this.running.delete(job));
    this.running.add(job);
  }

  private async run(name: string, handler: JobHandler<unknown>, payload: unknown, attempts: number) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        await handler(payload);
        return;
      } catch (error) {
        if (attempt === attempts) {
          this.logger.error(`Job "${name}" failed after ${attempts} attempts`, error instanceof Error ? error.stack : error);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 200 * 2 ** attempt));
      }
    }
  }

  /** Waits for in-flight jobs (graceful shutdown, tests) */
  async drain() {
    while (this.running.size > 0) await Promise.allSettled([...this.running]);
  }

  async onApplicationShutdown() {
    for (const timer of this.timers) {
      clearTimeout(timer);
    }
    this.timers.clear();

    await this.drain();

    if (this.bullWorker) {
      await this.bullWorker.close().catch(() => undefined);
      this.bullWorker = null;
    }
    if (this.bullQueue) {
      await this.bullQueue.close().catch(() => undefined);
      this.bullQueue = null;
    }
    if (this.workerConn) {
      await this.workerConn.quit().catch(() => undefined);
      this.workerConn = null;
    }
    if (this.redisConn) {
      await this.redisConn.quit().catch(() => undefined);
      this.redisConn = null;
    }
  }
}
