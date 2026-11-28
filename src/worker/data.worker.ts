/**
 * The data worker: a Web Worker that runs api.ts off the page's main thread. Comlink turns the
 * page's calls (client.ts) into messages and the answers back into promises.
 */
import { expose } from "comlink";
import { createDataApi } from "./api";

expose(createDataApi());
