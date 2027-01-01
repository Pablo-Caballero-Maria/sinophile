# Registro de cambios

Todos los cambios relevantes de sinophile se anotan aquí. El formato sigue
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa
[versionado semántico](https://semver.org/lang/es/). Cada versión tiene su etiqueta (`vX.Y.Z`) en el
repositorio.

## [Sin publicar]

### Cambiado

- **Node.js 26** en Vercel, en los tests de GitHub y para desarrollar; antes, el 24.
- **La app responde al instante**: reescrita sin Next.js ni React para que, una vez abierta, cada toque se
  pinte en uno o dos fotogramas. Al abrirse carga y prepara todo (ejercicios, frases y trazos); después no
  pide nada a la red. Es una sola página con Preact, un enrutador propio y un _service
  worker_ propio que la sirve desde el dispositivo; las secciones de la barra están siempre montadas y la
  página de un enlace se monta al tocarlo, antes de levantar el dedo. El README explica cómo («Por qué es
  rápida»).
- La barra, los botones de la sesión y, con ratón, los enlaces responden al pulsar, no al soltar. Fuera las
  animaciones que hacían esperar: la hoja de corrección y las pantallas aparecen sin deslizarse, las tarjetas
  giran en 0,1 s y el audio automático suena sin pausa previa.
- Las versiones nuevas se instalan por detrás y entran solas cuando no interrumpen una sesión ni pierden lo
  practicado como invitado.
- El CSP ya no necesita `'unsafe-inline'` en los scripts.
- Al volver de una ficha al diccionario, con «Volver» o con el botón Atrás, sigue lo que se había escrito y la
  lista está a la misma altura. La búsqueda forma parte de la dirección (`/diccionario?q=…`), así que tampoco
  se pierde al recargar.
- Al volver de una ficha a su lección, la lista de palabras también está a la misma altura. Abierta desde
  Inicio o Progreso, la lección empieza arriba.
- Al saltar de una ficha a otra (un carácter, una palabra relacionada), «Volver» lleva a la ficha anterior, a la
  altura a la que se dejó, y así hasta la lección o el diccionario; antes iba directamente a ellos.
- Fuera los subtítulos de «Diccionario» y «Tu progreso», y el texto de ayuda del buscador.
- **Los hanzi escritos a mano se corrigen solo por su forma**, de memoria o sobre la plantilla: da igual el
  orden, el sentido y el número de los trazos.
- **Frases reales más largas y variadas**: ya no se recogen respuestas como «是，我。» o «是的，行。»: una frase
  necesita al menos 3 palabras distintas y 6 caracteres, y una traducción de más de una palabra (fuera «Sí.»,
  «Nada.»). De las que solo cambian en las personas o las partículas (你在说什么？, 他在说什么啊？,
  他们说什么了？) cada lección guarda una, y como mucho 20 por cada una de sus palabras, para que 说 no llene
  la lección 12. Se prefieren las de unos 10 caracteres. Quedan unas 1 040 frases en lugar de 3 450.
- Las frases reales tampoco recogen 点 «un poco» leído como la hora (吃点什么, 快点), las palabras que no son la
  suma de sus partes (国家, 上海, 但是, 不过, 分手, 回事, 小说…), ni las traducciones en mayúsculas o con la
  codificación rota; la lista de bloqueo quita 70 más.

### Añadido

- **Lección 15**: la comparación, 26 palabras nuevas de las fotocopias de clase: 比 y lo que la matiza (更, 一点儿,
  得多, 多, 那么, 十分, 非常), 公斤 y 箱子, y los adjetivos con sus contrarios (高 / 矮, 美丽 / 丑陋, 瘦 / 胖, 硬 / 软,
  远 / 近, 大, 重, 慢, 坏, 聪明 y 无聊). 414 frases de ejemplo y 1 464 ejercicios, más de 50 por palabra; las notas
  explican por qué 很, 十分 y 非常 no van con 比, y cómo se niega (不比, 没有…那么…). 小, 快, 这么 y 还 ya estaban; la
  nota de 还 (lección 9) añade 比…还要….
- **Lección 14**: pedir, disculparse, dar las gracias e ir en taxi, 26 palabras nuevas de los ejercicios de
  clase (对不起, 没关系, 谢谢, 好的, 喂, 先生, 能, 没, 怎么, 多少, 看见, 学习, 回来, 坐, 出租车, 饭店…). 389 frases de
  ejemplo y 1 403 ejercicios, que no usan nada de la lección 15.
- Frases reales de las dos lecciones. Ya no se recogen 重要, 大家, 好像, 前天, 不好意思 ni 长大 partidas en sus
  caracteres, 最近 y 最好 cuando son «últimamente» y «más vale», ni 喂 «dar de comer»; 十分 detrás de la hora vuelve
  a ser 十 + 分, 最好的 es 最 + 好 + 的 y 没有钱, 没有 + 钱. La lista de bloqueo quita 67 más.
- **Muchos más ejercicios en la lección 13**: 537 frases de ejemplo y 2 004 ejercicios nuevos (huecos,
  traducciones en los dos sentidos, diálogos y preguntas) para sus 48 palabras, más de 40 por palabra, solo con
  vocabulario de las lecciones 1 a 13. En uno de los que ya había, 他 sobraba como distractor, porque también
  era correcto. Con tantas frases, preparar cada ejercicio tardaba más: lo que se compara de cada una se
  calcula ahora una sola vez.
- **Lección 13**: el trabajo, los estudios y los lugares, 48 palabras nuevas de las fotocopias de clase: las del
  texto sobre la familia (最, 最小, 每天, 到, 做, 念, 念书, 兄妹, 退休, 希望, 将来, 像, 一样…), las profesiones, con
  家庭主妇 y 工程师 (医生, 律师, 记者, 厨师…) y los sitios donde se trabaja (学校, 药店, 餐厅, 银行, 火车站…), con
  notas, frases de ejemplo y ejercicios. 工作, 好吃, 大学, 公司 y 年纪 ya estaban; 年纪 (lección 4) pasa de «edad
  (de personas mayores)» a «edad», porque también se dice 年纪最小. Las frases reales ya no parten 想念 («echar de
  menos») en 想 + 念, y la lista de bloqueo quita 28 más, mal partidas o mal traducidas (早上去, 做不了…), y
  recupera cinco con 歌手, que ya es una palabra.
- **Lección 12**: 15 caracteres agrupados por su radical (氵 河, 海, 洋; 亻 仁; 日 + 月 明; 忄 情; 彳 行, 往,
  徒; 宀 安, 室; 讠 说, 词, 语; y 心), con notas sobre el radical, frases de ejemplo y ejercicios. Los que casi
  nunca van solos se practican en palabras hechas con otras conocidas (海洋, 心情, 爱情, 安心, 不安, 小心, 开心,
  室外, 外语, 词语, 学徒, 行人). 行 es «caminar; vale (está bien)» y 明 «brillante; claro», porque las frases
  dicen 行吗？ y 明说. En sus frases reales, la lista de bloqueo quita 81 mal partidas o mal traducidas (日语,
  外行, 不用, 说不上来…).
- **Lección 11**: la familia, 28 palabras nuevas (家庭, 姥爷, 姥姥, 伯伯, 叔叔, 姑姑, 爸, 妈, 舅舅, 阿姨, 堂姐妹,
  堂兄弟, 表兄弟, 表姐妹, 侄子, 侄女, 孙子, 孙女, 外甥女, 外甥, 祖先, 亲戚, 姻亲, 长辈, 血统, 结婚, 婚姻 y 关系),
  con notas, frases de ejemplo y ejercicios; 我, 哥哥, 弟弟, 姐姐, 妹妹, 儿子, 女儿, 爷爷 y 奶奶 ya estaban en las
  lecciones 1, 2 y 10. 爷爷 y 奶奶 pasan a ser «abuelo paterno» y «abuela paterna», para distinguirlos de 姥爷 y
  姥姥; 爸 y 妈 son «padre; papá» y «madre; mamá», como 父亲/爸爸 y 母亲/妈妈. Las frases reales ya no recogen los
  tacos hechos con 妈 (他妈的, 去你妈的, 我的妈), y la lista de bloqueo quita 16 frases más mal traducidas o mal
  partidas (结婚周年, 上个星期…).
- **Lección 10**: 43 palabras nuevas de la clase, todas de la lista del HSK 2 (时, 手, 头, 万, 爷爷, 奶奶, 意思, 有时, 右, 这么, 过, 了, 过年,
  过去, 间, 进, 进去, 考, 快, 快乐, 快要, 没意思, 门口, 男孩儿, 女孩儿, 上去, 去年, 上午, 上学, 听, 外, 玩,
  下午, 下雨, 小时, 啊, 爱好, 本子, 长, 出, 出国, 出门 y 飞), con notas, frases de ejemplo y ejercicios. 万 es
  wàn y 听 es tīng (el papel decía «mà» y «yǐn»); las partículas 过 y 啊 son átonas (guo, a), como en el HSK,
  y 过 se traduce «partícula de experiencia (haber hecho algo alguna vez)» para no confundirla con 了. 男孩儿 y
  女孩儿 solo aparecen en sus propias frases. Las frases reales con palabras nuevas (下雨, 门口, 去年, 上学…)
  pasan a la lección 10, que llena sus 400; la lista de bloqueo quita 100 más (歌手, 出名, 分手, 爱上, 上周,
  快点, 过来 —que es el verbo guò—, 去不了 —con 了 liǎo—…) y deja volver las 11 que ya se parten bien.
- **Lección 9**: 65 palabras de la lista del HSK 1 (爱, 吧, 白天, 半, 包子, 边, 不要, 唱, 点, 分, 分钟, 歌, 公司,
  还, 汉字, 好吃, 好看, 回, 今年, 今天, 开车, 来, 冷, 零, 卖, 没事, 们, 明年, 哪个, 哪里, 哪儿, 哪些, 那边, 那个,
  那儿, 那些, 女士, 少, 事, 水果, 她们, 太, 天, 问, 下, 些, 写, 星期天, 一半, 一下, 一些, 有的, 有些, 雨, 元,
  早, 这边, 这个, 这儿, 中午, 字, 大学(生), 小学(生), 中学(生) y 它(们)), con notas, frases de ejemplo y
  ejercicios. Las cuatro últimas son dos palabras cada una (大学 y 大学生…), así que la lección tiene 69.
  星期天 entra como sinónimo de 星期日, que sigue siendo el «domingo» de las demás frases; 这儿, 那儿 y 哪儿
  solo aparecen en sus propias frases (las demás dicen 这里, 那里, 哪里).
- **Lección 8**: 51 palabras nuevas de la clase (los países 法国, 英国, 日本, 德国, 意大利 y sus
  nacionalidades, 美国人, 马德里 y 马德里本地人; 认识, 但, 家人, 明天, 可以, 用, 要, 冰水, 这些, 贵, 米饭,
  可乐, 学, 汉语, 和, 逛街, 去看电影, 去, 看, 电影, 客人, 员工, 杂志, 纸, 照片, 事情, 裤子, 鱼, 路, 伞,
  筷子, 绳子, y los clasificadores 位, 名, 条, 把, 根 y 支), con notas, frases de ejemplo y ejercicios.
  中国, 中国人, 西班牙, 西班牙人 (lección 1) y 美国 (lección 7) ya estaban. Las frases reales con 美国人 y
  家人 pasan a la lección 8, ya sin partir, y la lista de bloqueo quita 20 frases mal partidas (你好看,
  去年…), mal traducidas o malsonantes.
- **Frases reales** en cada lección (`data/lección N/phrases.json`): las frases de Tatoeba, Wiktionary
  (vía kaikki.org), las «20,000 Chinese sentences» de Mnemosyne (HSK 1-4) y los subtítulos de
  OpenSubtitles (OPUS, chino-español y chino-inglés) que se pueden decir solo con palabras de algún
  `vocab.json`, cada una en la lección de su palabra más nueva. Salen en las tarjetas del modo infinito las que
  tienen traducción al español (de las demás se guarda la inglesa), y llevan el pinyin de cada `vocab.json` con los
  cambios de tono de 一 y 不.
- **`npm run phrases`** (`scripts/build-phrases.ts`) las recoge, y el workflow **Frases** lo ejecuta en
  cada _push_ a `main` y sube los `phrases.json` que cambien. Si una fuente no se puede descargar, se
  mantienen sus frases anteriores, se sube el resto y el workflow acaba en rojo para avisar. Las descargas
  quedan en `.cache/phrases/` (y OpenSubtitles, en la caché de Actions); `data/phrases-blocklist.txt`
  quita las frases que estén mal.
- **Una pantalla de práctica** (`/practicar`, desde Inicio y desde cada lección) con las lecciones y **dos
  modos**, los dos sin fin y sin vidas. **Modo clase** da ejercicios variados, la mitad de los `exercises.json`
  de las clases y la otra mitad de todos los demás tipos (leer, escuchar, teclear, emparejar, escribir a mano,
  pronunciar), y termina con un resumen de respuestas, aciertos, tiempo y fallos. **Modo infinito** enseña
  tarjetas en español, de palabras, de frases o de ambas, y al girarlas, el hanzi y el pinyin, con un solo
  botón, «Siguiente»: no se puntúan. Las lecciones y lo que enseñan las tarjetas se guardan con los ajustes de
  la cuenta.
- **Combinaciones nuevas**: de cada palabra, cualquier cara a partir de cualquier otra (pinyin → hanzi o
  significado, significado → pinyin, sonido → pinyin elegido o tecleado, sonido → significado tecleado,
  significado o pinyin → decirlo en voz alta, repetir lo que oyes, dictado escrito a mano…); de cada frase
  de ejemplo de las clases, traducirla con fichas en los dos sentidos, montarla
  desde su pinyin, elegir su pinyin, elegir qué significa al oírla o desde su pinyin y repetirla.
- Vuelven, como tipos de ejercicio: **escribir de memoria con corrección** (ahora a partir del
  significado, del pinyin o de lo que oyes), **leer frases en voz alta**, el **dictado** de las frases de
  ejemplo y los ejercicios de **tonos** y de **escucha**.
- Ajustes → Estado de los datos cuenta las frases de cada lección, y los créditos citan sus fuentes.

### Cambiado

- **Los clasificadores son palabras aparte, como en la lista del HSK**: 本书, 件衣服 y 栋楼 (lección 3) pasan a
  ser 书 + 本, 衣服 + 件 y 楼 + 栋, y 只狗 (lección 6), 狗 + 只. Los sustantivos conservan su id y su progreso;
  张桌子 repetía 桌子, así que su id es ahora el clasificador 张. Los clasificadores nuevos tienen sus notas,
  frases y ejercicios, y las frases de todas las lecciones se escriben con las dos palabras.
- **Traducciones con un mismo criterio**: «;» entre significados, «,» solo entre las formas de una palabra
  (francés, francesa) y paréntesis para distinguir las que comparten significado: 明天 «mañana (el día
  siguiente)», 上午 «mañana (antes de mediodía)», 点 «hora (del reloj: las tres)», 小时 «hora (de duración)»,
  中文 «chino (idioma)». Se corrigen las que no decían lo que dicen las frases: 早 «¡buenos días!; temprano»,
  意思 «significado; sentido», 过去 «antes; el pasado», 爱 «amar; querer (a alguien); encantar», 认识
  «conocer», 边 «lado», 们 «sufijo de plural (para personas)»… data/instructions.txt explica el criterio.
- **Frases reales**: un clasificador solo cuenta si va detrás de un número o de 这, 那, 哪, 几, así que no
  entran 只 «solo» (我只是…), 本 como nombre ni 张 como apellido; 个 queda fuera de la regla (有个问题).
- **Lección 7**: 原子笔 (la palabra de Taiwán) pasa a ser 圆珠笔 (yuánzhūbǐ), y 橡皮擦, 橡皮 (xiàngpí), las
  de China continental, en el vocabulario, las frases y los ejercicios; las notas mencionan las de
  Taiwán. Conservan sus ids, así que no se pierde el progreso.
- **Aleatoriedad de verdad en lugar de repetición espaciada**: cada ejercicio es de un tipo al azar entre los
  elegidos, todos igual de probables, sobre una palabra o frase al azar (solo se evita la del ejercicio
  anterior), con números de `crypto.getRandomValues`.
- **El progreso solo guarda estadísticas**: respuestas y aciertos por palabra y destreza y por día, y el
  tiempo practicado. Progreso los muestra (actividad, destrezas, lecciones) y la ficha de cada palabra, sus
  aciertos por destreza.
- Inicio: una tarjeta **Practicar** (empezar con lo último elegido o elegir los ejercicios) y las lecciones
  en una lista, con cuántas palabras de cada una has practicado.
- **Tres secciones** en la barra de pestañas (móvil) y en la lateral (ordenador): Inicio, Diccionario y
  Progreso. La práctica empieza en Inicio, y los ajustes se abren con el engranaje de la barra superior,
  que ahora también se ve en el ordenador.
- El estilo es solo Tailwind: `globals.css` guarda únicamente su configuración (los colores de los dos temas
  en `@theme` y `@variant dark`, las fuentes, las animaciones y los márgenes de las zonas seguras del móvil,
  `pt-safe-top` y `pb-safe`), y lo demás son clases en cada elemento, también los valores por defecto de la
  página en `<html>` y `<body>`. Los componentes se ordenan por área (`layout/`, `ui/`, `hanzi/`, `home/`,
  `settings/`…) y el hook del diccionario está en `src/hooks/useDictionary.ts`.
- La descripción de la app (metadatos y manifiesto) ya no menciona los exámenes.

### Eliminado

- **Next.js, React y otras ocho librerías** (TanStack Query, Zustand, Zod, React Hook Form, Motion, Comlink,
  Serwist y Hanzi Writer): lo que hacían aquí lo hacen ahora unas pocas líneas propias o el navegador.
- **Vercel Web Analytics y Speed Insights**: trabajaban en cada cambio de página.
- El dibujo de memoria sin corrección y las tarjetas con «Me la sabía / No me la sabía».
- Los botones **Practicar esta palabra**, **Escribirla** y **Trazar** de la ficha de cada palabra.
- El **diccionario general** (CC-CEDICT, 108 563 entradas): se busca solo en tu vocabulario, y la app descarga
  6,5 MB menos. Los caracteres sueltos y las palabras de la lista del HSK 2 conservan su ficha, con el
  significado de la lectura que se aprende (读 es dú, «to read», y no dòu, «comma»).
- El **traductor** del diccionario.
- La casilla del **modo silencioso** en Inicio: ahora solo está en los ajustes.
- Las **cajas de Leitner** (la repetición espaciada) y la presentación de palabras nuevas de las lecciones.
- La **gamificación**: XP, niveles, meta diaria, rachas, combos, logros, estrellas por lección, récords, vidas
  y el confeti. De lo que se guardó con versiones anteriores, la cuenta conserva las respuestas y los
  aciertos; XP, logros, récords, exámenes y cajas se descartan al guardar.
- Los modos de práctica por separado (lección, infinito con vidas, tarjetas y escritura) y, de versiones
  anteriores, Repaso, Examen, Escucha, Pronunciación, Pinyin y tonos y Frases: sus ejercicios salen ahora en
  el modo clase.
- Los ajustes **Meta diaria**, **Ejercicios por sesión** y **Pronunciación en las lecciones** (la
  pronunciación sale en el modo clase cuando hay micrófono y no está el modo silencioso).

### Corregido

- El lienzo para escribir los caracteres se veía negro, con la tinta casi del mismo color, en Android y en iOS.
- **Cientos de miles de peticiones al día de los rastreadores de Google**: el camino que deshace «Volver» iba en
  los enlaces de las fichas (`?desde=…`), así que cada una llevaba a direcciones nuevas, sin fin, y se pedían
  todas. Ahora cada palabra tiene una sola dirección y el camino se guarda en el historial del navegador;
  «Volver» funciona igual. Además, `robots.txt` deja a los rastreadores solo las páginas sin `?`.
- **Volver**, en la ficha de una palabra abierta desde el diccionario, vuelve al diccionario (a la búsqueda o a
  la altura de la palabra en la lista), no a la lección de la palabra.
- Las frases reales se parten en palabras con el emparejamiento máximo inverso cuando dos particiones
  tienen las mismas palabras: 有时间 es 有 + 时间 (no 有时 + 间), 有名字 es 有 + 名字 (no 有名 + 字) y 你好看,
  你 + 好看.
- El _service worker_ sirve los scripts de los Web Workers con la URL con la que se piden: Turbopack lleva
  en ella (`#params=…`) la configuración del worker, que se perdía al servirlo desde la caché.

## [1.3.0] - 2026-11-26

### Añadido

- **Lección 7**: 23 palabras nuevas de la clase (谁, 你呢, 英语, 很, 百, 千, 电脑, 原子笔, 铅笔, 橡皮擦,
  办公室, 门, 窗户, 铅笔盒, 抽屉, 柜子, 衣柜, 灯, 背包, 钱包, 包裹, 美国 y 口), con notas, frases de
  ejemplo y ejercicios. 几 ya estaba en la lección 4. La nota de 书包 menciona 背包.
- **Tarjetas que empiezan por la cara que elijas** (en Practicar): español (detrás, el hanzi, el pinyin y la
  pronunciación), hanzi, pinyin o sonido (detrás, el resto), o una mezcla. La de sonido entrena la
  escucha y no se ofrece en modo silencioso.
- **Cabeceras de seguridad** en todas las respuestas: Content Security Policy (solo la propia web y los
  servicios que usa), HSTS, `nosniff`, sin incrustar, `Referrer-Policy`, `Cross-Origin-Opener-Policy` y
  `Permissions-Policy` (el micrófono, solo para la propia web). Los tests de extremo a extremo fallan ante
  cualquier violación del CSP.
- **Firewall de Vercel**: una regla que registra las sondas de escáneres (WordPress, `.env`, `.git`…) y
  _Bot Protection_ y _AI Bots_ en modo registro.
- `favicon.ico`.

### Cambiado

- **La lista del inicio es la del HSK 2 del HSK 3.0**: las 500 palabras del temario de 2025 (300 del nivel 1
  y 200 del nivel 2, de [ofou/hsk](https://github.com/ofou/hsk)) en lugar de las 150 del HSK 1 de HSK 2.0;
  se muestran por nivel, y las que se escriben igual (点, 花, 过) con su categoría gramatical.
- **Zod** valida los formularios, el cuerpo de las peticiones a la API, las variables de entorno del
  servidor y todo lo descargado (ejercicios, CC-CEDICT, trazos y las respuestas de los traductores); los
  ajustes se sanean con un esquema. Va sin `eval`, como exige el CSP.
- **Zustand** es el motor de los stores (ajustes, progreso y cuenta), con selectores para que cada
  componente solo se actualice con lo que lee.
- **TanStack Query** carga los ejercicios, CC-CEDICT, los trazos y las traducciones (una descarga por
  recurso, compartida por toda la app) y lleva las acciones de la cuenta.
- **React Hook Form** en los formularios de la cuenta y en el traductor del diccionario.
- **Motion** anima la hoja de corrección tras cada respuesta (entra y sale; mientras sale ya no responde)
  y los errores de los formularios; nada si el sistema pide reducir el movimiento.
- El portfolio está ahora en pablo-caballero.vercel.app.

## [1.2.0] - 2026-11-22

### Añadido

- **Cuentas con [Better Auth](https://www.better-auth.com)** (usuario y contraseña, con su plugin
  `username`) en `/api/auth/*`, sobre su adaptador oficial de MongoDB (colecciones `user`, `account`,
  `session` y `rateLimit`). Siguen el bloqueo de 15 minutos tras 10 contraseñas incorrectas seguidas (ahora
  un _hook_ de Better Auth), las sesiones de 180 días en una cookie HttpOnly y borrar la cuenta pidiendo la
  contraseña; Better Auth añade su límite de intentos por IP y la comprobación del origen. Requiere
  `BETTER_AUTH_SECRET`.
- **Migración de las cuentas de antes** (colecciones `users` y `sessions`): cada una pasa sola a Better Auth
  la primera vez que entra o que alguien intenta registrar su nombre, con el mismo id (su progreso sigue
  enlazado), la misma contraseña (su hash scrypt se sigue comprobando) y sus ajustes; o todas a la vez con
  `npm run migrate:auth`. Sus sesiones abiertas no se pueden pasar: hay que volver a entrar una vez.
- **Funciona sin conexión**: un _service worker_ (Serwist, `src/sw/`) precachea el build, las lecciones, los
  ejercicios y los trazos, y descarga todas las páginas al instalarse; las páginas van primero a la red y
  sin conexión salen de la caché, la API nunca se cachea y CC-CEDICT se guarda tras su primer uso. Página
  `/~offline` para lo que no esté guardado.
- Botón de tema (claro/oscuro) en la barra superior y esqueleto de carga de cada página (`loading.tsx`).
- Tests: los flujos de Better Auth contra MongoDB en memoria (registro, entrada, salida, bloqueo, borrar
  la cuenta, migración de cuentas antiguas), las contraseñas antiguas, el enrutado del _service worker_ y el
  tema (132 tests de Vitest); en Playwright, abrir páginas no visitadas sin conexión y el tema (16 e2e).
- **Prettier** (110 columnas, con `prettier-plugin-tailwindcss` para el orden de las clases) y
  `eslint-config-prettier`: `npm run format` y `npm run format:check`, que la CI también comprueba. Todo
  el código y la documentación están formateados con él (`data/` no: las lecciones se escriben a mano).
- `npm run check`: tipos, lint, formato y tests, como en las otras webs.
- Tests de componentes con **Testing Library** (`@testing-library/react`, `jest-dom` y `user-event`) en
  jsdom, como en las otras webs: el control segmentado, el interruptor y la casilla del modo silencioso
  (118 tests en total).

### Cambiado

- **El tema es claro por defecto** y ya no sigue al del sistema: claro u oscuro, a elegir (la opción
  «Automático» desaparece; las cuentas que la tenían pasan a claro).
- **Consultas tipadas**: cada colección de MongoDB es un `Collection<…>` con el tipo de su documento,
  también las de Better Auth que se tocan (`user` y `account`), y las heredadas (`users`, `sessions`).
- Los esqueletos de carga son utilidades de Tailwind (animación `animate-shimmer`) en lugar de la clase
  CSS `.skeleton`.
- La web ya no envía la cabecera `X-Powered-By: Next.js` (`poweredByHeader: false`).
- Los ficheros de los componentes (`src/components/`) se llaman en PascalCase (`UI.tsx`, `Hanzi.tsx`,
  `session/Player.tsx`…), como en las otras webs; `exercises/index.tsx` sigue siendo la entrada de su carpeta.

### Eliminado

- `POST /api/auth/register`, `/api/auth/login` y `/api/auth/logout` y `DELETE /api/account`: los
  sustituyen las rutas de Better Auth.

## [1.1.0] - 2026-11-21

### Añadido

- **Tests de extremo a extremo con Playwright** (`e2e/`, `npm run test:e2e`): 14 tests en Chromium contra el
  build de producción, con la API real y MongoDB: el inicio como invitado, que cada lección de `data/` tenga
  su página con todas sus palabras, el principio de una lección, el modo silencioso, la configuración del
  examen, el diccionario (español, pinyin sin tonos y CC-CEDICT), la ficha de palabra, el traductor, crear
  una cuenta, cerrar sesión y volver a entrar, una contraseña incorrecta y que los ajustes se guarden en la
  cuenta. Cualquier error en la consola del navegador hace fallar el test.
- La CI ejecuta los tests de extremo a extremo con un servicio `mongo:8`.
- **Vercel Web Analytics** (visitas, sin cookies) y **Speed Insights** (Core Web Vitals de visitas reales),
  solo en el build que hace Vercel.

## [1.0.0] - 2026-11-21

### Añadido

- Integración continua con GitHub Actions: validación de `data/`, ESLint, TypeScript, tests con
  cobertura (Vitest + `@vitest/coverage-v8`, resumen en cada ejecución e insignia en el README) y build
  de Next.js en cada _push_ y _pull request_.
- `npm run test:coverage`.
- Seguridad: análisis con CodeQL, Dependabot (npm y GitHub Actions), escaneo de secretos con protección
  al hacer _push_ y [política de seguridad](SECURITY.md) con avisos privados.
- Licencia [MIT](LICENSE), [código de conducta](CODE_OF_CONDUCT.md), [CITATION.cff](CITATION.cff),
  plantillas de _issues_ (error, mejora y error en los datos de una lección) y de _pull request_.
- [Wiki](https://github.com/Pablo-Caballero-Maria/sinophile/wiki) con la arquitectura, el formato de
  los datos, el aprendizaje, la API y el desarrollo.

### Cambiado

- README reorganizado, con insignias, índice, diagramas y capturas.

## [0.6.0] - 2026-11-19

### Añadido

- Lección 6: 早上好, 想, clasificadores, 是什么颜色的 y más colores.

## [0.5.0] - 2026-11-18

### Añadido

- Lección 5.
- **Tu vocabulario** en el inicio: cuántas palabras conoces, cuántas son del HSK 1 y qué parte del HSK 1
  dominas, con la lista de sus 150 palabras (`data/hsk1.json`, `npm run hsk`).

### Cambiado

- `instructions.txt` permite corregir lecciones anteriores.
- Los invitados solo cuentan las palabras que practican, y cada cuenta las que ha practicado.
- Dependencias actualizadas.

## [0.4.0] - 2026-11-14

### Añadido

- Lección 4: presentaciones, la edad, 周/号 y los colores.

## [0.3.0] - 2026-11-06

### Añadido

- **Modo silencioso**: quita los ejercicios de escucha y de pronunciación y apaga los sonidos.
- Escritura libre de hanzi sin corregir, pensada para iPad y Apple Pencil.

### Cambiado

- La lección 2 se divide en las lecciones 2 y 3, según la lista de hanzi de la clase.
- Nuevos colores por tono y correcciones de vocabulario.

## [0.2.0] - 2026-11-04

### Añadido

- Una carpeta por clase (`data/lección N/`) con su `vocab.json` y su `exercises.json`.
- Cuentas con el progreso y los ajustes guardados en MongoDB Atlas, con una pequeña API en
  `src/app/api/` (la web deja de ser 100 % estática), y modo invitado.
- 这里/那里 y la lección del 3 de noviembre.

### Eliminado

- La migración desde `localStorage`: el navegador ya solo guarda la cookie de sesión.

## [0.1.0] - 2026-11-03

### Añadido

- Primera versión, 100 % estática (`output: "export"`): vocabulario por fechas en `data/vocab.json`,
  ejercicios en `data/exercises.json`, repetición espaciada, escritura de hanzi con Hanzi Writer, voz,
  diccionario CC-CEDICT y progreso en el navegador con sincronización opcional con GitHub
  (`progress.json`).
- Node.js 24.x fijado para los builds de Vercel.

[Sin publicar]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v1.3.0...HEAD
[1.3.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v0.6.0...v1.0.0
[0.6.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/Pablo-Caballero-Maria/sinophile/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Pablo-Caballero-Maria/sinophile/releases/tag/v0.1.0
