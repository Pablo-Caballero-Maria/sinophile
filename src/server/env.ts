/** The server's environment variables, checked (server only) when the first request needs them. */

export interface ServerEnv {
  MONGODB_URI: string;
  MONGODB_DB: string;
  /** Signs the session cookies. `openssl rand -base64 32` gives 44 characters. */
  BETTER_AUTH_SECRET?: string;
  /** "off" turns Better Auth's per-IP limit off (the end-to-end tests: every browser shares one IP). */
  AUTH_RATE_LIMIT: "on" | "off";
}

/** Reads the environment; throws one error listing every problem. */
export function parseEnv(env: Readonly<Record<string, string | undefined>> = process.env): ServerEnv {
  const { MONGODB_URI, MONGODB_DB, BETTER_AUTH_SECRET, AUTH_RATE_LIMIT = "on", VERCEL_ENV } = env;
  const deployed = VERCEL_ENV !== undefined && VERCEL_ENV !== "development";
  const problems = [
    MONGODB_URI === undefined
      ? "Falta la variable de entorno MONGODB_URI."
      : !/^mongodb(\+srv)?:\/\//.test(MONGODB_URI) &&
        "MONGODB_URI debe empezar por mongodb:// o mongodb+srv://.",
    BETTER_AUTH_SECRET
      ? BETTER_AUTH_SECRET.length < 32 && "BETTER_AUTH_SECRET debe tener al menos 32 caracteres."
      : deployed && "Falta la variable de entorno BETTER_AUTH_SECRET (obligatoria en Vercel).",
    AUTH_RATE_LIMIT !== "on" && AUTH_RATE_LIMIT !== "off" && "AUTH_RATE_LIMIT debe ser «on» u «off».",
  ].filter(Boolean);
  if (problems.length) throw new Error(problems.join(" "));
  return {
    MONGODB_URI: MONGODB_URI!,
    MONGODB_DB: MONGODB_DB || "sinophile",
    ...(BETTER_AUTH_SECRET && { BETTER_AUTH_SECRET }),
    AUTH_RATE_LIMIT: AUTH_RATE_LIMIT as ServerEnv["AUTH_RATE_LIMIT"],
  };
}

let cached: ServerEnv | undefined;
/** The process's environment, read once. */
export const serverEnv = (): ServerEnv => (cached ??= parseEnv());

/** What signs the session cookies; without the variable (only outside Vercel), one that is no secret at all. */
export const authSecret = (): string =>
  serverEnv().BETTER_AUTH_SECRET ?? "sinophile-development-only-secret-0123456789";
