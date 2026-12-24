/**
 * Shapes and rules shared by the browser, the API (src/server/api.ts) and Better Auth's configuration
 * (src/server/auth.ts). Pure: no browser or Node APIs.
 */
import type { Progress } from "../progress/model.ts";
import type { Settings } from "../settings/model.ts";

export interface PublicUser {
  username: string;
}

/** GET /api/account and the answer of login/register. */
export interface AccountPayload {
  /** null = not signed in (guest). */
  user: PublicUser | null;
  progress?: Progress;
  settings?: Settings;
}

export interface Credentials {
  username: string;
  password: string;
}

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;
const USERNAME_RE = /^[a-z0-9._-]+$/;

/** Usernames are case-insensitive: "Pablo " and "pablo" are the same account. */
export const normalizeUsername = (raw: string): string => raw.trim().toLowerCase();

/** Spanish error message for an invalid username, or null when it is acceptable. */
export function usernameError(username: string): string | null {
  const name = normalizeUsername(username);
  if (name.length < USERNAME_MIN || name.length > USERNAME_MAX)
    return `El nombre de usuario debe tener entre ${USERNAME_MIN} y ${USERNAME_MAX} caracteres.`;
  return USERNAME_RE.test(name)
    ? null
    : "El nombre de usuario solo puede tener letras sin tildes, números, «.», «-» y «_».";
}

const passwordError = (password: string): string | null =>
  password.length < PASSWORD_MIN
    ? `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`
    : password.length > PASSWORD_MAX
      ? "La contraseña es demasiado larga."
      : null;

/** Spanish error message for invalid credentials, or null when they are acceptable. */
export const credentialsError = (username: string, password: string): string | null =>
  usernameError(username) ?? passwordError(password);

/** What the account form holds (`repeat` is only shown when creating an account). */
export interface AuthFormInput {
  username: string;
  password: string;
  repeat: string;
}

/** The problem of each field, in Spanish (none: the form can be sent). */
export type FormErrors = Partial<Record<keyof AuthFormInput, string>>;

const problems = (found: Record<string, string | null | false>): FormErrors =>
  Object.fromEntries(Object.entries(found).filter(([, message]) => message)) as FormErrors;

export const EMPTY_PASSWORD = "Escribe tu contraseña.";

/** Signing in: just not empty (the server says whether they're right). */
export const signInErrors = ({ username, password }: AuthFormInput): FormErrors =>
  problems({
    username: !username.trim() && "Escribe tu nombre de usuario.",
    password: !password && EMPTY_PASSWORD,
  });

/** Creating an account: valid credentials, the password typed twice. */
export const signUpErrors = ({ username, password, repeat }: AuthFormInput): FormErrors =>
  problems({
    username: usernameError(username),
    password: passwordError(password),
    repeat: password !== repeat && "Las contraseñas no coinciden.",
  });

/**
 * The e-mail address Better Auth requires for every account. sinophile accounts have none, so it is
 * derived from the (unique) username, on the reserved `.invalid` domain: it can never receive mail.
 */
export const accountEmail = (username: string): string => `${normalizeUsername(username)}@sinophile.invalid`;
