/**
 * The entry of the API's Vercel function (and of the local server): from Node's request and
 * response to the web's. The connection to the database is opened while the first request comes in.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { handleApi } from "./api.ts";
import { getDatabase } from "./db.ts";

getDatabase().catch(() => {}); // told to the requests that need it

async function readBody(message: IncomingMessage): Promise<Buffer<ArrayBuffer>> {
  const chunks: Buffer[] = [];
  for await (const chunk of message) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

export default async function handler(message: IncomingMessage, response: ServerResponse): Promise<void> {
  const headers = new Headers();
  for (const [name, value] of Object.entries(message.headers))
    for (const one of [value ?? []].flat()) headers.append(name, one);
  const protocol = headers.get("x-forwarded-proto")?.split(",")[0] ?? "http";
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? "localhost";
  const { method = "GET" } = message;
  const answer = await handleApi(
    new Request(new URL(message.url ?? "/", `${protocol}://${host}`), {
      method,
      headers,
      body: method === "GET" || method === "HEAD" ? undefined : await readBody(message),
    }),
  );
  response.statusCode = answer.status;
  answer.headers.forEach((value, name) => {
    if (name !== "set-cookie") response.setHeader(name, value);
  });
  const cookies = answer.headers.getSetCookie();
  if (cookies.length) response.setHeader("Set-Cookie", cookies);
  response.end(Buffer.from(await answer.arrayBuffer()));
}
