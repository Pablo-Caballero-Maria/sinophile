/**
 * The account's progress and settings, for the API (server only). Each function takes the connected
 * Database so it can be tested against a throwaway MongoDB. Inputs are untrusted JSON; errors meant
 * for the user are HttpErrors.
 */
import { MongoServerError, type ObjectId } from "mongodb";
import type { AccountPayload } from "../lib/account/types.ts";
import { emptyProgress, mergeProgress, reviveProgress, type Progress } from "../lib/progress/model.ts";
import { sanitizeSettings, type Settings } from "../lib/settings/model.ts";
import type { Database, ProgressDoc } from "./db.ts";
import { HttpError } from "./http.ts";
import type { SignedIn } from "./session.ts";

const isDuplicateKey = (error: unknown) => error instanceof MongoServerError && error.code === 11000;

/** Everything the app needs after loading: user, progress and settings. */
export const accountPayload = ({ user, progress }: SignedIn): AccountPayload => ({
  user: { username: user.username },
  progress: progressOf(progress),
  settings: sanitizeSettings(user.settings),
});

/* ───────────── progress & settings ───────────── */

const progressOf = (doc: ProgressDoc | null): Progress =>
  doc ? reviveProgress(doc.progress) : emptyProgress();

/**
 * Merges a (usually partial) progress into the stored one with mergeProgress,
 * so concurrent saves from several devices never lose work. Uses the `rev`
 * field for optimistic concurrency and retries if another write got in between. `doc`: the stored
 * one as it was read a moment ago.
 */
export async function mergeIntoProgress(
  db: Database,
  userId: ObjectId,
  doc: ProgressDoc | null,
  patch: Progress,
): Promise<Progress> {
  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) doc = await db.progress.findOne({ _id: userId });
    const merged = mergeProgress(progressOf(doc), patch);
    const updatedAt = new Date();
    if (!doc) {
      try {
        await db.progress.insertOne({ _id: userId, rev: 1, progress: merged, updatedAt });
        return merged;
      } catch (error) {
        if (isDuplicateKey(error)) continue;
        throw error;
      }
    }
    const result = await db.progress.updateOne(
      { _id: userId, rev: doc.rev },
      { $set: { progress: merged, updatedAt }, $inc: { rev: 1 } },
    );
    if (result.matchedCount === 1) return merged;
  }
  throw new HttpError(409, "No se pudo guardar el progreso por un conflicto. Se volverá a intentar.");
}

/** Replaces the stored progress with an empty one ("Borrar todo mi progreso"). */
export async function resetProgress(db: Database, userId: ObjectId): Promise<void> {
  const progress = { ...emptyProgress(), updatedAt: new Date().toISOString() };
  await db.progress.updateOne(
    { _id: userId },
    { $set: { progress, updatedAt: new Date() }, $inc: { rev: 1 } },
    { upsert: true },
  );
}

export async function saveSettings(db: Database, userId: ObjectId, raw: unknown): Promise<Settings> {
  const settings = sanitizeSettings(raw);
  await db.users.updateOne({ _id: userId }, { $set: { settings, updatedAt: new Date() } });
  return settings;
}
