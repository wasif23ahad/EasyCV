export const DEFAULT_PDF_CONCURRENCY = 2;

export interface ConcurrencyLimiter {
  run<T>(task: () => Promise<T>): Promise<T>;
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
  const waiters: Array<() => void> = [];

  function release(): void {
    active -= 1;
    const next = waiters.shift();
    if (next) {
      active += 1;
      next();
    }
  }

  return {
    async run<T>(task: () => Promise<T>): Promise<T> {
      if (active >= maxConcurrency) {
        await new Promise<void>((resolve) => {
          waiters.push(resolve);
        });
      } else {
        active += 1;
      }

      try {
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
