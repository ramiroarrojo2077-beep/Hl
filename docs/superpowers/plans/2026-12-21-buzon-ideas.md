# Buzón de ideas navideño — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página pixel art donde los amigos dejan ideas en sobres que caen en una caja; el dueño las abre el 25/12 00:00 (-03:00) con un link secreto.

**Architecture:** Static site (HTML + canvas, sin build) en Render + API Node 22 en un web service gratis de Render + Postgres gratis. La API guarda ideas y solo las devuelve con la clave y después de `ABRE_EN`.

**Tech Stack:** Node 22 (type stripping, `node:test`), `pg`, canvas 2D, Render.

**Spec:** `docs/superpowers/specs/2026-12-21-buzon-ideas-design.md`

## Global Constraints

- Todo en `ideas-navidad/`; no tocar `src/`, `public/` ni `package.json` de la raíz.
- `ABRE_EN` default `2026-12-25T00:00:00-03:00`. Idea: 1–500 caracteres (trim). Nombre: opcional, máx. 40.
- La clave nunca se commitea (repo público). Solo en variables de Render.
- Pixel art nítido: `image-rendering: pixelated`, escala entera.
- Escena: habitación de noche con solo escritorio, notebook y ventana con luna y partes de casas; caja de cartón atrás. Sin lucecitas ni nieve.
- Personaje: pelo castaño oscuro tupido con flequillo recto, piel clara, cara redonda, cejas oscuras, ojos marrón oscuro, remera roja.

## Review Focus

- Clave incorrecta o ausente antes y después del 25 → 401, nunca ideas.
- Clave correcta un minuto antes de `ABRE_EN` → 423 con `abreEn`.
- Texto con HTML/`<script>` → se muestra como texto, no se ejecuta (usar `textContent`).
- Servidor dormido (cold start ~50 s) al enviar → el sobre espera con mensaje "despertando…", reintenta, no pierde el texto.
- Mismo IP mandando en ráfaga → 429 después de 10 por 10 minutos.

---

### Task 1: API

**Files:**
- Create: `ideas-navidad/server/package.json` (`"type":"module"`, dep `pg`, scripts `start`, `test`)
- Create: `ideas-navidad/server/almacen.ts` — `interface Almacen { agregar(i: {texto: string; nombre: string|null}): Promise<void>; contar(): Promise<number>; listar(): Promise<Idea[]> }`, `crearAlmacenMemoria()`, `crearAlmacenPg(url)` (crea la tabla `ideas(id serial, texto text, nombre text, creada timestamptz default now())` si no existe).
- Create: `ideas-navidad/server/app.ts` — `crearManejador(opts: {almacen, clave, abreEn: Date, origen: string, ahora?: () => Date}): http.RequestListener`
- Create: `ideas-navidad/server/server.ts` — lee env (`PORT`, `DATABASE_URL`, `CLAVE`, `ABRE_EN`, `ORIGEN_PAGINA`), elige almacén, escucha.
- Test: `ideas-navidad/server/app.test.ts`

**Interfaces — Produces (HTTP):**
- `GET /api/estado` → `200 {cantidad: number, abreEn: string, abierta: boolean}`
- `POST /api/ideas` body `{texto, nombre?}` → `201 {cantidad}` | `400 {error}` | `429 {error}`
- `GET /api/ideas` header `x-clave` → `200 {ideas: {id, texto, nombre, creada}[]}` | `401` | `423 {abreEn}`
- CORS: `Access-Control-Allow-Origin: <origen>`, preflight `OPTIONS` 204 con `content-type, x-clave`.

- [ ] Tests (`node --test`), con almacén en memoria y `ahora` fijo: estado inicial `{cantidad:0, abierta:false}`; POST válido → 201 y cantidad 1; texto vacío/solo espacios → 400; 501 caracteres → 400; nombre de 41 se recorta a 40; GET sin clave → 401; clave mala después de abrir → 401; clave buena antes → 423; clave buena después → 200 con la idea; 11.º POST del mismo IP en 10 min → 429; OPTIONS → 204 con headers CORS.
- [ ] Correr, ver fallar; implementar; correr, ver pasar.
- [ ] Commit.

### Task 2: Motor pixel art y escena

**Files:**
- Create: `ideas-navidad/web/index.html`, `ideas-navidad/web/estilo.css`
- Create: `ideas-navidad/web/js/pixel.js` — `crearSprite(mapa: string[], paleta: Record<string,string>): HTMLCanvasElement`; lienzo interno 320×180 escalado entero.
- Create: `ideas-navidad/web/js/escena.js` — `crearEscena(ctx): { dibujar(t: number): void, caja: {x,y,w,h}, sacudirCaja(): void, cantidad: number }`: pared, ventana (luna, cielo con estrellas, techos y ventanas de casas encendidas), escritorio, notebook con brillo, personaje con manos tipeando (2 frames), parpadeo, caja de cartón con contador.
- Create: `ideas-navidad/web/fuentes/` — fuente pixel auto-hospedada.

- [ ] Verificación visual: servir `web/` local, captura con Playwright a 2×, revisar parecido y nitidez.
- [ ] Commit.

### Task 3: Mandar idea

**Files:**
- Create: `ideas-navidad/web/js/api.js` — `API_URL` (de `config.js`), `estado()`, `mandarIdea(texto, nombre)` con reintentos mientras el servidor despierta (hasta ~90 s), `despertar()` al cargar.
- Create: `ideas-navidad/web/js/config.js` — `export const API_URL = "…"`.
- Create: `ideas-navidad/web/js/carta.js` — `animarEnvio(escena, texto): Promise<void>`: hoja se dobla en tres (3 frames), entra al sobre, solapa se cierra, sello rojo, vuela en arco a la caja, la caja se sacude, contador +1.
- Modify: `index.html` — botón "Mandar idea", hoja pixel con textarea (500) y nombre (40), contador de caracteres, estado "despertando…".

- [ ] Prueba manual con Playwright contra la API local (almacén en memoria): enviar, ver la animación, contador sube; texto `<b>x</b>` llega literal.
- [ ] Commit.

### Task 4: Página del dueño

**Files:**
- Create: `ideas-navidad/web/abrir.html`, `ideas-navidad/web/js/abrir.js` — toma la clave de `location.hash`; antes de `abreEn`, cuenta regresiva (d h m s) y vuelve a pedir al llegar a 0; después, la caja se abre, los sobres se apilan, clic saca uno que se desdobla y muestra texto + nombre ("Anónimo" si falta) + fecha; botón "Descargar ideas" (JSON); clave mala → mensaje "Link inválido".

- [ ] Prueba con Playwright: `ahora` antes → cuenta regresiva; `ABRE_EN` en el pasado → sobres y lectura; clave mala → mensaje.
- [ ] Commit.

### Task 5: Publicar en Render

- [ ] Push de la rama `claude/keen-darwin-gv28z7`.
- [ ] Postgres free `ideas-navidad-db`; web service free `ideas-navidad-api` (root `ideas-navidad/server`, `npm install`, `npm start`), env `DATABASE_URL`, `CLAVE` (aleatoria, 24 bytes base64url), `ABRE_EN`, `ORIGEN_PAGINA`; static site `ideas-navidad` (publish `ideas-navidad/web`).
- [ ] `config.js` con la URL real de la API; push.
- [ ] Verificación de punta a punta en producción: estado, enviar una idea de prueba, GET con clave → 423; CORS ok desde el static site.
- [ ] README corto en `ideas-navidad/README.md` (links, cómo leer, descargar antes del 20/01).
