/**
 * La práctica: un único modo, infinito y sin vidas. La pantalla intermedia (/practicar) decide qué
 * entra en los ejercicios y la sesión solo da esos, al azar, hasta que se termina.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

/** Las lecciones de data/: número y palabras de cada una, para comprobar lo que muestra la web. */
const lecciones = readdirSync(join(process.cwd(), "data"))
  .flatMap((carpeta) => {
    const numero = /^lección (\d+)$/.exec(carpeta)?.[1];
    if (!numero) return [];
    const vocab = JSON.parse(
      readFileSync(join(process.cwd(), "data", carpeta, "vocab.json"), "utf8"),
    ) as unknown[];
    return [{ numero: Number(numero), palabras: vocab.length }];
  })
  .sort((a, b) => a.numero - b.numero);

/** Deja marcada solo `opcion` en el grupo de botones `grupo` de la pantalla de práctica. */
async function soloMarcada(page: Page, grupo: string, opcion: string) {
  // The choices show once the account (or guest mode) is loaded.
  await expect(page.getByRole("group", { name: grupo })).toBeVisible();
  const botones = page.getByRole("group", { name: grupo }).getByRole("button");
  for (const boton of await botones.all()) {
    const marcado = (await boton.getAttribute("aria-pressed")) === "true";
    const nombre = (await boton.textContent()) ?? "";
    if (marcado !== nombre.startsWith(opcion)) await boton.click();
  }
}

test("cada lección de data/ tiene su página con todas sus palabras", async ({ page }) => {
  expect(lecciones.length).toBeGreaterThan(0);
  for (const { numero, palabras } of lecciones) {
    await page.goto(`/leccion?id=${numero}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Lección ${numero}`);
    await expect(page.getByText(`${palabras} palabras`, { exact: true })).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(palabras);
  }
});

test("una lección lleva a la pantalla de práctica con ella elegida", async ({ page }) => {
  await page.goto("/leccion?id=3");
  await page.getByRole("link", { name: "Practicar esta lección" }).click();
  await expect(page).toHaveURL(/\/practicar\?l=3$/);
  const lecciones = page.getByRole("group", { name: "Lecciones que practicar" });
  await expect(lecciones.getByRole("button", { name: "Lección 3", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(lecciones.getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("link", { name: "Empezar" }).first()).toHaveAttribute("href", "/sesion?l=3");
});

test("la pantalla de práctica decide qué ejercicios salen, y la sesión no tiene fin ni vidas", async ({
  page,
}) => {
  await page.goto("/practicar");
  await soloMarcada(page, "Lo que ves u oyes", "Pinyin");
  await soloMarcada(page, "Lo que respondes", "Hanzi");
  await soloMarcada(page, "Cómo respondes", "Elegir");
  await expect(page.getByRole("heading", { name: "2 tipos de ejercicio" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Ves el pinyin y eliges el hanzi" })).toBeChecked();

  await page.getByRole("link", { name: "Empezar" }).first().click();
  await expect(page).toHaveURL(/\/sesion\?ves=pinyin&respondes=hanzi&forma=choice$/);
  for (let i = 0; i < 4; i++) {
    await expect(page.getByRole("heading", { level: 2, name: /^¿Qué (palabra|frase) es\?$/ })).toBeVisible();
    await page.getByRole("main").getByRole("button").first().click();
    await page.getByRole("button", { name: "Comprobar" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
  }
  await expect(page.getByText(/^4 respuestas · \d+ % de aciertos$/)).toBeVisible();
  await expect(page.getByText(/XP|vidas/)).toHaveCount(0);

  await page.getByRole("button", { name: "Terminar" }).click();
  await expect(page.getByRole("heading", { name: "Sesión terminada" })).toBeVisible();
  await page.getByRole("link", { name: "Cambiar ejercicios" }).click();
  await expect(page).toHaveURL(/\/practicar\?ves=pinyin&respondes=hanzi&forma=choice$/);
});

test("en modo silencioso no salen los ejercicios de sonido", async ({ page }) => {
  await page.goto("/practicar");
  const oir = page.getByRole("checkbox", { name: "Oyes la palabra y eliges el hanzi" });
  await expect(oir).toBeVisible();
  await page.getByRole("checkbox", { name: /Modo silencioso/ }).check();
  await expect(page.getByText("No saldrá: en modo silencioso no hay sonido.").first()).toBeVisible();
});

test("escribir de memoria se corrige trazo a trazo", async ({ page }) => {
  await page.goto("/sesion?id=ni-hao&contenido=words&ves=meaning&respondes=hanzi&forma=draw");
  await expect(page.getByRole("heading", { name: "Escribe en hanzi, de memoria" })).toBeVisible();
  await expect(page.getByText("hola", { exact: true })).toBeVisible();
  const comprobar = page.getByRole("button", { name: "Comprobar" });
  await expect(comprobar).toBeDisabled();

  const lienzo = page.locator("canvas").first();
  const caja = (await lienzo.boundingBox())!;
  await page.mouse.move(caja.x + caja.width * 0.3, caja.y + caja.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(caja.x + caja.width * 0.2, caja.y + caja.height * 0.5, { steps: 8 });
  await page.mouse.up();
  await comprobar.click();
  await expect(page.getByText(/\d+\/\d+ trazos correctos/)).toBeVisible();
});
