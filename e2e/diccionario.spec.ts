import { expect, test } from "./fixtures";

test("busca por español y por pinyin sin tonos", async ({ page }) => {
  await page.goto("/diccionario");
  const buscador = page.getByRole("searchbox");

  await buscador.fill("hola");
  await expect(page.getByRole("link", { name: /^你好 nǐ hǎo/ }).first()).toBeVisible();

  await buscador.fill("laoshi");
  await expect(page.getByRole("link", { name: /^老师 lǎoshī/ }).first()).toBeVisible();
});

test("encuentra palabras de CC-CEDICT que no están en las lecciones", async ({ page }) => {
  await page.goto("/diccionario");
  await page.getByRole("searchbox").fill("电脑");
  // CC-CEDICT (7 MB) se descarga y se indexa al buscar; en la primera visita compite con la
  // instalación del service worker.
  await expect(page.getByText(/computer/i).first()).toBeVisible({ timeout: 15_000 });
});

test("la ficha de una palabra muestra trazos y ejemplos", async ({ page }) => {
  await page.goto("/diccionario");
  await page.getByRole("link", { name: /^你好 nǐ hǎo hola/ }).click();
  await expect(page).toHaveURL(/\/palabra\?id=ni-hao&/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("你好");
  await expect(page.getByRole("heading", { name: "Caracteres y orden de trazos" })).toBeVisible();
  await expect(page.getByText(/^\d+ trazos$/)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Trazar" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Frases de ejemplo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Lección 1" })).toHaveAttribute("href", "/leccion?id=1");
});

test("«Volver» lleva de una palabra al diccionario o a la lección, según desde dónde se abrió", async ({
  page,
}) => {
  const palabra = page.getByRole("link", { name: /^他们 tāmen/ });
  const volver = page.getByRole("link", { name: "Volver" });

  // Desde la lista del diccionario: vuelve a la altura de la palabra.
  await page.goto("/diccionario");
  const ultima = page.getByRole("main").getByRole("listitem").last().getByRole("link");
  const nombre = (await ultima.getAttribute("href"))!;
  await ultima.click();
  await expect(page).toHaveURL(/\/palabra\?/);
  await volver.click();
  await expect(page).toHaveURL(/\/diccionario#/);
  await expect(page.locator(`a[href="${nombre}"]`)).toBeInViewport();

  // Desde una búsqueda, y pasando por otra palabra: vuelve a la búsqueda.
  await page.getByRole("searchbox").fill("tamen");
  await palabra.first().click();
  await page.getByRole("main").getByRole("link", { name: "他", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("他");
  await volver.click();
  await expect(page).toHaveURL(/\/diccionario\?q=tamen/);
  await expect(page.getByRole("searchbox")).toHaveValue("tamen");
  await expect(palabra.first()).toBeVisible();

  // Desde su lección, vuelve a ella.
  await page.goto("/leccion?id=1");
  await page.getByRole("main").getByRole("listitem").first().getByRole("link").click();
  await volver.click();
  await expect(page).toHaveURL(/\/leccion\?id=1$/);
});
