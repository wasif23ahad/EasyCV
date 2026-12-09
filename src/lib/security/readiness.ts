export async function checkReadiness(database: () => Promise<unknown>, worker: () => Promise<boolean>) {
  const [dbResult, workerResult] = await Promise.allSettled([database(), worker()]);
  const databaseReady = dbResult.status === "fulfilled";
  const workerReady = workerResult.status === "fulfilled" && workerResult.value;
  return { status: databaseReady && workerReady ? "ok" : "unavailable", database: databaseReady ? "connected" : "unavailable", worker: workerReady ? "available" : "unavailable" } as const;
}
