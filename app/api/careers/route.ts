import { execFile } from "node:child_process";
import path from "node:path";

export const runtime = "nodejs";

export async function POST(request: Request) {
  // Exported cPanel sites run the PHP endpoint. Hosted Next builds submit to that same endpoint.
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ error: "Use the form on the APAR careers page." }, { status: 404 });
  }
  const origin = request.headers.get("origin");
  const forwardedLocalOrigin = `http://${request.headers.get("host")}`;
  if (origin && origin !== new URL(request.url).origin && origin !== forwardedLocalOrigin) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") {
    return Response.json({ error: "Unsupported application format." }, { status: 415 });
  }
  const maxBytes = 32768;
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: "Missing application." }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return Response.json({ error: "Application is too long." }, { status: 413 });
    }
    chunks.push(value);
  }
  try {
    const output = await new Promise<string>((resolve, reject) => {
      const child = execFile("php", [path.join(process.cwd(), "scripts/careers-preview.php")], { timeout: 15000 },
        (error, stdout) => error ? reject(error) : resolve(stdout));
      child.stdin?.on("error", reject);
      child.stdin?.end(Buffer.concat(chunks));
    });
    const [status, body] = JSON.parse(output);
    return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The local application preview is unavailable." }, { status: 503 });
  }
}
