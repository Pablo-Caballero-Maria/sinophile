/**
 * Who is signed in, from Better Auth's session cookie, and their account in the same trip to the
 * database (server only). Better Auth creates and ends the sessions (auth.ts); this only reads
 * them, by its rules, so the requests for the account's data don't have to load it nor to
 * ask the database for the session, the user and the progress one after another:
 *
 * - the cookie holds the session's token and its HMAC-SHA256 with BETTER_AUTH_SECRET;
 * - the session is in the `session` collection until it expires (SESSION_DAYS after its last
 *   renewal, which is done at most once a day, sending the cookie again).
 *
 * api.test.ts checks it with sessions made, ended and signed by Better Auth.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { AuthUserDoc, Database, ProgressDoc, SessionDoc } from "./db.ts";
import { authSecret } from "./env.ts";

export const AUTH_COOKIE_PREFIX = "sinophile";
/** The session's cookie: over HTTPS, with the prefix that keeps other origins from setting it. */
export const SESSION_COOKIES = [
  `__Secure-${AUTH_COOKIE_PREFIX}.session_token`,
  `${AUTH_COOKIE_PREFIX}.session_token`,
] as const;
export const SESSION_DAYS = 180;
/** A session is renewed when it's used and its last renewal is older than this. */
export const RENEWAL_SECONDS = 86_400;

const DAY = 86_400_000;

interface Cookie {
  name: string;
  value: string;
}

function readCookies(headers: Headers): Cookie[] {
  return (headers.get("cookie") ?? "").split(";").flatMap((part) => {
    const at = part.indexOf("=");
    return at < 0 ? [] : [{ name: part.slice(0, at).trim(), value: part.slice(at + 1).trim() }];
  });
}

/** The token of a session cookie, if its signature is right. */
function verify(cookie: string): string | null {
  let value: string;
  try {
    value = decodeURIComponent(cookie);
  } catch {
    return null;
  }
  const at = value.lastIndexOf(".");
  if (at < 1) return null;
  const token = value.slice(0, at);
  const given = Buffer.from(value.slice(at + 1), "base64");
  const expected = createHmac("sha256", authSecret()).update(token).digest();
  return given.length === expected.length && timingSafeEqual(given, expected) ? token : null;
}

const setCookie = ({ name, value }: Cookie, maxAge: number) =>
  `${name}=${value}; Max-Age=${maxAge}; Path=/; HttpOnly; ${name.startsWith("__Secure-") ? "Secure; " : ""}SameSite=Lax`;

export interface SignedIn {
  user: Pick<AuthUserDoc, "_id" | "username" | "settings">;
  progress: ProgressDoc | null;
}

export interface SessionResult {
  /** The account; null for guests and ended sessions. */
  account: SignedIn | null;
  /** What the answer must say of the cookie: a renewed session's, or that it's over. */
  headers: Record<string, string>;
}

/** The signed-in account and its progress. */
export async function readSession(db: () => Promise<Database>, headers: Headers): Promise<SessionResult> {
  const cookies = readCookies(headers);
  const cookie = cookies.find(({ name }) => (SESSION_COOKIES as readonly string[]).includes(name));
  if (!cookie) return { account: null, headers: {} };
  const over: SessionResult = {
    account: null,
    headers: { "Set-Cookie": setCookie({ ...cookie, value: "" }, 0) },
  };
  const token = verify(cookie.value);
  if (!token) return over;

  const { sessions } = await db();
  const now = new Date();
  const [found] = await sessions
    .aggregate<{ session: SessionDoc; user?: SignedIn["user"]; progress?: ProgressDoc }>([
      { $match: { token, expiresAt: { $gt: now } } },
      { $limit: 1 },
      {
        $lookup: {
          from: "user",
          localField: "userId",
          foreignField: "_id",
          pipeline: [{ $project: { username: 1, settings: 1 } }],
          as: "user",
        },
      },
      { $lookup: { from: "progress", localField: "userId", foreignField: "_id", as: "progress" } },
      {
        $project: {
          session: { _id: "$_id", expiresAt: "$expiresAt" },
          user: { $first: "$user" },
          progress: { $first: "$progress" },
        },
      },
    ])
    .toArray();
  if (!found?.user) return over;

  const account = { user: found.user, progress: found.progress ?? null };
  const renewedAt = found.session.expiresAt.getTime() - SESSION_DAYS * DAY;
  if (
    renewedAt + RENEWAL_SECONDS * 1000 > now.getTime() ||
    cookies.some(({ name }) => name.endsWith(`${AUTH_COOKIE_PREFIX}.dont_remember`))
  )
    return { account, headers: {} };
  await sessions.updateOne(
    { _id: found.session._id },
    { $set: { expiresAt: new Date(now.getTime() + SESSION_DAYS * DAY), updatedAt: now } },
  );
  return { account, headers: { "Set-Cookie": setCookie(cookie, SESSION_DAYS * 86_400) } };
}
