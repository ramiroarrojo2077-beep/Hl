# Buzón de ideas navideño

Página pixel art donde tus amigos te dejan ideas para programar. Cada idea se dobla, entra en un sobre y cae en la caja de cartón. La caja se abre el **25 de diciembre a las 00:00 (hora de Argentina)**.

## Links

- **Público** (pasáselo a todos): https://ideas-navidad.onrender.com
- **Para abrir la caja** (solo vos): `https://ideas-navidad.onrender.com/abrir.html#<CLAVE>`
  La clave está guardada como variable `CLAVE` del servicio `ideas-navidad-api` en Render. No la compartas: con ella se leen todas las ideas.

## Cómo funciona

- `web/`: la página (sin build). `index.html` es la pública; `abrir.html`, la del dueño.
  - `js/dibujo.js`: motor de sombreado (contorno, sombra y brillo automáticos por material).
  - `js/personaje.js`: el personaje de perfil. `js/escena.js`: la habitación. `js/carta.js`: la animación del sobre.
- `server/`: API en Node 22 + Postgres.
  - `GET /api/estado` → cantidad de ideas y hora de apertura.
  - `POST /api/ideas` → guarda una idea (máx. 500 caracteres; nombre opcional de hasta 40; 10 por persona cada 10 minutos).
  - `GET /api/ideas` con header `x-clave` → las ideas, solo desde `ABRE_EN`.
- `render.yaml`: base y API en Render (plan gratis).

## Plan gratis: tené en cuenta

- El servidor se duerme a los 15 minutos sin visitas y tarda ~1 minuto en despertar. La página lo despierta apenas alguien entra.
- **La base gratis vence el 20 de enero de 2027.** Antes de esa fecha, entrá con tu link y tocá **Descargar ideas**.

## Desarrollo

```bash
cd server && npm install && npm test          # 15 pruebas
PORT=3001 CLAVE=prueba ORIGEN_PAGINA=http://localhost:8090 node server.ts
python3 -m http.server 8090 --directory ../web
```
