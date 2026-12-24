// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/preact";
import { beforeEach, describe, expect, it } from "vitest";

import { accountStore } from "@/lib/account/client";

import { Shell } from "./Shell";

beforeEach(() => {
  accountStore.load({ status: "guest", username: null, save: "idle", expired: false });
});

const tabs = () => within(screen.getByRole("navigation")).getAllByRole("link");
const sideBar = () => within(screen.getByRole("complementary")).getAllByRole("link");
const names = (links: HTMLElement[]) => links.map((link) => link.textContent);

const show = (path = "/") => render(<Shell path={path}>contenido</Shell>);

describe("Shell", () => {
  it("tiene tres secciones, en la barra de pestañas y en la lateral", () => {
    show();
    expect(names(tabs())).toEqual(["Inicio", "Diccionario", "Progreso"]);
    // The side bar starts with the logo.
    expect(names(sideBar().slice(1))).toEqual(["Inicio", "Diccionario", "Progreso"]);
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });

  it("lleva a los ajustes con el botón de la barra superior", () => {
    show();
    const settings = within(screen.getByRole("banner")).getByRole("link", { name: "Ajustes" });
    expect(settings).toHaveAttribute("href", "/ajustes");
    expect(settings).not.toHaveAttribute("aria-current");
  });

  it.each([
    ["/", "Inicio"],
    ["/leccion", "Inicio"],
    ["/practicar", "Inicio"],
    ["/diccionario", "Diccionario"],
    ["/progreso", "Progreso"],
  ])("en %s marca la pestaña %s", (path, tab) => {
    show(path);
    expect(tabs().filter((link) => link.getAttribute("aria-current") === "page")).toEqual([
      within(screen.getByRole("navigation")).getByRole("link", { name: tab }),
    ]);
  });

  it("en los ajustes marca su botón y ninguna pestaña", () => {
    show("/ajustes");
    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Ajustes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(tabs().some((link) => link.hasAttribute("aria-current"))).toBe(false);
  });
});
