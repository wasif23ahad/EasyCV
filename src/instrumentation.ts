export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startPdfMaintenance } = await import("@/lib/pdf/maintenance");
    startPdfMaintenance();
  }
}
