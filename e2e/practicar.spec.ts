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
    await expect(page.getByText(`${palabras} palabras`, { exact: true })).toBeVisible();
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
  await page.goto("/practicar");
  await page.getByRole("checkbox", { name: /Modo silencioso/ }).check();
  await page.getByRole("link", { name: "Modo clase" }).click();
  await expect(page).toHaveURL(/\/sesion\?modo=clase$/);
  await expect(page.getByRole("img", { name: "Modo silencioso" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: /Escucha|voz alta/ })).toHaveCount(0);
});

test("escribir de memoria se corrige por la forma, no por el orden de los trazos", async ({ page }) => {
  await page.goto("/sesion?modo=escritura&id=shi-10");
  const main = page.getByRole("main");
  const comprobar = page.getByRole("button", { name: "Comprobar" });
  await expect(comprobar).toBeDisabled();
  const caja = (await page.locator("canvas").first().boundingBox())!;
  const trazo = async (x1: number, y1: number, x2: number, y2: number) => {
    await page.mouse.move(caja.x + caja.width * x1, caja.y + caja.height * y1);
    await page.mouse.down();
    await page.mouse.move(caja.x + caja.width * x2, caja.y + caja.height * y2, { steps: 8 });
    await page.mouse.up();
  };
  // 十 al revés: primero el trazo vertical, de abajo arriba, y luego el horizontal, hacia la izquierda.
  await trazo(0.5, 0.9, 0.5, 0.1);
  await trazo(0.9, 0.45, 0.1, 0.45);
  await comprobar.click();
  await expect(main.getByText("La forma está bien")).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();

  // Una raya en diagonal no es 十.
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(comprobar).toBeDisabled();
  await trazo(0.1, 0.1, 0.9, 0.9);
  await comprobar.click();
  await expect(main.getByText("La forma no se parece lo suficiente")).toBeVisible();
});
