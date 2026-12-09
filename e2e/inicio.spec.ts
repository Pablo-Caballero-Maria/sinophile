import { expect, test } from "./fixtures";

test.describe("inicio como invitado", () => {
  test("presenta la app, el modo invitado y las lecciones", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/sinophile/);
    await expect(page.getByRole("link", { name: /Estás en modo invitado/ })).toHaveAttribute(
      "href",
      "/cuenta",
    );
    await expect(page.getByText("11 lecciones")).toBeVisible();
    await expect(page.getByRole("link", { name: "Lección 11", exact: true })).toHaveAttribute(
      "href",
      "/leccion?id=11",
    );
  });

  test("tiene un solo modo de práctica, sin puntos, rachas ni logros", async ({ page }) => {
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { name: "Practicar" })).toBeVisible();
    await expect(main.getByRole("link", { name: "Empezar" })).toHaveAttribute("href", "/sesion?");
    await expect(main.getByRole("link", { name: "Elegir los ejercicios" })).toHaveAttribute(
      "href",
      "/practicar",
    );
    for (const quitado of [
      /Modo infinito/,
      /Tarjetas/,
      /Escritura de hanzi/,
      /\bXP\b/,
      /racha/i,
      /Meta diaria/,
      /Logros/,
    ])
      await expect(page.getByText(quitado)).toHaveCount(0);
  });

  test("resume el vocabulario frente al HSK 2 (HSK 3.0, 500 palabras)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Tu vocabulario" })).toBeVisible();
    await expect(page.getByText("0/500")).toBeVisible();
    await page.getByText("Ver las palabras del HSK 2").click();
    await expect(page.getByRole("region", { name: "Nivel 1" }).getByRole("listitem")).toHaveCount(300);
    await expect(page.getByRole("region", { name: "Nivel 2" }).getByRole("listitem")).toHaveCount(200);
  });

  test("la navegación lleva a cada sección, y el engranaje a los ajustes", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("complementary");
    await expect(nav.getByRole("link").filter({ hasNotText: "sinophile" })).toHaveText([
      "Inicio",
      "Diccionario",
      "Progreso",
    ]);
    for (const [nombre, ruta, titulo] of [
      ["Progreso", "/progreso", "Tu progreso"],
      ["Diccionario", "/diccionario", "Diccionario"],
    ]) {
      await nav.getByRole("link", { name: nombre, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${ruta}$`));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titulo);
    }
    await page.getByRole("banner").getByRole("link", { name: "Ajustes" }).click();
    await expect(page).toHaveURL(/\/ajustes$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajustes");
    await nav.getByRole("link", { name: "Inicio", exact: true }).click();
    await expect(page.getByRole("main").getByRole("heading", { name: "Practicar" })).toBeVisible();
  });

  test("en el móvil hay tres pestañas", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("navigation").getByRole("link")).toHaveText([
      "Inicio",
      "Diccionario",
      "Progreso",
    ]);
    await expect(page.getByRole("banner").getByRole("link", { name: "Ajustes" })).toBeVisible();
  });
});
