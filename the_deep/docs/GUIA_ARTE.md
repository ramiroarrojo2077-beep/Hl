# THE DEEP — Guía de dirección de arte

Referencia única para todo recurso gráfico del juego. Estilo: pixel art de RPG portátil
(cenital en 3/4, cuadrícula de 16 px, paletas limitadas, contorno oscuro, lectura clara a 1x).
Todo el arte es original y se genera con los scripts de `tools/art/` (nada se dibuja a mano
fuera del pipeline, así cualquier cambio de paleta se propaga a todas las piezas).

## 1. Resolución y medidas

| Elemento | Medida | Notas |
|---|---|---|
| Vista | 240×160 (hasta 355×160 en 20:9) | escalado entero, filtro *nearest* |
| Tile | 16×16 | atlas por región de 16 columnas |
| Personaje de pie | 16×24 (3 cuadros × 3 direcciones) | derecha = espejo de izquierda |
| Personaje nadando | 24×24 (4 cuadros × 3 direcciones) | buzo horizontal, ver §6 |
| Retrato | 40×40 | 3 modos (base, hablando, parpadeo) por expresión |
| Criatura chica | 16×16 | peces, crustáceos, medusas chicas |
| Criatura mediana | 24–32 px | rayas, pulpos, tortugas |
| Criatura grande | 48–64 px | ballenas, gigantes: se dibujan a escala, no se agrandan píxeles |
| Ícono de objeto | 16×16 | silueta legible sobre marco oscuro y claro |
| Ícono de HUD | 8×8 | 2–3 colores + contorno |
| Marcos de UI | 9-slice, borde de 3–4 px | esquinas redondeadas de 1 px |
| Fuente | bitmap 6 px de alto | sin suavizado |

Prohibido: escalar sprites a medias (×1.5), rotar sprites con filtrado, mezclar
resoluciones de píxel en un mismo objeto, degradados suaves que no sean tramado.

## 2. Contorno

- Color de contorno general `#181828` (casi negro azulado, nunca negro puro).
- Grosor 1 px. Contorno **selectivo**: los lados iluminados (arriba/izquierda) se aclaran
  hacia el color interno (`selout` en `px.py`), el lado en sombra queda oscuro.
- Criaturas: el contorno toma el tono más oscuro de su propia paleta (`outline_col`),
  así una medusa rosa no queda con línea gris.
- Tiles de suelo: **sin** contorno (sólo detalles con sombra proyectada de 1 px).
- Paredes: contorno sólo en los bordes libres (`#101018`), con esquinas redondeadas.

## 3. Luz y sombreado

- Fuente de luz única: **arriba a la izquierda**, desde la superficie.
- 3 a 4 tonos por material: luz, base, sombra, sombra profunda. El tono de luz tira a
  amarillo/cian (agua iluminada), la sombra tira a azul/violeta (`hue_shift_dark`), nunca gris.
- Volumen: `volume()` aplica luz en la parte alta de cada pieza y sombra en la baja.
- Tramado (Bayer 4×4) sólo en transiciones grandes: bordes de manchas de suelo,
  sombras de paredes, oscuridad de cuevas. Nunca en caras ni en sprites chicos.
- Sombra proyectada: elipse aplanada bajo los actores; las paredes proyectan sombra
  de 3–4 px sobre el suelo hacia abajo y a los costados.

## 4. Paletas por región e iluminación

Cada región tiene paleta propia de suelo, dos tipos de pared, pradera, cristal y tres
colores de acento (`REGIONS` en `tools/art/tiles.py`). La iluminación del mapa la dan
`ambient` (0–1), `tint`, cáusticas, rayos y las luces puntuales (cristales, lava, criaturas).

| Región | Profundidad | Clave de luz | Ambiente | Partículas |
|---|---|---|---|---|
| Arrecife de Luma | 12 m | sol pleno: cáusticas, rayos, arena cálida, corales saturados | 1.0 | motas claras que suben |
| Bosque de kelp | 24 m | luz verde filtrada, contraste medio, rayos tenues | 0.82 | esporas verdes |
| Ruinas de la Ciudad | 80 m | luz fría difusa, piedra desaturada, acentos turquesa y oro | 0.62 | sedimento en deriva |
| Zona Olvidada | 40 m | metal oxidado, luces de emergencia | 0.55 | polvo metálico |
| Cuevas | 60 m | oscuridad; la luz la dan cristales cian/violeta y la lámpara | 0.2 | destellos de cristal |
| Volcán | 800 m | rojo/naranja desde abajo (lava), sombras violáceas | 0.5 | brasas que suben |
| Borde abisal | 200 m | azul frío, nieve marina | 0.4 | nieve marina que cae |
| Fosa | 2000 m | negro azulado, sólo bioluminiscencia | 0.16 | puntos bioluminiscentes |
| Núcleo | 3000 m | máquina antigua: cian sobre azul profundo | 0.55 | chispas cian |

Regla: cuanto más profundo, menos saturación en el suelo y más saturación en las luces.

