/** The paths of the pages: the app's (app.tsx) and what the server answers with its HTML (scripts/build.ts). */
export const PAGE_PATHS = [
  "/",
  "/diccionario",
  "/progreso",
  "/ajustes",
  "/cuenta",
  "/leccion",
  "/palabra",
  "/practicar",
  "/sesion",
] as const;
export type PagePath = (typeof PAGE_PATHS)[number];
