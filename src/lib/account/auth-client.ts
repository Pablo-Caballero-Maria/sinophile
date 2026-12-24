/**
 * Better Auth from the browser (src/server/auth.ts is the server): sign up, sign in by username,
 * sign out and delete the account, against /api/auth/* on this same origin. They're four plain
 * requests, so its client library isn't needed. The session is Better Auth's HttpOnly cookie.
 * Failures become ApiErrors with a Spanish message, like the rest of the API.
 */
import { ApiError } from "./api.ts";
import { accountEmail, normalizeUsername, type Credentials } from "./types.ts";

/** Spanish messages for Better Auth's error codes (the ones these calls can return). */
const MESSAGES: Record<string, string> = {
  INVALID_USERNAME_OR_PASSWORD: "Usuario o contraseña incorrectos.",
  INVALID_PASSWORD: "La contraseña no es correcta.",
  USERNAME_IS_ALREADY_TAKEN: "Ese nombre de usuario ya existe. Elige otro.",
  USER_ALREADY_EXISTS: "Ese nombre de usuario ya existe. Elige otro.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Ese nombre de usuario ya existe. Elige otro.",
  USERNAME_TOO_SHORT: "El nombre de usuario es demasiado corto.",
  USERNAME_TOO_LONG: "El nombre de usuario es demasiado largo.",
  INVALID_USERNAME: "El nombre de usuario solo puede tener letras sin tildes, números, «.», «-» y «_».",
  PASSWORD_TOO_SHORT: "La contraseña es demasiado corta.",
  PASSWORD_TOO_LONG: "La contraseña es demasiado larga.",
  ACCOUNT_LOCKED: "Demasiados intentos fallidos. Espera unos minutos y vuelve a probarlo.",
};

interface AuthFailure {
  status: number;
  code?: string | undefined;
}

/** The Spanish message for a Better Auth error. */
export function authErrorMessage({ status, code }: AuthFailure): string {
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (status === 0) return "No hay conexión con el servidor.";
  if (status === 429) return "Demasiados intentos. Espera un momento y vuelve a probarlo.";
  return `El servidor respondió ${status}.`;
}

/** Calls one of Better Auth's endpoints; an error answer (or a network failure) becomes an ApiError. */
async function post(endpoint: string, body: Record<string, string> = {}): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, authErrorMessage({ status: 0 }));
  }
  if (response.ok) return;
  const failure = (await response.json().catch(() => null)) as { code?: string } | null;
  throw new ApiError(response.status, authErrorMessage({ status: response.status, code: failure?.code }));
}

export const auth = {
  signUp: ({ username, password }: Credentials) => {
    const name = normalizeUsername(username);
    // The server derives name and e-mail from the username too (accountEmail); they're sent
    // because Better Auth's sign-up requires them.
    return post("sign-up/email", { username: name, name, email: accountEmail(name), password });
  },
  signIn: ({ username, password }: Credentials) =>
    post("sign-in/username", { username: normalizeUsername(username), password }),
  signOut: () => post("sign-out"),
  deleteAccount: (password: string) => post("delete-user", { password }),
};
