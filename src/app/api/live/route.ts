export async function GET(): Promise<Response> {
  return Response.json({ status: "ok", app: "easycv" }, { headers: { "Cache-Control": "no-store" } });
}
