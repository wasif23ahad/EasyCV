import { expect, test } from "@playwright/test";

test("private worker authenticates, rejects unsafe targets and recovers after child failure", async ({ request }) => {
  const worker = process.env.DOCUMENT_WORKER_URL!;
  const headers = { authorization: `Bearer ${process.env.WORKER_AUTH_SECRET!}` };
  expect((await request.get(`${worker}/health`)).status()).toBe(401);
  expect((await request.post(`${worker}/job`, { headers, data: { kind: "pdf", url: "http://example.invalid/render/cv/test", pageSize: "A4" } })).status()).toBe(422);
  const app = new URL(test.info().project.use.baseURL!).origin;
  expect((await request.post(`${worker}/job`, { headers, data: { kind: "pdf", url: `${app}/render/cv/missing-fixture`, pageSize: "A4" } })).status()).toBe(503);
  const recovered = await request.post(`${worker}/job`, { headers, data: { kind: "import", sourceType: "paste", text: "Worker Fixture\nworker@example.com\nExperience\nEngineer" } });
  expect(recovered.status()).toBe(200);
  expect((await recovered.json()).document.basics.fullName).toBe("Worker Fixture");
  expect((await request.get(`${worker}/health`, { headers })).status()).toBe(200);
});