## 5. Mapas y tiles

Atlas por región (`assets/tiles/<región>.png`, 16 columnas). Filas:

| Fila | Contenido |
|---|---|
| 0 | suelos (6 lisos, 2 con detalle), alterno ×4, decorado ×4 |
| 1 | pradera (4 cuadros) + frente, respiradero, cristal |
| 2 | corrientes R/L/U/D (4 cuadros) |
| 3 | lava, vacío ×4, obstáculos ×8 |
| 4 | especiales (alga dura, roca agrietada, puerta sónica) + paredes llenas ×4 por tipo |
| 5–20 | pared A por máscara de 8 vecinos |
| 21–36 | pared B por máscara de 8 vecinos |
| 37 | bordes fundidos del suelo alterno (máscara de 4 vecinos) |
| 38 | detalles sueltos (8 tipos × 2 variantes) |
| 39 | sombras de pared |
| 40 | decoración sobre paredes (corales, algas, conchas, cristales) |
| 41–42 | manchas de suelo A y B con bordes tramados (máscara de 4 vecinos) |
| 43 | pradera variante B y pradera rala de borde (4 cuadros + frente) |
| 44 | decoración animada: 4 piezas × 4 cuadros (algas que se mecen, anémonas, grietas con burbujas, plantas que brillan) |
| 45 | pradera abierta por el jugador (planta que reacciona) |

Composición:
- **Paredes**: superficie superior con textura de rocas/coral continua entre tiles, borde
  claro de 1 px, **cara de acantilado de 8 px** con vetas, luz arriba y base oscura.
- **Suelo**: grandes manchas irregulares (ruido de baja frecuencia por mapa) rompen las
  superficies lisas; los detalles sueltos se concentran al pie de las paredes (30 %) y son
  escasos en campo abierto (5 %). Nunca dos detalles iguales en una fila.
- **Praderas**: tres variantes mezcladas por posición; las casillas del borde usan la
  variante rala; la animación arranca desfasada en cada casilla para que no se muevan en bloque.
- **Decoración animada**: velocidades distintas (2–6 cuadros/s) e inicio aleatorio.
- Nada decorativo bloquea el paso: lo que bloquea es obstáculo (fila 3) o pared.

## 6. Personajes

- Proporción de RPG portátil: cabeza ≈ 40 % del alto, cuerpo corto, piernas de 4–5 px.
- Caminar: 3 cuadros (quieto, paso A, paso B), 4 direcciones.
- Nadar: 4 cuadros de 24×24. De perfil el buzo va horizontal; de frente y de espaldas
  alterna **brazos al frente** (deslizamiento) y **brazos abiertos** (brazada); aletas en pala
  oscuras con punta amarilla que patean alternadas. Cada casilla es un impulso con
  frenado suave; el cuerpo flota sobre su sombra y el regulador suelta burbujas.
- Los colores de traje/pelo salen de la ficha del personaje (`CHARS` en `characters.py`),
  así de pie, nadando y en el retrato coinciden.

## 7. Criaturas

- Paleta de 3–4 tonos propia + contorno de su tono más oscuro.
- Escamas sugeridas con tramado sólo en peces de 24 px o más.
- Translucidez (medusas, ctenóforos): interior al 60–75 % de opacidad, borde opaco.
- Bioluminiscencia: píxeles de color de luz + luz puntual del motor (no halos pintados).
- Animaciones: nado (2–4 cuadros), giro, reposo, reacción (sorpresa/huida), aparición.
- Las criaturas no son enemigas: ninguna pose agresiva, ni dientes exagerados ni sangre.

## 8. Interfaz

- Marcos oscuros azul-pizarra con borde claro de 1 px y esquinas redondeadas (estilo
  portátil clásico). Texto claro sobre fondo oscuro; selección con cursor triangular y
  resaltado de 1 px.
- Íconos de 16 px con silueta reconocible; el color de rareza va en el marco, no en el ícono.
- Pantalla de descubrimiento: marco con brillo animado, criatura a escala entera, sin texto
  encima del sprite.

## 9. Efectos

- Partículas de 1–2 px, sin suavizado, con fundido de alfa (no de tamaño).
- Burbujas: sprite de 8×8 de 2 tamaños, suben oscilando y estallan en 1 cuadro.
- Descubrimiento / objeto raro: destello en cruz de 4 cuadros + anillo.
- Transición de región: fundido a color de la región destino.
- Máquinas y puertas: luces que se encienden en secuencia (no explosiones).

## 10. Rendimiento (Android)

- Un atlas por región; las capas de tiles son `TileMapLayer` (dibujo por lotes).
- Partículas de ambiente: ≤ 30 por zona, en CPU, sólo dentro de la vista.
- Shaders: cáusticas, rayos y oscuridad, todos de un solo pase y sin texturas extra.
- Animaciones de tiles por el propio TileSet (sin scripts por casilla).
- Filtro *nearest* en todo; sin mipmaps.
