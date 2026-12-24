/**
 * La práctica: en /practicar se eligen las lecciones y uno de los dos modos, «clase» (ejercicios
 * variados) o «infinito» (tarjetas del español al hanzi y el pinyin), y no terminan solos.
 */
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
    // Solo en la página que se ve: Inicio, que queda lista detrás (src/lib/ahead.ts), también lo dice.
    const resumen = page.getByText(`${palabras} palabras`, { exact: true }).filter({ visible: true });
    await expect(resumen).toBeVisible();
    await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(palabras);
  }
});

test("una lección lleva a la pantalla de práctica con ella elegida", async ({ page }) => {
  await page.goto("/leccion?id=3");
  await page.getByRole("link", { name: "Practicar esta lección" }).click();
  await expect(page).toHaveURL(/\/practicar\?l=3$/);
  const grupo = page.getByRole("group", { name: "Lecciones" });
  await expect(grupo.getByRole("button", { name: "Lección 3", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(grupo.getByRole("button", { name: "Todas" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("main").getByRole("link")).toHaveText(["Modo clase", "Modo infinito"]);
  await expect(page.getByRole("link", { name: "Modo clase" })).toHaveAttribute(
    "href",
    "/sesion?modo=clase&l=3",
  );
});

test("el modo infinito enseña tarjetas en español y las gira al hanzi y el pinyin", async ({ page }) => {
  await page.goto("/practicar?l=1");
  await page.getByRole("group", { name: "Tarjetas de" }).getByRole("button", { name: "Frases" }).click();
  await page.getByRole("link", { name: "Modo infinito" }).click();
  await expect(page).toHaveURL(/\/sesion\?modo=infinito&l=1&contenido=words$/);
  const main = page.getByRole("main");
  for (let i = 1; i <= 3; i++) {
    const girar = page.getByRole("button", { name: "Girar", exact: true });
    await expect(girar).toBeVisible();
    await expect(main.locator(":lang(zh)")).toHaveCount(0);
    await girar.click();
    await expect(main.locator(":lang(zh)").first()).toBeVisible();
    await page.getByRole("button", { name: "Siguiente" }).click();
    await expect(page.getByText(i === 1 ? "1 tarjeta" : `${i} tarjetas`, { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/leccion\?id=1$/);
});

test("el modo clase mezcla ejercicios sin fin; en silencio, ninguno de escuchar ni de hablar", async ({
  page,
}) => {
  // El modo silencioso solo está en los ajustes.
  await page.goto("/practicar");
  await expect(page.getByRole("link", { name: "Modo clase" })).toBeVisible();
  await expect(page.getByText("Modo silencioso")).toHaveCount(0);
  await page.getByRole("banner").getByRole("link", { name: "Ajustes" }).click();
  await page.getByRole("switch", { name: "Modo silencioso" }).click();
  await page.getByRole("complementary").getByRole("link", { name: "Inicio", exact: true }).click();
  await expect(page.getByRole("link", { name: "Empezar" })).toBeVisible();
  await expect(page.getByText("Modo silencioso")).toHaveCount(0);
  await page.getByRole("link", { name: "Empezar" }).click();
  await page.getByRole("link", { name: "Modo clase" }).click();
  await expect(page).toHaveURL(/\/sesion\?modo=clase$/);
  await expect(page.getByRole("img", { name: "Modo silencioso" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /Escucha|voz alta/ })).toHaveCount(0);
});

test("una pulsación hace una sola cosa, aunque al soltar haya otro botón en el mismo sitio", async ({
  page,
}) => {
  await page.goto("/sesion?modo=infinito&contenido=words");
  const caja = (await page.getByRole("button", { name: "Girar", exact: true }).boundingBox())!;
  await page.mouse.move(caja.x + caja.width / 2, caja.y + caja.height / 2);
  // La tarjeta gira al pulsar, sin esperar a soltar, y «Siguiente» ocupa el lugar de «Girar».
  await page.mouse.down();
  await expect(page.getByRole("button", { name: "Siguiente" })).toBeVisible();
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Siguiente" })).toBeVisible();
  await expect(page.getByText("Practica todo lo que quieras")).toBeVisible();
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByText("1 tarjeta", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Girar", exact: true })).toBeVisible();
});

test.describe("con el dedo", () => {
  test.use({ hasTouch: true, viewport: { width: 820, height: 1180 } });

  test("las tarjetas y las pestañas responden a un toque", async ({ page }) => {
    await page.goto("/sesion?modo=infinito&l=1&contenido=words");
    for (let i = 1; i <= 2; i++) {
      await page.getByRole("button", { name: "Girar", exact: true }).tap();
      await page.getByRole("button", { name: "Siguiente" }).tap();
      await expect(page.getByText(i === 1 ? "1 tarjeta" : `${i} tarjetas`, { exact: true })).toBeVisible();
    }
    await page.getByRole("button", { name: "Salir" }).tap();
    await expect(page).toHaveURL(/\/leccion\?id=1$/);
    await page.getByRole("navigation").getByRole("link", { name: "Progreso" }).tap();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu progreso");
  });
});
