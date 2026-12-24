/**
 * The app's API, as one function from a Request to its Response:
 *
 *   GET    /api/account             → { user: null } for guests, or { user, progress, settings }
 *   POST   /api/progress { patch }  → merges the changed part of the progress into the account
 *   DELETE /api/progress {}         → resets the account's progress
 *   PUT    /api/settings { settings } → replaces the account's preferences
 *   *      /api/auth/*              → Better Auth (auth.ts), loaded only when it's asked for
 *
 * scripts/build.ts makes a Vercel function of it (function.ts); the local server runs the same one.
 */
import { reviveProgress } from "../lib/progress/model.ts";
import { accountPayload, mergeIntoProgress, resetProgress, saveSettings } from "./account.ts";
import { getDatabase } from "./db.ts";
import { HttpError, json, readField, readJson } from "./http.ts";
import { readSession, type SignedIn } from "./session.ts";

type Handler = (request: Request) => Promise<Response>;

/** A handler for signed-in users: `read` checks the body before anything is asked of the database. */
const signedIn =
  <T>(
    read: (request: Request) => Promise<T>,
    handle: (account: SignedIn, body: T) => Promise<unknown>,
  ): Handler =>
  async (request) => {
    const body = await read(request);
    const { account, headers } = await readSession(getDatabase, request.headers);
    if (!account) throw new HttpError(401, "Tu sesión ha caducado. Vuelve a iniciar sesión.");
    return json(await handle(account, body), 200, headers);
  };

const ROUTES: Record<string, Partial<Record<string, Handler>>> = {
  "/api/account": {
    GET: async (request) => {
      const { account, headers } = await readSession(getDatabase, request.headers);
      return json(account ? accountPayload(account) : { user: null }, 200, headers);
    },
  },
  "/api/progress": {
    POST: signedIn(
      // The changed part (an imported backup can be large); reviveProgress keeps only its well-formed values.
      (request) => readField(request, "patch", "Falta el progreso que guardar.", 2_000_000),
      async ({ user, progress }, patch) => {
        await mergeIntoProgress(await getDatabase(), user._id, progress, reviveProgress(patch));
        return { ok: true };
      },
    ),
    DELETE: signedIn(readJson, async ({ user }) => {
      await resetProgress(await getDatabase(), user._id);
      return { ok: true };
    }),
  },
  "/api/settings": {
    PUT: signedIn(
      (request) => readField(request, "settings", "Faltan los ajustes que guardar."),
      async ({ user }, settings) => ({
        settings: await saveSettings(await getDatabase(), user._id, settings),
      }),
    ),
  },
};

/** HttpErrors become `{ error }` answers, anything else a generic 500. */
export async function handleApi(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  try {
    if (pathname.startsWith("/api/auth/")) return await (await import("./auth.ts")).handleAuth(request);
    const methods = ROUTES[pathname];
    if (!methods) return json({ error: "No existe." }, 404);
    const handler = methods[request.method];
    if (!handler)
      return json({ error: "Método no permitido." }, 405, { Allow: Object.keys(methods).join(", ") });
    return await handler(request);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error("[api]", request.method, pathname, error);
    return json({ error: "Error del servidor. Inténtalo de nuevo en un momento." }, 500);
  }
}
