/**
 * Where the app starts in the browser. It draws the page that was asked for and then gets
 * everything else ready: the data of every lesson, the strokes, the exercises and
 * the code itself. Opening the app is the only wait; from then on nothing is asked of the network
 * and every tap is answered from memory.
 */
import { render } from "preact";
import { App, heightLeft } from "@/app";
import { bootAccount } from "@/lib/account/client";
import { readySections } from "@/lib/ahead";
import { prepareEverything } from "@/lib/prepare";
import { settingsStore } from "@/lib/settings/store";
import { applySettings } from "@/lib/settings/theme";
import { keepUpToDate } from "@/lib/updates";
import { currentRoute, startRouter, type Route } from "@/router";

const root = document.getElementById("app")!;
const draw = (route: Route) => {
  render(<App route={route} />, root);
  void readySections();
  return heightLeft();
};

settingsStore.subscribe(() => applySettings(settingsStore.get()));
startRouter(draw);
draw(currentRoute());
void bootAccount();
void prepareEverything();
keepUpToDate();
