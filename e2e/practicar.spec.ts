import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

test("cada lección de data/ tiene su página con todas sus palabras", async ({ page }) => {
  expect(lecciones.length).toBeGreaterThan(0);
  for (const { numero, palabras } of lecciones) {
    await page.goto(`/leccion?id=${numero}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Lección ${numero}`);
    await expect(page.getByText(`${palabras} palabras`, { exact: true })).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(palabras);
  }
});

test("una lección empieza presentando sus palabras", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Continuar lección 1" }).click();
  await expect(page).toHaveURL(/\/sesion\?modo=leccion&l=1$/);
  await expect(page.getByText("Palabra nueva")).toBeVisible();
  await expect(page.getByText("你好", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("hola", { exact: true })).toBeVisible();
  const progreso = page.getByRole("banner").getByRole("progressbar");
  await expect(progreso).toHaveAttribute("aria-valuenow", "0");

  await page.getByRole("button", { name: "¡Entendido!" }).click();
  // La sesión avanza: la barra de progreso deja de estar a 0.
  await expect(progreso).not.toHaveAttribute("aria-valuenow", "0");

  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).not.toHaveURL(/\/sesion/);
});

test("cada lección enlaza a sus tres modos de práctica", async ({ page }) => {
  await page.goto("/leccion?id=3");
  const main = page.getByRole("main");
  for (const [modo, enlace] of [
    ["Infinito", "/sesion?modo=infinito&l=3"],
    ["Tarjetas", "/sesion?modo=tarjetas&l=3"],
    ["Escritura", "/sesion?modo=escritura&l=3"],
  ])
    await expect(main.getByRole("link", { name: modo, exact: true })).toHaveAttribute("href", enlace);
  await expect(main.getByRole("link", { name: /Examen|Escucha|Pronunciación|Tonos|Frases/ })).toHaveCount(0);
});

test("las tarjetas empiezan por la cara elegida (sin audio en modo silencioso)", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await main.getByRole("radio", { name: "Pinyin" }).click();
  await expect(main.getByRole("link", { name: "Repasar con tarjetas" })).toHaveAttribute(
    "href",
    "/sesion?modo=tarjetas&cara=pinyin",
  );
  await expect(main.getByRole("radio", { name: "Audio" })).toBeVisible();
  await main.getByRole("checkbox", { name: /Modo silencioso/ }).check();
  await expect(main.getByRole("radio", { name: "Audio" })).toHaveCount(0);
  await main.getByRole("checkbox", { name: /Modo silencioso/ }).uncheck();

  await main.getByRole("radio", { name: "Español" }).click();
  await main.getByRole("link", { name: "Repasar con tarjetas" }).click();
  await expect(page.getByText("¿Cómo se dice en chino?")).toBeVisible();
  await page.getByRole("button", { name: "Mostrar respuesta" }).click();
  await expect(page.getByRole("button", { name: "Me la sabía", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Escuchar", exact: true })).toBeVisible();
});

test("las tarjetas también pueden ser de frases reales", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await main.getByRole("radio", { name: "Frases" }).click();
  await expect(main.getByRole("radio", { name: "Español" })).toHaveCount(0);
  await main.getByRole("radio", { name: "Hanzi" }).click();
  const tarjetas = main.getByRole("link", { name: "Repasar con tarjetas" });
  await expect(tarjetas).toHaveAttribute("href", "/sesion?modo=tarjetas&frases=1&cara=hanzi");
  await tarjetas.click();
  await expect(page.getByText("¿Cómo se lee y qué significa?")).toBeVisible();
  await page.getByRole("button", { name: "Mostrar respuesta" }).click();
  await expect(page.getByRole("link", { name: /^Fuente:/ })).toBeVisible();
  await page.getByRole("button", { name: "Me la sabía", exact: true }).click();
  await expect(page.getByText("¿Cómo se lee y qué significa?")).toBeVisible();
});

test("el modo infinito empieza con 3 vidas", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Empezar" }).click();
  await expect(page).toHaveURL(/\/sesion\?modo=infinito$/);
  await expect(page.getByRole("banner").locator("svg.fill-brand")).toHaveCount(3);
});
