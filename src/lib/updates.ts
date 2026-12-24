/**
 * The service worker (src/sw.ts) serves the app from the device, so it opens at once and without a
 * connection. When a new version has been published it tells the page, which starts again with it:
 * right away if nothing would be lost or interrupted, or else as soon as that's so.
 */
import { accountStore } from "./account/client";
import { isEmptyProgress } from "./progress/model";
import { progressStore } from "./progress/store";

/** Is there something here that starting again would lose or cut? */
function busy(): boolean {
  const { status, save } = accountStore.get();
  if (status === "loading" || location.pathname === "/sesion") return true;
  if (status === "user" ? save !== "idle" : !isEmptyProgress(progressStore.get())) return true;
  const { activeElement } = document;
  return activeElement instanceof HTMLInputElement && activeElement.value !== "";
}

export function keepUpToDate(): void {
  const workers = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  const { version } = document.documentElement.dataset;
  if (!workers || !version) return; // the development server has no version
  let waiting = false;
  workers.addEventListener("message", ({ data }: MessageEvent<{ version?: string }>) => {
    if (!data.version || data.version === version || waiting) return;
    waiting = true;
    const timer = setInterval(() => {
      if (busy()) return;
      clearInterval(timer);
      location.reload();
    }, 300);
  });
  void workers.register("/sw.js").catch(() => {}); // without it, everything comes from the network
  // An app that stays open for days also finds out.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible")
      void workers.getRegistration().then((registration) => registration?.update().catch(() => {}));
  });
}
