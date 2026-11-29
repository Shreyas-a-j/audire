import { PREVIEW_MODE } from "../../../../lib/preview/config";
import { NextRequest } from "next/server";
import {
  allowedApiPath,
  localDemoHost,
  sameOriginMutation,
} from "../../../../lib/proxy-policy";
import { readProxyBody } from "../../../../lib/proxy-body";
export const dynamic = "force-dynamic";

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
async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if (PREVIEW_MODE) return failure(404, "preview_only", "This browser preview has no backend or provider API.");
  const { path } = await context.params;
  if (!localDemoHost(request.headers.get("host")))
    return failure(
      403,
      "local_demo_required",
      "The demonstration API requires a localhost host.",
    );
  if (!allowedApiPath(path))
    return failure(404, "http_404", "Unknown application API.");
  if (
    !sameOriginMutation(
      request.method,
      request.headers.get("origin"),
      request.headers.get("host"),
      request.nextUrl.protocol,
    )
  ) {
    return failure(
      403,
      "origin_rejected",
      "Cross-origin writes are not permitted.",
    );
  }
  const headers = new Headers({ Accept: "application/json" });
  const token = request.cookies.get("audire_demo")?.value;
  const pilotToken = request.cookies.get("audire_pilot")?.value;
  const cookie = [
    token ? `audire_demo=${encodeURIComponent(token)}` : "",
    pilotToken ? `audire_pilot=${encodeURIComponent(pilotToken)}` : "",
  ]
    .filter(Boolean)
    .join("; ");
  if (cookie) headers.set("Cookie", cookie);
  const range = request.headers.get("range");
  if (range && path.at(-1) === "audio") headers.set("Range", range);
  let body: string | undefined;
  if (!["GET", "HEAD"].includes(request.method)) {
    if (
      request.headers.get("content-length") &&
      Number(request.headers.get("content-length")) > 1_000_000
    )
      return failure(413, "request_too_large", "Request is too large.");
    const input = await readProxyBody(request, 1_000_000);
    if (!input.ok)
      return failure(
        input.status,
        "invalid_request_body",
        input.status === 413
          ? "Request is too large."
          : "Request body is invalid.",
      );
    body = input.text;
    if (
      body &&
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return failure(415, "json_required", "Use a JSON request body.");
    headers.set("Content-Type", "application/json");
  }
  try {
    const base = process.env.BACKEND_URL ?? "http://localhost:8000";
    const upstream = await fetch(
      `${base}/api/v1/${path.join("/")}${request.nextUrl.search}`,
      {
        method: request.method,
        headers,
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(45000),
      },
    );
    const responseHeaders = new Headers({
      "Cache-Control": "private, no-store",
    });
    for (const name of [
      "content-type",
      "x-request-id",
      "content-length",
      "content-range",
      "accept-ranges",
    ]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    for (const cookie of upstream.headers.getSetCookie())
      responseHeaders.append("Set-Cookie", cookie);
    return new Response(
      upstream.status === 204 ? null : await upstream.arrayBuffer(),
      { status: upstream.status, headers: responseHeaders },
    );
  } catch {
    return failure(
      502,
      "backend_unavailable",
      "The school service is unavailable. Your changes were not confirmed; please retry.",
    );
  }
}
export {
  proxy as GET,
  proxy as POST,
  proxy as PATCH,
  proxy as PUT,
  proxy as DELETE,
};
