import { describe, expect, it, vi } from "vitest";
import { JobQueue } from "./job-queue";

describe("JobQueue", () => {
  it("uses memory driver when REDIS_URL is not configured", async () => {
    const queue = new JobQueue();
    expect(queue.driver).toBe("memory");

    const received: string[] = [];
    queue.register<{ msg: string }>("echo", async ({ msg }) => {
      received.push(msg);
    });

    queue.enqueue("echo", { msg: "hello" });
    await queue.drain();

    expect(received).toEqual(["hello"]);
    await queue.onApplicationShutdown();
  });

  it("retries failing jobs up to configured attempts", async () => {
    const queue = new JobQueue();
    const handler = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("transient"))
      .mockResolvedValueOnce(undefined);

    queue.register("flaky", handler);
    queue.enqueue("flaky", {}, { attempts: 2 });
    await queue.drain();

    expect(handler).toHaveBeenCalledTimes(2);
    await queue.onApplicationShutdown();
  });

  it("supports delayed jobs and clears pending timers on shutdown", async () => {
    const queue = new JobQueue();
    const received: number[] = [];
    queue.register<{ n: number }>("delayed", async ({ n }) => {
      received.push(n);
    });

    queue.enqueue("delayed", { n: 1 }, { delayMs: 25 });
    await new Promise((r) => setTimeout(r, 60));
    await queue.drain();
    expect(received).toEqual([1]);

    queue.enqueue("delayed", { n: 2 }, { delayMs: 5000 });
    await queue.onApplicationShutdown();
    expect(received).toEqual([1]);
  });
});
