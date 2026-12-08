import { z } from "zod";
export const workerJobSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pdf"), url: z.string().url(), pageSize: z.enum(["A4", "Letter"]) }),
  z.object({ kind: z.literal("import"), sourceType: z.enum(["pdf", "docx", "paste"]), bytes: z.string().max(7_000_000).optional(), text: z.string().max(200_000).optional(), fileName: z.string().max(180).nullable().optional() }),
]);
export type WorkerJob = z.infer<typeof workerJobSchema>;
