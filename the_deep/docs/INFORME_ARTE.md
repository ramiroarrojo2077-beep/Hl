# THE DEEP v1.3 — Informe de recursos gráficos mejorados

Este informe lista cada recurso gráfico que cambió en la pasada de dirección de arte, cómo se
generó y cómo se verificó. Todo el arte es original y sale de los generadores de
`tools/art/` (Python) o se dibuja en el motor; no se borró ningún recurso sin reemplazo
verificado. La guía que define las reglas está en `docs/GUIA_ARTE.md`.

## 1. Tilesets de región (`assets/tiles/*.png`, 10 atlas)

Generador: `tools/art/tiles.py`. Cada atlas pasó de 40 a **52 filas** (256×832 px).

| Recurso | Antes | Ahora |
|---|---|---|
| Superficie de pared «roca» (Luma, Bosque, Cuevas, Borde, Fosa) | color plano con puntos | piedras encastradas continuas entre tiles, con canto de luz y de sombra |
| Pared «arrecife» (Luma) | rosa plano con puntos | cabezas de coral redondeadas con surcos y pólipos |
| Pared «ladrillos» (Ciudad) | grilla plana | cada ladrillo con canto superior iluminado e inferior en sombra |
| Cara frontal de pared (todas) | franja de 6 px | acantilado de 8 px: luz arriba, vetas verticales, estrato y base tramada |
| Fila 40 — decoración sobre paredes | — | 16 piezas por región (corales, anémonas, conchas, cristales, tornillos…) |
| Filas 41-42 — manchas de suelo | — | 16 bordes por mancha (oscura/clara), curvos y tramados a transparente |
| Fila 43 — praderas B y rala | 1 sola pradera | variante B y variante rala de borde, 4 cuadros cada una |
| Fila 44 — decoración animada | — | 4 piezas × 4 cuadros por región (alga, anémona, burbujeo, gusano abanico, planta luminosa) |
| Fila 45 — pradera abierta y colgantes | — | frente de pradera abierta por el jugador; 4 colgantes de acantilado por región |
| Filas 46-51 — praderas desfasadas | — | las 3 praderas con el ciclo corrido 1/2/3 cuadros (ola) |
| Fila 37 — bordes del suelo alterno | esquinas en ángulo recto; casilla suelta = cuadrado | esquinas libres curvas; casilla suelta = mancha redonda |

Motor: `scripts/world/map_builder.gd` (capas nuevas `patch` y `walldeco`; elección de
variante y fase de pradera; manchas por ruido suave propio de cada mapa; animaciones con
inicio aleatorio). Se activa en mapas bajo el agua con atlas de 52 filas; Pelagia y el
refugio (interiores secos) quedan como estaban a propósito.

## 2. Personajes (`assets/sprites/chars/*_swim.png`, 8 hojas)

Generador: `tools/art/characters.py` (`draw_swim`, `make_swim_sheet`).
- Antes: hoja de 48×72 con el personaje de pie y una máscara (parecía caminar).
- Ahora: hoja de **96×72** (4 cuadros de 24×24 × 3 direcciones) para player, tomi, mara,
  sena, elias, iris, nara y orin: buzo horizontal de perfil, brazada/deslizamiento de frente
  y de espaldas, aletas oscuras con punta amarilla en patada alterna.
- Motor (`grid_actor.gd`): cuadros de ancho variable, impulso con frenado por casilla,
  flotación, gesto de alcanzar al interactuar y respiración en seco. `player.gd`: burbujas
  del regulador.

## 3. Criaturas (40 especies)

La hoja `assets/sprites/creatures.png` es la de la pasada gráfica 2 de v1.2 (volumen,
contorno selectivo, escamas, translucidez). En v1.3 las mejoras son de **animación en el
motor** (`scripts/entities/creature.gd`) y valen para las 40: giro animado, reposo,
aparición con fundido, respingo al asustarse y halo de píxeles generado en código para las
bioluminiscentes. **No se redibujaron los 40 sprites uno por uno en esta versión.**

## 4. Efectos (`scripts/fx/`)

