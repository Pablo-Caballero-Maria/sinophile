import { expect, test } from "./fixtures";

test.describe("inicio como invitado", () => {
  test("presenta la app, el modo invitado y las lecciones", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/sinophile/);
    await expect(page.getByRole("link", { name: /Estás en modo invitado/ })).toHaveAttribute(
      "href",
      "/cuenta",
    );
    await expect(page.getByText("7 lecciones")).toBeVisible();
    await expect(page.getByRole("link", { name: "Lección 7", exact: true })).toHaveAttribute(
      "href",
      "/leccion?id=7",
    );
  });

  test("tiene los tres modos de práctica, y nada más", async ({ page }) => {
    await page.goto("/");
    const main = page.getByRole("main");
    for (const modo of ["Modo infinito", "Tarjetas", "Escritura de hanzi"])
      await expect(main.getByRole("heading", { name: modo })).toBeVisible();
    await expect(main.getByRole("link", { name: "Empezar" })).toHaveAttribute(
      "href",
      "/sesion?modo=infinito",
    );
    for (const quitado of [/Repas(o|ar) .*pendientes/, /Examen/, /Pinyin y tonos/])
      await expect(main.getByText(quitado)).toHaveCount(0);

    // Las lecciones elegidas pasan a los tres modos.
    await main.getByRole("button", { name: "Lección 2", exact: true }).click();
    await expect(main.getByRole("link", { name: "Empezar" })).toHaveAttribute(
      "href",
      "/sesion?modo=infinito&l=2",
    );
    await expect(main.getByRole("link", { name: "Escribir" })).toHaveAttribute(
      "href",
      "/sesion?modo=escritura&estilo=mixto&l=2",
    );

    // La antigua página de Practicar lleva a esta sección.
    await page.goto("/practicar");
    await expect(page).toHaveURL(/\/#practicar$/);
  });

  test("resume el vocabulario frente al HSK 2 (HSK 3.0, 500 palabras)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Tu vocabulario" })).toBeVisible();
    await expect(page.getByText("0/500")).toBeVisible();
    await page.getByText("Ver las palabras del HSK 2").click();
    await expect(page.getByRole("region", { name: "Nivel 1" }).getByRole("listitem")).toHaveCount(300);
    await expect(page.getByRole("region", { name: "Nivel 2" }).getByRole("listitem")).toHaveCount(200);
  });

  test("la navegación lleva a cada sección", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("complementary");
    await expect(nav.getByRole("link", { name: "Practicar" })).toHaveCount(0);
    for (const [nombre, ruta, titulo] of [
      ["Progreso", "/progreso", "Tu progreso"],
      ["Diccionario", "/diccionario", "Diccionario"],
      ["Ajustes", "/ajustes", "Ajustes"],
    ]) {
      await nav.getByRole("link", { name: nombre, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${ruta}$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titulo);
    }
  });
});
