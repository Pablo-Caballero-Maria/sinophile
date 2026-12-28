import { expect, test } from "./fixtures";

test("busca por español y por pinyin sin tonos", async ({ page }) => {
  await page.goto("/diccionario");
  const buscador = page.getByRole("searchbox");

  await buscador.fill("hola");
  await expect(page.getByRole("link", { name: /^你好 nǐ hǎo/ }).first()).toBeVisible();

  await buscador.fill("laoshi");
  await expect(page.getByRole("link", { name: /^老师 lǎoshī/ }).first()).toBeVisible();
});

test("solo busca en el vocabulario; las palabras de la lista del HSK tienen su ficha", async ({ page }) => {
  await page.goto("/diccionario?q=电脑城");
  await expect(page.getByText("Ninguna de tus palabras coincide.")).toBeVisible();
  await expect(page.getByText(/CC-CEDICT|Diccionario general/)).toHaveCount(0);

  // 读 también se lee dòu («coma»): sale la lectura que se aprende.
  await page.goto("/palabra?h=读");
  await expect(page.getByText(/^to read/).first()).toBeVisible();
  await expect(page.getByText("dú", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/CC-CEDICT|Diccionario general/)).toHaveCount(0);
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
  await expect(page).toHaveURL(/\/diccionario$/);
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

test("al volver de una ficha, el diccionario está como se dejó: lo escrito y la altura", async ({ page }) => {
  const buscador = page.getByRole("searchbox");
  const volver = page.getByRole("link", { name: "Volver" });
  const resultados = page.getByRole("main").getByRole("listitem");
  const altura = () => page.evaluate(() => Math.round(window.scrollY));

  /** Baja hasta un resultado y lo abre; devuelve a qué altura estaba la página. */
  const abrir = async (n: number) => {
    const enlace = resultados.nth(n).getByRole("link");
    await enlace.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 150)); // ni arriba del todo ni justo en la fila
    await enlace.hover();
    const antes = await altura();
    expect(antes).toBeGreaterThan(300);
    await enlace.click();
    await expect(page).toHaveURL(/\/palabra\?/);
    await expect(volver).toBeVisible();
    return antes;
  };
  const comoEstaba = async (q: string, antes: number) => {
    await expect(buscador).toHaveValue(q);
    await expect.poll(altura).toBe(antes);
  };

  await page.goto("/diccionario");
  await buscador.fill("de");

  // Con «Volver» y con el botón Atrás.
  for (const n of [14, 25]) {
    let antes = await abrir(n);
    await volver.click();
    await comoEstaba("de", antes);

    antes = await abrir(n);
    await page.goBack();
    await comoEstaba("de", antes);
  }

  // Pasando por otra ficha.
  const antes = await abrir(25);
  await page
    .getByRole("main")
    .getByRole("link", { name: /^\p{Script=Han}$/u })
    .first()
    .click();
  await volver.click();
  await comoEstaba("de", antes);

  // Lo escrito sigue también si la página se carga de nuevo.
  await page.reload();
  await expect(buscador).toHaveValue("de");

  // La sección de la barra empieza de cero.
  await abrir(14);
  await page.getByRole("link", { name: "Diccionario", exact: true }).first().click();
  await comoEstaba("", 0);

  // Sin buscar nada, en la lista de todas las palabras.
  const enLista = await abrir(60);
  await volver.click();
  await comoEstaba("", enLista);
});
