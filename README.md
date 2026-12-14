<div align="center">

<img src="public/icon.svg" alt="" width="88" height="88">

# sinophile 汉

**App web para estudiar el vocabulario de chino mandarín que aprendo en clase**, al estilo de Duolingo
y Trainchinese.

[![CI](https://github.com/Pablo-Caballero-Maria/sinophile/actions/workflows/ci.yml/badge.svg)](https://github.com/Pablo-Caballero-Maria/sinophile/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Pablo-Caballero-Maria/sinophile/actions/workflows/codeql.yml/badge.svg)](https://github.com/Pablo-Caballero-Maria/sinophile/actions/workflows/codeql.yml)
[![Cobertura](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FPablo-Caballero-Maria%2Fsinophile%2Fbadges%2Fcoverage.json)](https://github.com/Pablo-Caballero-Maria/sinophile/actions/workflows/ci.yml)
[![Versión](https://img.shields.io/github/v/release/Pablo-Caballero-Maria/sinophile?label=versi%C3%B3n)](https://github.com/Pablo-Caballero-Maria/sinophile/releases)
[![Licencia: MIT](https://img.shields.io/github/license/Pablo-Caballero-Maria/sinophile?label=licencia)](LICENSE)
[![Web](https://img.shields.io/website?url=https%3A%2F%2Fsinophile.vercel.app&label=sinophile.vercel.app&up_message=en%20l%C3%ADnea)](https://sinophile.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-desplegada-000000?logo=vercel)
![Vitest](https://img.shields.io/badge/Vitest-265_tests-6E9F18?logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-25_tests_e2e-2EAD33?logo=playwright&logoColor=white)
![Better Auth](https://img.shields.io/badge/Better_Auth-cuentas-000000)
![Comlink](https://img.shields.io/badge/Comlink-Web_Worker-4285F4)
![PWA](https://img.shields.io/badge/PWA-funciona_sin_conexi%C3%B3n-5A0FC8?logo=pwa&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-4-3E67B1?logo=zod&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-5-FF4154?logo=reactquery&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-443E38)
![React Hook Form](https://img.shields.io/badge/React_Hook_Form-7-EC5990?logo=reacthookform&logoColor=white)
![Motion](https://img.shields.io/badge/Motion-14-FFF312?logo=framer&logoColor=black)
![Vercel Analytics](https://img.shields.io/badge/Vercel-Analytics_·_Speed_Insights-000000?logo=vercel)

[**Abrir la app**](https://sinophile.vercel.app) ·
[Wiki](https://github.com/Pablo-Caballero-Maria/sinophile/wiki) ·
[Registro de cambios](CHANGELOG.md) ·
[Resumen en mi portfolio](https://pablo-caballero.vercel.app/projects/sinophile)

<img src="docs/img/practicar.webp" alt="La pantalla de práctica de sinophile: las lecciones, palabras o frases, lo que ves, lo que respondes y cómo, y los tipos de ejercicio que saldrán" width="820">

</div>

Next.js desplegada en Vercel en cada _push_ a `main`: las páginas son estáticas, funcionan sin conexión
(_service worker_) y una pequeña API con [Better Auth](https://www.better-auth.com) guarda las cuentas y
el progreso en MongoDB Atlas. Cada respuesta lleva una política de seguridad de contenidos (CSP) y las
demás cabeceras de seguridad, y el Firewall de Vercel vigila el tráfico.

> [!TIP]
> No hace falta cuenta para probarla: el **modo invitado** permite usarlo todo, aunque al cerrar la app
> no se guarda nada.

| 📚 Lecciones | 🈶 Palabras | ✍️ Tipos de ejercicio |        📖 Diccionario        | ⏱️ De la clase a la web |
| :----------: | :---------: | :-------------------: | :--------------------------: | :---------------------: |
|      7       |     205     |          53           | CC-CEDICT (108 563 entradas) |         1-2 min         |

## Índice

- [Flujo diario](#flujo-diario)
- [Funcionalidades](#funcionalidades)
- [Cómo está hecha](#cómo-está-hecha)
- [Datos (`data/`)](#datos-data)
- [Cuentas y progreso](#cuentas-y-progreso)
- [Desarrollo](#desarrollo)
- [Calidad e integración continua](#calidad-e-integración-continua)
- [Estructura](#estructura)
- [Documentación](#documentación)
- [Contribuir](#contribuir)
- [Cómo citar](#cómo-citar)
- [Licencia y créditos](#licencia-y-créditos)

## Flujo diario

```mermaid
flowchart LR
    A["📝 Clase de chino"] --> B["data/lección N/vocab.json<br/>(a mano, en GitHub)"]
    B --> C["Claude + instructions.txt"]
    C --> D["data/lección N/exercises.json"]
    B & D --> E["push a main"]
    E --> F["Vercel: prepare-data valida<br/>y genera los datos"]
    F --> G["🌐 sinophile.vercel.app<br/>actualizada en 1-2 min"]
    E --> H["GitHub Actions: npm run phrases<br/>→ data/lección N/phrases.json"]
    H --> F
```

1. Después de clase creo en GitHub la carpeta de esa clase, **`data/lección N/`** (`lección 1`,
   `lección 2`…), con su **`vocab.json`**:

   ```json
   [{ "id": "ni-hao", "hanzi": "你好", "pinyin": "nǐ hǎo", "es": "hola" }]
   ```

   Cada carpeta es una lección; el número del nombre marca el orden. Los `id` no se pueden repetir entre
   clases (solo letras sin tildes, números, `-` y `_`). Las palabras ya se pueden practicar con los
   ejercicios automáticos.

2. Le paso a Claude `instructions.txt`, el `vocab.json` de la clase nueva y los de las anteriores, y le
   pido el `exercises.json` de esa clase.
3. Lo guardo en **`data/lección N/exercises.json`**. En 1-2 minutos la web está actualizada.
4. Solo, en cada _push_: GitHub Actions recoge las **frases reales** hechas únicamente con palabras de mis
   lecciones y sube el **`phrases.json`** de cada clase (unos minutos después, otro despliegue).

> [!NOTE]
> Si algún JSON tiene errores, la app ignora lo inválido y lo muestra en **Ajustes → Estado de los
> datos**. Si el JSON ni siquiera es válido, el build falla y Vercel mantiene la versión anterior.

## Funcionalidades

- **Un solo modo de práctica**, infinito y sin vidas: ejercicios uno tras otro hasta que lo terminas
  (con la ✕ de arriba o Esc), y entonces un resumen con las respuestas, los aciertos, el tiempo y los
  fallos para repasar.
- **La pantalla de práctica** (`/practicar`: **Elegir los ejercicios** en Inicio y el botón de cada
  lección y de cada palabra) decide qué entra antes de empezar, y se guarda con los ajustes de la cuenta:
  - las **lecciones** (o la palabra de la ficha) y si practicar **palabras**, **frases** o ambas;
  - **lo que ves u oyes** en la pregunta: el **hanzi** (leer), el **pinyin**, el **significado** o el
    **sonido** (escuchar);
  - **lo que respondes**: el hanzi (escribirlo o reconocerlo), el pinyin y los tonos, el significado
    (traducir) o la pronunciación (hablar);
  - **cómo respondes**: eligiendo entre opciones, tecleando, ordenando fichas, emparejando, con una
    tarjeta (te autoevalúas), trazando el hanzi, escribiéndolo de memoria con corrección o dibujándolo de
    memoria sin corrección;
  - y, de los **53 tipos de ejercicio** que salen de esas combinaciones, la lista de los que entran, para
    quitar los que quieras uno a uno (con el motivo de los que no pueden salir: el modo silencioso, sin
    micrófono o sin frases en esas lecciones).
- **Combinaciones de todo con todo**: de cada palabra, cualquier cara a partir de cualquier otra (pinyin →
  hanzi, sonido → pinyin tecleado, significado → decirlo en chino, dictado escrito a mano…); de cada frase,
  traducirla con fichas en los dos sentidos, montarla desde su pinyin o desde lo que oyes, elegir qué
  significa al oírla, leerla en voz alta o repetirla; y los ejercicios de las clases (huecos, diálogos y
  preguntas).
- **Aleatoriedad de verdad**, sin repetición espaciada: cada ejercicio es de un tipo al azar entre los
  elegidos, todos con la misma probabilidad, sobre una palabra o frase al azar; solo se evita repetir la del
  ejercicio anterior. Los números salen del generador criptográfico del navegador (`crypto.getRandomValues`).
- **Frases**: las de ejemplo de las clases y las **frases reales** de Tatoeba, Wiktionary, las «20 000
  frases» de Mnemosyne y los subtítulos de OpenSubtitles que se pueden decir solo con mis palabras (cada una
  en la lección de su palabra más nueva, con la traducción al español o, si las fuentes solo la tienen en
  inglés, la inglesa, marcada «EN»). Cada tarjeta de una frase real enlaza a su fuente.
- **Escritura de hanzi**: **guiada**, con el orden de trazos de Hanzi Writer; **de memoria con
  corrección**, en una cuadrícula en blanco y corregida trazo a trazo al terminar (a partir del significado,
  del pinyin o de lo que oyes); y **de memoria sin corrección**, pensada para iPad + Apple Pencil: la dibujas
  y se revela el hanzi para compararlo, sin contar para los aciertos.
- **Pronunciación** con reconocimiento de voz (o grabación + comparación con el modelo, si el navegador no
  lo tiene): a partir del hanzi, del pinyin, del significado o repitiendo lo que oyes. Está desmarcada por
  defecto, porque necesita el micrófono.
- **Modo silencioso**, para practicar rodeado de gente: una casilla en Inicio y en la pantalla de práctica
  (también en Ajustes → Audio y voz) que quita los ejercicios de escucha y de pronunciación y apaga todos
  los sonidos; se guarda con los ajustes de la cuenta.
- **Tu vocabulario** (en Inicio): cuántas palabras conoces, cuántas de ellas son del **HSK 2 del HSK
  3.0** y qué parte conoces ya, con la lista de sus 500 palabras (las 300 del nivel 1 y las 200 del nivel
  2 del temario de 2025), por nivel y filtrada (todas, conocidas o por aprender). Una palabra cuenta como
  conocida si está en tus lecciones o dentro de otra que conoces (书 en 本书, 月 en 一月; 杯 cuenta por
  杯子); las que se escriben igual (点, 花, 过) muestran su categoría gramatical.
- **Estadísticas** en Progreso, sin puntos, rachas ni logros: respuestas, aciertos, tiempo, días y
  palabras practicadas, la actividad por día y los aciertos por destreza y por lección.
- **Diccionario** (tu vocabulario + CC-CEDICT) con búsqueda por hanzi, pinyin con o sin tonos, español o
  inglés; traductor español ⇄ chino; ficha de palabra con trazos animados, ejemplos y aciertos por
  destreza. CC-CEDICT (108 563 entradas) se descarga, se indexa y se busca en un **Web Worker**, así que
  escribir en el buscador nunca bloquea la página.
- **Colores por tono**, voz china (TTS del navegador), tema claro (por defecto) u oscuro (el botón de la
  barra superior o Ajustes → Apariencia) y diseño para móvil e iPad: tres secciones (Inicio, Diccionario y
  Progreso) en la barra de pestañas o en la lateral, y los ajustes en el engranaje de arriba.
- **Funciona sin conexión**: tras la primera visita, un _service worker_ guarda la app entera (páginas,
  lecciones, ejercicios y trazos) y se puede practicar sin internet; el diccionario general se guarda la
  primera vez que se usa. Mientras algo carga se ve su esqueleto (_skeleton loader_), no un hueco.

| Tono    |   1.º   |   2.º    |     3.º     |   4.º   | neutro  |
| ------- | :-----: | :------: | :---------: | :-----: | :-----: |
| Color   | 🔵 azul | 🟢 verde | 🟡 amarillo | 🔴 rojo | ⚪ gris |
| Ejemplo |   mā    |    má    |     mǎ      |   mà    |   ma    |

<p align="center">
  <img src="docs/img/palabra.webp" alt="Ficha de la palabra 电脑 (diànnǎo) con los colores por tono, audio, su nota y los botones para practicarla o escribirla" width="49%">
  <img src="docs/img/sesion.webp" alt="Un ejercicio de la práctica, una de las combinaciones nuevas: ves el pinyin tāmen y eliges su hanzi, 他们" width="49%">
</p>

## Cómo está hecha

```mermaid
flowchart LR
    subgraph Navegador
        UI["Páginas estáticas<br/>React 19"]
        W["Web Worker (Comlink)<br/>CC-CEDICT, ejercicios y frases"]
        S["Sesión: invitado o cuenta<br/>(cookie HttpOnly de Better Auth)"]
        SW["Service worker<br/>(la app sin conexión)"]
    end
    subgraph Vercel
        CDN["CDN<br/>HTML, JS, ejercicios y trazos"]
        API["API · src/app/api<br/>Better Auth + progreso<br/>(funciones en París, cdg1)"]
    end
    DB[("MongoDB Atlas<br/>user · account · session · progress<br/>GCP europe-west1")]
    UI <-- "Comlink" --> W
    UI --> SW --> CDN
    W --> SW
    UI -- "JSON (solo cambios)" --> API
    API --> DB
    S -.-> API
```

La lógica vive en módulos de TypeScript sin React (el catálogo de ejercicios y su generación al azar,
pinyin con _erhua_, corrección tolerante, corrección de la escritura, voz, búsqueda en el diccionario,
comparación con el HSK 2) y los componentes solo la presentan. Lo pesado va en segundo plano: un **Web
Worker** ([`src/worker/`](src/worker)) descarga, valida e indexa CC-CEDICT (7 MB, 108 563 entradas) y busca
en él a cada tecla, parte en palabras las traducciones y descarga y valida los ejercicios y las frases de
todas las lecciones; [Comlink](https://github.com/GoogleChromeLabs/comlink) convierte sus funciones en
promesas para la página, y TanStack Query guarda cada respuesta. En producción, **Vercel Web Analytics** (visitas, sin cookies) y **Speed
Insights** (Core Web Vitals de visitas reales) miden el uso y el rendimiento; solo se incluyen en el build que
hace Vercel. Más detalle en la wiki:
[Arquitectura](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/Arquitectura).

| Pieza                                                                   | Para qué                                                                                                                                                  |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Comlink](https://github.com/GoogleChromeLabs/comlink)                  | el Web Worker de los datos (`src/worker/`): la página llama a sus funciones como si fueran suyas y recibe promesas                                        |
| [Zustand](https://zustand.docs.pmnd.rs)                                 | los ajustes, el progreso y el estado de la cuenta; los cambios del alumno se suben solos a su cuenta                                                      |
| [TanStack Query](https://tanstack.com/query)                            | lo que se descarga (ejercicios, CC-CEDICT, trazos, traducciones) y las acciones de la cuenta                                                              |
| [React Hook Form](https://react-hook-form.com) + [Zod](https://zod.dev) | los formularios (entrar, crear o borrar la cuenta, el traductor), validados con los mismos esquemas que usa el servidor                                   |
| Zod                                                                     | también la API (cuerpos de las peticiones), las variables de entorno del servidor y todo lo descargado de fuera                                           |
| [Motion](https://motion.dev)                                            | pocas animaciones y suaves: la hoja de corrección tras cada respuesta y los errores de los formularios (ninguna si el sistema pide reducir el movimiento) |

### Seguridad

- **Cabeceras** en todas las respuestas (`src/lib/security-headers.ts`): una **Content Security Policy**
  que solo deja cargar código, estilos y fuentes de la propia web y conectarse con ella y con los tres
  servicios que usa (el traductor de Google, MyMemory y jsDelivr para los trazos que no están en
  `public/strokes/`), **HSTS**, `nosniff`, sin incrustar en otras webs (`frame-ancestors 'none'`,
  `X-Frame-Options`), `Referrer-Policy` estricta, `Cross-Origin-Opener-Policy` y una
  `Permissions-Policy` que solo concede el micrófono, y solo a la propia web. Los scripts admiten
  `'unsafe-inline'` porque las páginas son estáticas: los datos que Next.js mete en `<script>` en línea
  solo se podrían autorizar con un _nonce_ por petición, lo que obligaría a renderizar cada visita.
- **Zod sin eval**: zod 4 prueba si puede compilar sus validadores con `new Function`; aquí no lo
  intenta (`src/lib/zod.ts`, impuesto por ESLint), porque el CSP lo prohíbe.
- **Firewall de Vercel**: protección DDoS de la plataforma, una regla que registra a los escáneres que
  buscan WordPress, `.env`, `.git` y similares, y _Bot Protection_ y _AI Bots_, de momento en modo
  registro. El límite de peticiones por IP lo pone Better Auth (más el bloqueo de la cuenta tras 10
  intentos): el del Firewall no está en el plan Hobby.

## Datos (`data/`)

| Ruta                       | Quién lo escribe                 | Contenido                                                                        |
| -------------------------- | -------------------------------- | -------------------------------------------------------------------------------- |
| `lección N/vocab.json`     | yo, a mano                       | palabras de esa clase                                                            |
| `lección N/exercises.json` | Claude (ver `instructions.txt`)  | notas, frases de ejemplo, huecos, traducciones, diálogos y preguntas por palabra |
| `lección N/phrases.json`   | `npm run phrases` (en cada push) | frases reales que solo usan palabras del vocabulario, la más nueva de esa clase  |
| `phrases-blocklist.txt`    | yo o Claude                      | frases que `npm run phrases` no debe recoger (una mal partida, una incorrecta…)  |
| `cedict.json`              | `npm run dictionary`             | diccionario CC-CEDICT compacto (CC BY-SA 4.0)                                    |
| `hsk2.json`                | `npm run hsk`                    | las 500 palabras del HSK 2 del HSK 3.0 (temario de 2025), para el inicio         |
| `instructions.txt`         | —                                | instrucciones para que Claude escriba el `exercises.json` de una clase           |

### Frases reales (`npm run phrases`)

[`scripts/build-phrases.ts`](scripts/build-phrases.ts) descarga cada fuente
([`scripts/phrases/sources/`](scripts/phrases/sources)), limpia cada frase (puntuación china, punto
final…) y la parte en palabras del vocabulario con las menos piezas posibles (中国人 es una palabra, no
中国 + 人): se queda con las que se pueden partir del todo y son frases enteras, no respuestas como
«是，我。»: al menos 3 palabras distintas y 6 caracteres (24 como mucho), sin 点 «un poco» leído como la
hora ni palabras que no son la suma de sus partes (国家 no es 国 + 家, ni 但是, 但 + 是).
Escribe el pinyin con el de cada `vocab.json` (y los cambios de tono de 一 y 不), guarda una sola copia de
cada frase (con la traducción española si la hay, o la de la fuente más fiable: Tatoeba, Wiktionary,
Mnemosyne y, al final, los subtítulos: de cada línea, su traducción más repetida, si aparece al menos 3
veces, y nunca líneas cortadas o con acotaciones, ni traducciones de una sola palabra como «Sí.»). Para
que sean variadas, de las que solo cambian en las personas o las partículas (你在说什么？, 他在说什么啊？)
guarda una, y como mucho 20 por cada palabra de la lección (si no, 说 llenaría la lección 12), hasta 400
por lección; prefiere las de unos 10 caracteres. Las ordena por pinyin para que cada frase nueva sea una
línea nueva en el _diff_.

| Fuente                                                                                                                | Qué se descarga                                               | Traducción       | Licencia               |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------- | ---------------------- |
| [Tatoeba](https://tatoeba.org)                                                                                        | exportaciones diarias por idioma (≈35 MB)                     | español e inglés | CC BY 2.0 FR           |
| [Wiktionary](https://en.wiktionary.org) vía [kaikki.org](https://kaikki.org)                                          | la página de cada palabra (solo frases completas en mandarín) | inglés           | CC BY-SA 4.0           |
| [Mnemosyne «20,000 Chinese sentences»](https://huggingface.co/datasets/swaption2009/20k-en-zh-translation-pinyin-hsk) | ejemplos de dict.cn para el HSK 1-4                           | inglés           | sin licencia explícita |
| [OpenSubtitles](https://www.opensubtitles.org) vía [OPUS](https://opus.nlpl.eu)                                       | subtítulos alineados chino-español y chino-inglés (≈1 GB)     | español e inglés | sin licencia explícita |

Las descargas se guardan en `.cache/phrases/` (fuera de git), así que repetirlo es rápido. Si una fuente
falla, se mantienen sus frases anteriores y se avisa; en GitHub Actions
([frases.yml](.github/workflows/frases.yml)) se sube el resto y el workflow acaba en rojo. Con
`npm run phrases -- --only=tatoeba,wiktionary` se ejecutan solo algunas (el resto conserva sus frases).
Para quitar una frase, se añade a `data/phrases-blocklist.txt`: si solo se borra del `phrases.json`,
vuelve en el siguiente _push_.

El formato completo de cada fichero está en la wiki: [Datos y lecciones](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/Datos-y-lecciones).

## Cuentas y progreso

- **Modo invitado**: se puede usar todo sin cuenta, pero no se guarda nada (al cerrar la app se pierde).
- **Con cuenta** (`/cuenta`): el progreso (las respuestas y los aciertos de cada palabra en cada destreza
  y de cada día, y el tiempo practicado) y los ajustes (también lo elegido para practicar) se guardan en
  MongoDB y se comparten entre dispositivos. Al entrar o crear la cuenta se puede
  añadir lo practicado como invitado.
- Las cuentas son de [Better Auth](https://www.better-auth.com) (usuario y contraseña): la sesión es su
  cookie HttpOnly, lo único que guarda el navegador además de la caché del _service worker_.
- **Ajustes → Copia de seguridad** permite exportar/importar `progress.json` y borrar el progreso.

### Base de datos

Variables de entorno (en local, en `.env.local`; en Vercel, en _Settings → Environment Variables_; ver
`.env.example`):

| Variable             |                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------- |
| `MONGODB_URI`        | cadena de conexión del clúster de Atlas (**secreta**)                               |
| `MONGODB_DB`         | nombre de la base de datos (por defecto `sinophile`; en local uso `sinophile_dev`)  |
| `BETTER_AUTH_SECRET` | firma las cookies de sesión de Better Auth (**secreta**; obligatoria en producción) |

Colecciones, todas con su tipo en `src/server/db.ts` (`Collection<…>` con el documento de cada una):
las de Better Auth, `user` (la cuenta, con sus ajustes), `account` (el hash de la contraseña, scrypt),
`session` (sesiones de 180 días) y `rateLimit`, y `progress` (un documento por cuenta). Los cambios de
progreso se envían en segundo plano y solo con lo que ha cambiado; el servidor los combina con lo
guardado (nunca se pierde lo hecho en otro dispositivo). Tras 10 contraseñas incorrectas seguidas la
cuenta se bloquea 15 minutos, y Better Auth limita además los intentos por IP. Las cuentas de antes de
Better Auth (colecciones `users` y `sessions`) se pasan solas la primera vez que entran, con el mismo
id, contraseña y progreso (o todas a la vez con `npm run migrate:auth`). Las funciones de Vercel corren en París (`vercel.json`), junto al clúster
(GCP europe-west1). En Atlas, _Network Access_ debe permitir conexiones desde Vercel (IP dinámica:
`0.0.0.0/0`).

<details>
<summary><b>API</b> (<code>src/app/api/</code>)</summary>

| Método            | Ruta                         | Para qué                                                        |
| ----------------- | ---------------------------- | --------------------------------------------------------------- |
| `GET`             | `/api/account`               | la cuenta de la sesión con su progreso y ajustes                |
| `POST`            | `/api/auth/sign-up/email`    | crear una cuenta (Better Auth)                                  |
| `POST`            | `/api/auth/sign-in/username` | iniciar sesión (Better Auth)                                    |
| `POST`            | `/api/auth/sign-out`         | cerrar la sesión (Better Auth)                                  |
| `POST`            | `/api/auth/delete-user`      | borrar la cuenta y su progreso, con la contraseña (Better Auth) |
| `POST` · `DELETE` | `/api/progress`              | enviar cambios del progreso; borrarlo                           |
| `PUT`             | `/api/settings`              | guardar los ajustes                                             |

Todas las peticiones que cambian algo deben ser JSON (defensa CSRF; Better Auth comprueba además el
origen). Más en la wiki:
[API y cuentas](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/API-y-cuentas).

</details>

## Desarrollo

Requiere **Node.js 24**.

```bash
npm install
cp .env.example .env.local   # y rellena MONGODB_URI
npm run dev                  # http://localhost:3000
npm run validate             # valida todas las carpetas de data/
npm run build && npm start
```

| Orden                                | Qué hace                                                                                                             |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                        | servidor de desarrollo                                                                                               |
| `npm run check`                      | lo que comprueba la CI salvo el build: tipos, lint, formato y tests                                                  |
| `npm test`                           | tests (Vitest): datos, lógica, la API contra un MongoDB en memoria y componentes (Testing Library)                   |
| `npm run test:coverage`              | los mismos tests, con cobertura (`coverage/`)                                                                        |
| `npm run test:e2e`                   | tests de extremo a extremo con Playwright contra el build (`npm run build` antes; las cuentas usan un MongoDB local) |
| `npm run lint` · `npm run typecheck` | ESLint · TypeScript                                                                                                  |
| `npm run format`                     | Prettier (`format:check` solo comprueba)                                                                             |
| `npm run validate`                   | valida todas las carpetas de `data/`                                                                                 |
| `npm run dictionary` · `npm run hsk` | regeneran `data/cedict.json` · `data/hsk2.json`                                                                      |
| `npm run phrases`                    | recoge las frases reales de cada lección (`data/lección N/phrases.json`; también lo hace la CI en cada _push_)       |
| `npm run migrate:auth`               | pasa a Better Auth las cuentas de antes que queden (opcional: cada una se pasa sola al entrar)                       |

`scripts/prepare-data.ts` se ejecuta antes de `dev`, `build`, `test` y `typecheck`: valida los datos y
genera `src/generated/lessons.json` (todo el vocabulario, que va dentro del JavaScript),
`public/data/exercises.json` y `public/data/phrases.json` (los ejercicios y las frases de todas las
clases, que se descargan al usarlos) y los
trazos de cada carácter usado (paquete `hanzi-writer-data`) en `public/strokes/`. Los tests de la API
descargan un `mongod` la primera vez.

## Calidad e integración continua

Cada _push_ y _pull request_ pasa por [GitHub Actions](https://github.com/Pablo-Caballero-Maria/sinophile/actions):

```mermaid
flowchart LR
    P(["push / PR"]) --> Q["Datos, lint, formato y tipos<br/>validate · ESLint · Prettier · tsc"]
    P --> T["Tests y cobertura<br/>Vitest + v8"]
    P --> B["Build y extremo a extremo<br/>next build · Playwright<br/>(MongoDB 8)"]
    P --> C["CodeQL<br/>JS/TS y workflows"]
    Q & T & B --> I["Insignia de cobertura<br/>(solo en main)"]
    P --> F["Frases reales<br/>npm run phrases → commit<br/>(solo en main)"]
```

| Comprobación                                                                                                                                                                                                    | Herramienta                                         | Dónde                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------ |
| Datos de las lecciones                                                                                                                                                                                          | `scripts/prepare-data.ts --check`                   | [ci.yml](.github/workflows/ci.yml)         |
| Lint, formato y tipos                                                                                                                                                                                           | ESLint (Next.js), Prettier y TypeScript estricto    | [ci.yml](.github/workflows/ci.yml)         |
| Tests unitarios, de integración (API + MongoDB en memoria) y de componentes                                                                                                                                     | Vitest, Testing Library, cobertura v8               | [ci.yml](.github/workflows/ci.yml)         |
| Build de producción                                                                                                                                                                                             | Next.js                                             | [ci.yml](.github/workflows/ci.yml)         |
| Tests de extremo a extremo (invitado, lecciones de `data/`, la pantalla de práctica y la sesión, diccionario, cuentas, ajustes, sin conexión y cabeceras de seguridad); fallan ante cualquier violación del CSP | Playwright en Chromium, con la API real y MongoDB 8 | [ci.yml](.github/workflows/ci.yml)         |
| Análisis de seguridad                                                                                                                                                                                           | CodeQL                                              | [codeql.yml](.github/workflows/codeql.yml) |
| Frases reales de cada lección (sube los `phrases.json` que cambian; en rojo si falla alguna fuente)                                                                                                             | `npm run phrases`                                   | [frases.yml](.github/workflows/frases.yml) |
| Dependencias                                                                                                                                                                                                    | Dependabot (npm y Actions)                          | [dependabot.yml](.github/dependabot.yml)   |
| Secretos                                                                                                                                                                                                        | escaneo de secretos con protección al hacer _push_  | ajustes del repositorio                    |

## Estructura

```
scripts/          prepare-data (genera los datos), data-files (lee data/), diccionario, iconos,
                  build-phrases + phrases/ (las frases reales: fuentes, descargas, segmentación, pinyin)
src/
  app/            páginas: inicio, practicar (la pantalla de práctica), sesion, leccion, diccionario, palabra,
                  progreso, ajustes, cuenta
  app/api/        rutas de la API (cuentas, progreso, ajustes)
  app/~offline/   lo que se ve sin conexión en una página aún no guardada
  app/serwist/    el service worker (/serwist/sw.js), construido con Serwist
  server/         solo servidor: MongoDB con colecciones tipadas, Better Auth (auth.ts), contraseñas,
                  bloqueo por intentos, migración de las cuentas antiguas, progreso y ajustes
  sw/             el service worker (worker.ts) y qué se cachea y cómo
  worker/         el Web Worker de los datos (CC-CEDICT, ejercicios, frases) y su cliente con Comlink
  components/     componentes de React, en PascalCase y por área: layout/ (barras, tema, proveedores),
                  ui/ (UI.tsx), hanzi/ (caracteres y lienzo), home/, settings/, practice/ (la pantalla
                  de práctica), exercises/, session/
  hooks/          hooks de React: useDictionary.ts (CC-CEDICT a través del worker)
  lib/
    account/      sesión en el navegador (invitado / cuenta), cliente de Better Auth, guardado en segundo plano
    data/         carga + validación de las lecciones
    exercises/    el catálogo de tipos de ejercicio (kinds.ts) y lo que la práctica incluye (config.ts),
                  palabras, frases y ejercicios de clase, la generación al azar, corrección y la sesión
    phrases/      las fuentes de las frases reales y cómo se citan
    progress/     modelo de progreso (respuestas y aciertos por palabra, destreza y día; combinación),
                  estadísticas, store en memoria
    settings/     ajustes (modelo + store en memoria) y tema claro/oscuro
    pinyin.ts     tonos, comparación tolerante, división en sílabas (con erhua)
    random.ts     el azar (crypto.getRandomValues) y un generador con semilla para los tests
    drawing.ts    dibujo a mano: trazos a SVG y la corrección de lo escrito de memoria
    speech.ts     voz (TTS) y reconocimiento
    dictionary.ts búsqueda
    hsk.ts        comparación del vocabulario con la lista del HSK 2 (HSK 3.0)
    zod.ts        zod sin eval (por el CSP): de aquí lo importa todo el código
    query.ts      el cliente de TanStack Query
    store.ts      los stores (zustand) de ajustes, progreso y cuenta
    security-headers.ts  las cabeceras de seguridad y el CSP de next.config.ts
docs/img/         capturas del README
```

## Documentación

La [wiki](https://github.com/Pablo-Caballero-Maria/sinophile/wiki) explica el proyecto con más detalle:

| Página                                                                                                       | Contenido                                                                      |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| [Arquitectura](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/Arquitectura)                         | páginas estáticas, API, datos generados y despliegue                           |
| [Datos y lecciones](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/Datos-y-lecciones)               | formato de `vocab.json` y `exercises.json`, validación y cómo añadir una clase |
| [Aprendizaje y ejercicios](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/Aprendizaje-y-ejercicios) | la práctica: combinaciones, azar, sesión, corrección, escritura y voz          |
| [API y cuentas](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/API-y-cuentas)                       | Better Auth, rutas, sesiones, contraseñas, sincronización del progreso         |
| [Desarrollo y pruebas](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/Desarrollo-y-pruebas)         | entorno local, tests, cobertura, CI y publicación de versiones                 |
| [Preguntas frecuentes](https://github.com/Pablo-Caballero-Maria/sinophile/wiki/Preguntas-frecuentes)         | dudas habituales                                                               |

## Contribuir

Las propuestas y correcciones son bienvenidas:

- Abre un _issue_ con la plantilla adecuada: [error](https://github.com/Pablo-Caballero-Maria/sinophile/issues/new?template=bug_report.yml),
  [mejora](https://github.com/Pablo-Caballero-Maria/sinophile/issues/new?template=feature_request.yml) o
  [error en el vocabulario o en un ejercicio](https://github.com/Pablo-Caballero-Maria/sinophile/issues/new?template=error_en_datos.yml).
- Los _pull requests_ siguen la [plantilla](.github/pull_request_template.md) y tienen que pasar la CI.
- Toda la participación se rige por el [código de conducta](CODE_OF_CONDUCT.md).
- Los problemas de seguridad se informan en privado, como explica [SECURITY.md](SECURITY.md).

## Cómo citar

Si usas sinophile en un trabajo, cítalo con los metadatos de [CITATION.cff](CITATION.cff) (GitHub ofrece
_Cite this repository_ en la barra lateral).

<details>
<summary>BibTeX</summary>

```bibtex
@software{caballero_maria_sinophile_2026,
  author  = {Caballero María, Pablo},
  title   = {sinophile: app web para estudiar vocabulario de chino mandarín},
  year    = {2026},
  version = {1.1.0},
  url     = {https://github.com/Pablo-Caballero-Maria/sinophile},
  license = {MIT}
}
```

</details>

## Licencia y créditos

El código está bajo la [licencia MIT](LICENSE). Los datos de terceros conservan sus licencias:
CC-CEDICT (CC BY-SA 4.0), Make Me a Hanzi / hanzi-writer-data (Arphic Public License), Hanzi Writer
(MIT), pinyin-pro (MIT) y la lista del HSK 3.0 de [ofou/hsk](https://github.com/ofou/hsk) (MIT), copia
del sistema oficial de consulta del《HSK 考试大纲》de 2025. Las frases reales vienen de
[Tatoeba](https://tatoeba.org) (CC BY 2.0 FR), [Wiktionary](https://en.wiktionary.org) (CC BY-SA 4.0, vía
[kaikki.org](https://kaikki.org)), las «20,000 Chinese sentences» de Mnemosyne (Brian Vaughan, ejemplos
de dict.cn) y los subtítulos de [OpenSubtitles](https://www.opensubtitles.org) alineados por
[OPUS](https://opus.nlpl.eu) (P. Lison y J. Tiedemann, 2016, _OpenSubtitles2016: Extracting Large
Parallel Corpora from Movie and TV Subtitles_, LREC 2016); cada tarjeta enlaza a su fuente.