| Archivo | Qué es |
|---|---|
| `burst.gd` (nuevo) | estallido de píxeles: hallazgo, objeto raro (dorado), máquina que se enciende, puerta sónica, roca que se rompe |
| `fish_shadows.gd` (nuevo) | sombras de cardúmenes que cruzan el fondo en aguas iluminadas |
| `world.gd` | luces del escenario que se avivan cerca del jugador; fundido de transición al color de la región de destino |
| `prop.gd` | dispara el efecto «máquina» cuando una baliza, terminal, farol o nodo pasa de apagado a encendido |

## 5. Interfaz (`scripts/ui/`)

| Archivo | Cambio |
|---|---|
| `ui_kit.gd` | `habitat_texture()`: fondo marino en pixel art (bandas tramadas, rayos, suelo, burbujas) teñido por región |
| `dex_screen.gd` | ficha y detalle del ABYSSDEX con fondo de hábitat |
| `discovery_popup.gd` | aviso de especie nueva con fondo de hábitat |
| `list_view.gd` | recorte con «…» para que el texto no invada la columna derecha (corrige Misiones) |

Las demás pantallas (mochila, equipo, mapa, opciones, ficha, fabricar) ya seguían el estilo
de la guía; se revisaron en captura y no necesitaron cambios.

## 6. Herramientas de verificación (`tests/`)

- `map_shot` — mapa completo tal como lo dibuja el juego (comparar antes/después).
- `fx_shot` — capturas en vivo con pasos, efectos y estallidos.
- `swim_shot` — ciclo de nado en las 4 direcciones con el compañero.
- `ui_shot` — todas las pantallas de interfaz.
- `perf_shot` — llamadas de dibujo, objetos, nodos y tiempo de armado por mapa.

## 7. Rendimiento medido (v1.3)

Medido con `perf_shot` en esta máquina (dibujo por software, así que los FPS no
representan un teléfono). Lo que sí es comparable son las llamadas de dibujo y los nodos:

| Mapa | armado | llamadas de dibujo | nodos | celdas de tiles |
|---|---|---|---|---|
| Pelagia | 21 ms | 21 | 156 | 907 |
| Luma | 18 ms | 34 | 230 | 2339 |
| Bosque | 37 ms | 35 | 239 | 3111 |
| Cuevas | 32 ms | 35 | 186 | 3631 |
| Ciudad | 34 ms | 40 | 199 | 3911 |
| Olvidada | 35 ms | 31 | 159 | 2194 |
| Volcán | 28 ms | 39 | 176 | 3004 |
| Borde | 36 ms | 27 | 163 | 4006 |
| Fosa | 33 ms | 24 | 188 | 3668 |
| Núcleo | 26 ms | 30 | 111 | 1478 |

Memoria de video usada: ~39 MB. Un atlas por región, capas `TileMapLayer` por lotes,
partículas de ambiente ≤ 30, filtro *nearest* en todo.

Proporciones probadas (capturas reales): 20:9 (vista 355×160), 16:9 (284×160) y 4:3 (240×180).

## 8. Pruebas automáticas (v1.3)

Batería final con el código de esta versión: 62 (normal), 49 (exploración), 30 (finales),
114 (partida completa), 16 + 16 + 16 (los tres finales desde el capítulo 6), 21 (secundarias),
7 (radio) y 32 (centinelas) comprobaciones, todas bien; pantalla de título táctil bien.

- **Corregido al probar:** un golpe recibido en el borde de la arena de un centinela te
  empujaba afuera, y eso reiniciaba la pelea. Ahora el empujón no te saca de la arena.
  Hay una prueba nueva que lo reproduce (fallaba antes del arreglo y pasa después).
- **Ajustado en la prueba de centinelas:** las criaturas salvajes de la Estación Olvidada
  a veces se cruzaban en la línea del arpón. El juego hace lo correcto (las asusta y el
  arpón vuelve), pero la prueba fallaba. Ahora reintenta o aparta esas criaturas, y
  registra cuántas había.
- **Intermitente, sin arreglar:** el modo de criaturas falló una vez de seis (27/27 las
  otras cinco). Las dos comprobaciones que fallaron (el pez rezagado alcanza al cardumen
  en 8 s; el dragón paciente queda a más de 20 px) dependen del deambular al azar. El
  reposo animado de v1.3 solo cambia el dibujo, no el movimiento.

**No probado en un dispositivo Android real** (no hay uno disponible en este entorno): la
APK se compila, se firma y se verifica, pero los FPS en teléfono no están medidos.
