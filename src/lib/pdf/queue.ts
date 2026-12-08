import { ServiceError } from "@/lib/security/request";

export const DEFAULT_PDF_CONCURRENCY = 1;
export interface QueueOptions { owner?: string; signal?: AbortSignal; waitMs?: number }

export interface ConcurrencyLimiter {
  run<T>(task: () => Promise<T>, options?: QueueOptions): Promise<T>;
  activeCount(): number;
  pendingCount(): number;
}

export function createConcurrencyLimiter(
  maxConcurrency: number = DEFAULT_PDF_CONCURRENCY,
): ConcurrencyLimiter {
  if (!Number.isInteger(maxConcurrency) || maxConcurrency < 1) {
    throw new Error("maxConcurrency must be a positive integer");
  }

  let active = 0;
  const waiters: Array<{ owner: string; start: () => void }> = [];

  function release(): void {
    active -= 1;
    const next = waiters.shift();
    if (next) {
      active += 1;
      next.start();
    }
  }

  return {
    async run<T>(task: () => Promise<T>, options: QueueOptions = {}): Promise<T> {
      if (options.signal?.aborted) throw new ServiceError(499, "cancelled", "Document job cancelled.");
      const owner = options.owner ?? "anonymous";
      if (active >= maxConcurrency) {
        if (waiters.length >= 8 || waiters.filter((w) => w.owner === owner).length >= 2) {
          throw new ServiceError(429, "capacity_limit", "Document queue is full. Please retry shortly.");
        }
        await new Promise<void>((resolve, reject) => {
          const remove = () => { const i = waiters.indexOf(entry); if (i >= 0) waiters.splice(i, 1); };
          const clean = () => { clearTimeout(timer); options.signal?.removeEventListener("abort", abort); };
          const abort = () => { remove(); clean(); reject(new ServiceError(499, "cancelled", "Document job cancelled.")); };
          const entry = { owner, start: () => { clean(); resolve(); } };
          const timer = setTimeout(() => {
            remove(); clean(); reject(new ServiceError(429, "queue_expired", "Document queue wait expired. Please retry."));
          }, options.waitMs ?? 30_000);
          options.signal?.addEventListener("abort", abort, { once: true });
          waiters.push(entry);
        });
      } else {
        active += 1;
      }

      try {
        if (options.signal?.aborted) throw new ServiceError(499, "cancelled", "Document job cancelled.");
        return await task();
      } finally {
        release();
      }
    },
    activeCount(): number {
      return active;
    },
    pendingCount(): number {
      return waiters.length;
    },
  };
}
