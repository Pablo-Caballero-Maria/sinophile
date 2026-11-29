/**
 * The page's side of the data worker (data.worker.ts): started the first time something needs it
 * and kept for the whole visit, as it holds CC-CEDICT once indexed. Every call returns a promise
 * (Comlink); TanStack Query keeps the answers (lib/data/remote.ts, hooks/useDictionary.ts).
 */
import { wrap, type Endpoint, type Remote } from "comlink";
import type { DataApi } from "./api";

const spawn = (): Endpoint =>
  new Worker(new URL("./data.worker.ts", import.meta.url), { type: "module", name: "sinophile-datos" });

let createEndpoint: () => Endpoint = spawn;
let remote: Remote<DataApi> | null = null;

/** The data worker, started on first use. */
export const dataWorker = (): Remote<DataApi> => (remote ??= wrap<DataApi>(createEndpoint()));

/**
 * Tests: talk to whatever `factory` returns (one end of a MessageChannel whose other end exposes
 * createDataApi()) instead of a real worker; without a factory, back to the real one.
 */
export function connectDataWorker(factory: () => Endpoint = spawn): void {
  createEndpoint = factory;
  remote = null;
}
