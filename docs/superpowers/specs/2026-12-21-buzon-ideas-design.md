# Buzón de ideas navideño — diseño

## Para qué

Una página tipo "Abeto" pero propia: en lugar de un árbol, un muñequito pixel art del dueño tipeando en su notebook, con el cartel "Dejame tu idea para programar". Los amigos dejan ideas de proyectos; el dueño las abre el 25 de diciembre a las 00:00 (hora de Argentina). Se comparte con un link público; el dueño lee con un link secreto. Costo: $0.

## Objetivos

- Escena pixel art animada, de noche: una habitación con solo un escritorio, la notebook y una ventana con la luna y partes de casas. El muñequito (parecido al dueño, a partir de sus fotos) tipea, parpadea, la pantalla le ilumina la cara. Atrás, una caja de cartón con el contador de ideas.
- "Mandar idea": se abre una hoja, la persona escribe la idea (máx. 500 caracteres) y su nombre (opcional). Al enviar: la hoja se dobla en tres, entra al sobre, el sobre se cierra con sello, vuela y cae en la caja, que se sacude.
- Se pueden mandar ideas desde ya y también después del 25.
- Nadie puede leer las ideas antes del 25/12/2026 00:00 -03:00. Lo bloquea el servidor, no solo la página.
- Desde esa hora, con el link secreto, la caja se abre y el dueño saca los sobres de a uno; cada uno se desdobla y muestra la idea y el nombre. Antes de esa hora, el link secreto muestra una cuenta regresiva.
- Botón para descargar todas las ideas (JSON), porque la base gratis se borra a los 30 días.
- La página despierta al servidor apenas alguien la abre, así el envío no se demora.

## No-objetivos

- Cuentas, login, moderación, edición o borrado de ideas por quien las mandó.
- Otras decoraciones (lucecitas, nieve: en Argentina es verano).
- Tocar la app "Precio de Fábrica" que vive en este repo.

## Anti-objetivos

- Que alguien pueda leer las ideas antes de tiempo o sin el link secreto.
- Que la clave secreta quede en el repo (el repo es público).
- Que se vea borroso: el pixel art se escala nítido.

## Restricciones

- Hosting gratis en Render (ya conectado): un static site para la página y un web service gratis para la API, más Postgres gratis. El web service gratis se duerme a los 15 min sin uso (tarda ~30–50 s en despertar); la base gratis vence a los 30 días (~20/01/2027).
- Plazo: tiene que estar andando antes del 25/12.
- Repo público: la clave del dueño va solo como variable de entorno en Render.

## Enfoques considerados

1. **Render: static site + web service + Postgres (elegido).** Todo gratis, ya conectado, se despliega desde acá sin que el dueño cree cuentas. Contra: el servidor se duerme y la base vence a los 30 días; se mitiga despertándolo al abrir la página y con el botón de descarga.
2. **GitHub Pages + Supabase.** Sin servidor que se duerma ni base que venza, pero obliga al dueño a crear una cuenta en Supabase y pasar credenciales. Más pasos para él.
3. **Un único web service en Render que sirve página y API.** Más simple, pero el primer visitante después de un rato espera ~50 s con la pantalla en blanco. Descartado.

## Cómo se construye (decidido)

- Carpeta `ideas-navidad/` en este repo, en la rama de trabajo.
- Página estática (HTML + JS + canvas), resolución interna baja escalada con `image-rendering: pixelated`. Sprites dibujados por código desde mapas de píxeles, con la paleta del personaje en un solo lugar para ajustarla a las fotos. Fuente pixel auto-hospedada.
- API en Node 22 (sin framework, `pg` como única dependencia):
  - `GET /api/estado` → `{ cantidad, abreEn, abierta }`
  - `POST /api/ideas` `{ texto, nombre? }` → valida largo, límite por IP.
  - `GET /api/ideas` con header `x-clave` → 401 sin clave válida; 423 si todavía no es la hora; si no, la lista.
  - CORS solo para el origen del static site.
- Link secreto: `/abrir.html#<clave>` (el fragmento no viaja en las URLs que ve el servidor de la página).
- Variables: `CLAVE`, `ABRE_EN` (default `2026-12-25T00:00:00-03:00`), `DATABASE_URL`, `ORIGEN_PAGINA`.

## Personaje (a partir de la foto del dueño)

- Pelo castaño oscuro, tupido, con flequillo recto que tapa la frente y un poco desordenado arriba.
- Piel clara, cara redonda, cejas oscuras y marcadas, ojos marrón oscuro.
- Ropa: el dueño dejó cambiarla. Decisión del constructor: remera roja (toque navideño, en Argentina es verano).
- La foto no se sube al repo ni a la página; solo se usan sus rasgos para el sprite.

## Queda para el constructor

- Tamaños exactos de la escena y los sprites, tiempos de las animaciones, textos menores.
