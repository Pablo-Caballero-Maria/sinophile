import { expect, test } from "@playwright/test";

/**
 * Tras abrir la app se dibujan todas las pantallas a escondidas (src/lib/prepare.tsx) y se dejan listas
 * las secciones de la barra y la página del enlace al que se va (src/lib/ahead.ts): no debe notarse.
 */
test("preparar las pantallas no suena, no quita el foco ni cambia nada", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = { spoken: 0, sounds: 0, rehearsals: 0 };
    Object.assign(window, { seen });
    speechSynthesis.speak = () => void seen.spoken++;
    AudioContext.prototype.createOscillator = () => {
      seen.sounds++;
      throw new Error("sound");
    };
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes)
        for (const node of addedNodes) if ((node as HTMLElement).inert) seen.rehearsals++;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/diccionario");
  const buscador = page.getByRole("searchbox").or(page.getByRole("textbox")).first();
  await buscador.focus();
  const titulo = await page.title();
  const visible = page.locator("main > :not([inert])");
  const antes = await visible.innerHTML();

  const seen = () => page.evaluate(() => (window as unknown as { seen: Record<string, number> }).seen);
  // Nueve pantallas y dos veces cada tipo de ejercicio.
  await expect.poll(async () => (await seen()).rehearsals, { timeout: 15_000 }).toBeGreaterThan(50);
  await page.waitForTimeout(500);
  expect(await seen()).toMatchObject({ spoken: 0, sounds: 0 });
  await expect(buscador).toBeFocused();
  expect(await page.title()).toBe(titulo);
  await expect(page).toHaveURL(/\/diccionario$/);
  expect(await visible.innerHTML()).toBe(antes);

  // Quedan listas las otras dos secciones, invisibles y fuera del alcance del teclado.
  const listas = page.locator("main > [inert]");
  await expect(listas).toHaveCount(2);
  for (const lista of await listas.all()) await expect(lista).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Diccionario");
});

test("la página de un enlace está lista antes de pulsarlo, y es la que se abre", async ({ page }) => {
  await page.goto("/leccion?id=2");
  const listas = page.locator("main > [inert]");
  await expect(listas).toHaveCount(3, { timeout: 15_000 });
  const palabra = page.getByRole("main").getByRole("link").nth(3);
  const hanzi = (await palabra.locator(":lang(zh)").first().textContent())!;
  await palabra.hover();
  await expect(listas).toHaveCount(4);
  const lista = await listas.last().evaluateHandle((element) => element);
  await palabra.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(hanzi);
  // Es el mismo elemento, ahora a la vista: no se ha vuelto a dibujar.
  expect(await lista.evaluate((element) => element === document.querySelector("main > :not([inert])"))).toBe(
    true,
  );

  // Al cambiar los ajustes se preparan otra vez con ellos. La lección de la que se viene sigue ahí.
  await page.getByRole("button", { name: /oscuro/ }).click();
  await expect(listas).toHaveCount(4);
  await page.setViewportSize({ width: 700, height: 800 });
  await expect(listas).toHaveCount(4);
  await page.getByRole("navigation").getByRole("link", { name: "Progreso" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tu progreso");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});
