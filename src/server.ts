import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { validateFieldImport } from "./domain.js";

const maximumBodyBytes = 2_097_152;

export function createApp(): Server {
  return createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://localhost");
      if (request.method === "GET" && url.pathname === "/health") {
        return send(response, 200, { status: "ok", service: "eco-agriculture-import-validator" });
      }
      if (request.method === "POST" && url.pathname === "/imports/validate") {
        const body = await readJson(request);
        if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as Record<string, unknown>).csv !== "string") {
          return send(response, 400, { error: "request must contain a csv string" });
        }
        return send(response, 200, validateFieldImport((body as { csv: string }).csv));
      }
      return send(response, 404, { error: "not found" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "invalid request";
      return send(response, message === "request body too large" ? 413 : 400, { error: message });
    }
  });
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  let text = "";
  let bytes = 0;
  for await (const chunk of request) {
    const data = typeof chunk === "string" ? chunk : Buffer.from(chunk);
    bytes += Buffer.byteLength(data);
    if (bytes > maximumBodyBytes) throw new Error("request body too large");
    text += data;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("request body must be valid JSON");
  }
}

function send(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4174);
  createApp().listen(port, "127.0.0.1", () => {
    console.log(`eco-agriculture-import-validator listening on http://127.0.0.1:${port}`);
  });
}
