/**
 * Typed calls to the app's own API (src/server/api.ts: the account's data). Every request is JSON
 * (the server requires it: CSRF defence) and errors carry the server's Spanish message. Signing
 * up, in and out goes through Better Auth instead (auth-client.ts).
 */
import type { Progress } from "../progress/model";
import type { Settings } from "../settings/model";
import type { AccountPayload } from "./types";

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const send = (method: string, path: string, body: unknown = {}, keepalive = false): Promise<Response> =>
  fetch(path, {
    method,
    headers: method === "GET" ? undefined : { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
    keepalive,
  });

async function answer<T>(sent: Promise<Response>): Promise<T> {
  let response: Response;
  try {
    response = await sent;
  } catch {
    throw new ApiError(0, "No hay conexión con el servidor.");
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok)
    throw new ApiError(response.status, data?.error ?? `El servidor respondió ${response.status}.`);
  return data as T;
}

export const api = {
  /** The account; `asked`: its answer, when it was already asked for (by the page's HTML). */
  account: (asked?: Promise<Response>) => answer<AccountPayload>(asked ?? send("GET", "/api/account")),
  saveProgress: (patch: Progress, keepalive = false) =>
    answer<{ ok: true }>(send("POST", "/api/progress", { patch }, keepalive)),
  resetProgress: () => answer<{ ok: true }>(send("DELETE", "/api/progress")),
  saveSettings: (settings: Settings, keepalive = false) =>
    answer<{ settings: Settings }>(send("PUT", "/api/settings", { settings }, keepalive)),
};
