/**
 * Small helpers shared by the API's handlers (server only): plain web Requests and Responses.
 */

/** An error whose message can be shown to the user (in Spanish). */
export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** JSON response that is never cached. */
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Reads a JSON object body.
 * Requiring `Content-Type: application/json` is also the CSRF defence: a page
 * on another site cannot send it without a CORS preflight, which is not allowed.
 */
export async function readJson(request: Request, maxBytes = 100_000): Promise<Record<string, unknown>> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new HttpError(415, "La petición debe ser JSON.");
  }
  const text = await request.text();
  if (Buffer.byteLength(text) > maxBytes)
    throw new HttpError(413, "Los datos enviados son demasiado grandes.");
  let body: unknown;
  try {
    body = JSON.parse(text || "{}");
  } catch {
    throw new HttpError(400, "JSON no válido.");
  }
  if (!isObject(body)) throw new HttpError(400, "Se esperaba un objeto JSON.");
  return body;
}

/** The object in `field` of a JSON body; without it, a 400 with the message `missing`. */
export async function readField(
  request: Request,
  field: string,
  missing: string,
  maxBytes?: number,
): Promise<Record<string, unknown>> {
  const value = (await readJson(request, maxBytes))[field];
  if (!isObject(value)) throw new HttpError(400, missing);
  return value;
}
