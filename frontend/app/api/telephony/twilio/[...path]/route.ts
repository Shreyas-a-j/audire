import { PREVIEW_MODE } from "../../../../../lib/preview/config";
import { NextRequest } from "next/server";
import { readProxyBody } from "../../../../../lib/proxy-body";
export const dynamic = "force-dynamic";
const uuid = /^[a-fA-F0-9-]{36}$/;
function failure(status: number, code: string, message: string) {
  const requestId = crypto.randomUUID();
  return Response.json(
    { error: { code, message, details: null, request_id: requestId } },
    {
      status,
      headers: { "Cache-Control": "no-store", "X-Request-ID": requestId },
    },
  );
}
async function forward(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if (PREVIEW_MODE) return failure(404, "preview_only", "This browser preview has no backend or provider API.");
  const { path } = await context.params;
  const valid =
    (path.length === 2 && ["status", "media"].includes(path[0])) ||
    (path.length === 3 &&
      ["voice", "digits"].includes(path[0]) &&
      /^\d{1,2}$/.test(path[2]));
  if (
    !valid ||
    !uuid.test(path[1]) ||
    (request.method === "GET") !== (path[0] === "media")
  )
    return failure(404, "not_found", "Unknown provider endpoint.");
  let body: string | undefined;
  const headers = new Headers();
  if (request.method === "POST") {
    if (
      !request.headers
        .get("content-type")
        ?.startsWith("application/x-www-form-urlencoded") ||
      Number(request.headers.get("content-length") ?? 0) > 64000
    )
      return failure(
        400,
        "invalid_provider_form",
        "Use a bounded provider form body.",
      );
    const input = await readProxyBody(request, 64000);
    if (!input.ok)
      return failure(
        input.status,
        "invalid_provider_body",
        "Provider body is invalid or too large.",
      );
    body = input.text;
    headers.set("Content-Type", "application/x-www-form-urlencoded");
    headers.set(
      "X-Twilio-Signature",
      request.headers.get("x-twilio-signature") ?? "",
    );
  } else if (request.headers.get("range"))
    headers.set("Range", request.headers.get("range")!);
  try {
    const response = await fetch(
      `${process.env.BACKEND_URL ?? "http://localhost:8000"}/api/v1/telephony/twilio/${path.join("/")}${request.nextUrl.search}`,
      {
        method: request.method,
        headers,
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      },
    );
    const output = new Headers({ "Cache-Control": "private, no-store" });
    for (const name of [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "x-request-id",
    ]) {
      const value = response.headers.get(name);
      if (value) output.set(name, value);
    }
    return new Response(await response.arrayBuffer(), {
      status: response.status,
      headers: output,
    });
  } catch {
    return failure(
      502,
      "provider_backend_unavailable",
      "Provider service is unavailable.",
    );
  }
}
export { forward as POST, forward as GET };
