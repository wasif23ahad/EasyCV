import { describe, expect, it } from "vitest";
import {
  DEFAULT_PDF_CONCURRENCY,
  createConcurrencyLimiter,
} from "./queue";

describe("PDF concurrency limiter", () => {
  it("bounds global and per-owner waiting and removes expired/cancelled jobs", async () => {
    const limiter = createConcurrencyLimiter();
    let release!: () => void;
    const active = limiter.run(() => new Promise<void>((r) => { release = r; }));
    const first = limiter.run(async () => 1, { owner: "a" });
    const second = limiter.run(async () => 2, { owner: "a" });
    await expect(limiter.run(async () => 3, { owner: "a" })).rejects.toMatchObject({ status: 429 });
    const abort = new AbortController();
    const cancelled = limiter.run(async () => 4, { owner: "b", signal: abort.signal });
    const cancelledCheck = expect(cancelled).rejects.toMatchObject({ code: "cancelled" });
    abort.abort(); await cancelledCheck;
    await expect(limiter.run(async () => 5, { owner: "b", waitMs: 1 })).rejects.toMatchObject({ code: "queue_expired" });
    const others = Array.from({ length: 6 }, (_, i) => limiter.run(async () => i, { owner: `u${i}` }));
    expect(limiter.pendingCount()).toBe(8);
    await expect(limiter.run(async () => 9, { owner: "last" })).rejects.toMatchObject({ status: 429 });
    release(); await Promise.all([active, first, second, ...others]);
    expect(limiter.pendingCount()).toBe(0);
  });
  it("caps parallel work to concurrency=2 and runs queued tasks in FIFO order", async () => {
    expect(DEFAULT_PDF_CONCURRENCY).toBe(1);
    const limiter = createConcurrencyLimiter(2);

    let peakActive = 0;
    const startOrder: number[] = [];

    const gates = Array.from({ length: 5 }, () => {
      let release!: () => void;
      const promise = new Promise<void>((resolve) => {
        release = resolve;
      });
      return { promise, release };
    });

    const tasks = gates.map((gate, idx) =>
      limiter.run(async () => {
        startOrder.push(idx);
        peakActive = Math.max(peakActive, limiter.activeCount());
        await gate.promise;
        return idx * 10;
      }, { owner: String(idx) }),
    );

    await Promise.resolve();
    expect(limiter.activeCount()).toBe(2);
    expect(limiter.pendingCount()).toBe(3);

    gates[0]?.release();
    await new Promise((r) => setTimeout(r, 5));
    expect(limiter.activeCount()).toBe(2);
    expect(limiter.pendingCount()).toBe(2);

    for (const gate of gates.slice(1)) {
      gate.release();
    }

    const results = await Promise.all(tasks);
    expect(peakActive).toBe(2);
    expect(startOrder).toEqual([0, 1, 2, 3, 4]);
    expect(results).toEqual([0, 10, 20, 30, 40]);
    expect(limiter.activeCount()).toBe(0);
    expect(limiter.pendingCount()).toBe(0);
  });

  it("releases concurrency slots even when a task throws", async () => {
    const limiter = createConcurrencyLimiter(1);

    await expect(
      limiter.run(async () => {
        throw new Error("render boom");
      }),
    ).rejects.toThrow("render boom");

    expect(limiter.activeCount()).toBe(0);
    const nextValue = await limiter.run(async () => "recovered");
    expect(nextValue).toBe("recovered");
  });
});
