import { ZodError } from "zod";
import { version } from "../package.json";
import { authenticate } from "../server/auth";
import { bootstrap, push, SyncConflict } from "../server/sync";
import { MAX_REQUEST_BYTES } from "../src/infrastructure/sync/protocol";
// Only two authenticated endpoints. No scheduler, health probe, polling or public SQL access.
export default {
  async fetch(request: Request): Promise<Response> {
    const requestId = crypto.randomUUID();
    const origin = request.headers.get("origin");
    const allowed = (process.env.ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim());
    const headers = new Headers({
      "Cache-Control": "no-store",
      "X-Fabric-Ledger-Version": version,
      "X-Request-Id": requestId,
      "Access-Control-Expose-Headers": "X-Fabric-Ledger-Version, X-Request-Id",
      Vary: "Origin",
      "Access-Control-Allow-Headers": "authorization, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Max-Age": "600",
    });
    if (origin && !allowed.includes(origin))
      return new Response(null, { status: 403, headers });
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    const reply = (body: unknown, status = 200) =>
      Response.json(body, { status, headers });
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    if (
      request.method !== "POST" ||
      !["/api/v1/bootstrap", "/api/v1/sync/push"].includes(path)
    )
      return reply({ error: "Not found" }, 404);
    try {
      const owner = await authenticate(request);
      if (!owner) return reply({ error: "Sign in again to synchronize." }, 401);
      const length = Number(request.headers.get("content-length") ?? 0);
      if (length > MAX_REQUEST_BYTES)
        return reply({ error: "Import is too large." }, 413);
      // Enforce size even if content-length is absent or incorrect.
      const reader = request.body?.getReader();
      if (!reader) return reply({ error: "Missing body" }, 400);
      let size = 0;
      const chunks: Uint8Array[] = [];
      for (; ;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_REQUEST_BYTES) {
          await reader.cancel();
          return reply({ error: "Import is too large." }, 413);
        }
        chunks.push(value);
      }
      const input = JSON.parse(
        Buffer.concat(chunks).toString("utf8"),
      ) as unknown;
      return reply(
        path.endsWith("/bootstrap")
          ? await bootstrap(owner, input)
          : await push(owner, input),
      );
    } catch (error) {
      // Log only known routes, error categories and schema paths. Never log raw
      // error messages, SQL statements, request bodies, identities or tokens.
      const context = { requestId, version, endpoint: path };
      if (error instanceof SyncConflict) {
        console.warn("Fabric Ledger conflict", { ...context, status:409 });
        return reply({ error: error.message, requestId }, 409);
      }
      if (error instanceof ZodError || error instanceof SyntaxError) {
        const issues = error instanceof ZodError ? error.issues.slice(0, 8).map(issue => ({
          code: issue.code,
          path: issue.path.slice(0, 8).map(part => typeof part === "number" ? "[]" : /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(part) ? part : "field").join("."),
        })) : [{ code:"invalid_json", path:"" }];
        console.warn("Fabric Ledger invalid request", { ...context, status:400, issues });
        return reply({ error: "Invalid request.", requestId }, 400);
      }
      const databaseCode = (value: unknown): string | undefined => {
        if (typeof value !== "object" || value === null || !("code" in value)) return undefined;
        return typeof value.code === "string" && /^[0-9A-Z]{5}$/.test(value.code) ? value.code : undefined;
      };
      console.error("Fabric Ledger API failed", {
        ...context, status:503, category:error instanceof Error ? error.name : "UnknownError",
        sqlState:databaseCode(error) ?? databaseCode(error instanceof Error ? error.cause : undefined),
      });
      return reply(
        { error: "Cloud service unavailable. Local records are safe.", requestId },
        503,
      );
    }
  },
};
