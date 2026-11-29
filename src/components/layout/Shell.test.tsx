// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { accountStore } from "@/lib/account/client";

import { AppShell } from "./Shell";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/lib/account/client", async (original) => ({
  ...(await original<typeof import("@/lib/account/client")>()),
  bootAccount: vi.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  pathname = "/";
  accountStore.load({ status: "guest", username: null, save: "idle", expired: false });
});

const tabs = () => within(screen.getByRole("navigation")).getAllByRole("link");
const sideBar = () => within(screen.getByRole("complementary")).getAllByRole("link");
const names = (links: HTMLElement[]) => links.map((link) => link.textContent);

describe("AppShell", () => {
  it("tiene tres secciones, en la barra de pestañas y en la lateral", () => {
    render(<AppShell>contenido</AppShell>);
    expect(names(tabs())).toEqual(["Inicio", "Diccionario", "Progreso"]);
    // The side bar starts with the logo.
    expect(names(sideBar().slice(1))).toEqual(["Inicio", "Diccionario", "Progreso"]);
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });

  it("lleva a los ajustes con el botón de la barra superior", () => {
    render(<AppShell>contenido</AppShell>);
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
    pathname = path;
    render(<AppShell>contenido</AppShell>);
    expect(tabs().filter((link) => link.getAttribute("aria-current") === "page")).toEqual([
      within(screen.getByRole("navigation")).getByRole("link", { name: tab }),
    ]);
  });

  it("en los ajustes marca su botón y ninguna pestaña", () => {
    pathname = "/ajustes";
    render(<AppShell>contenido</AppShell>);
    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Ajustes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(tabs().some((link) => link.hasAttribute("aria-current"))).toBe(false);
  });

  it("deja la sesión de práctica a pantalla completa", () => {
    pathname = "/sesion";
    render(<AppShell>contenido</AppShell>);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });
});
