# THE DEEP — Auditoría técnica (F1)

Fecha: 2026-12-13. Base auditada: rama `claude/gracious-hawking-sa1ym1`, commit `ee70a5e`.
Copia de seguridad: etiqueta `v1.0-respaldo` (publicada en el remoto) + APK v1.0 conservada.

Método: lectura del código (autoloads, mundo, director, criaturas, UI), validador automático
nuevo (`tools/validate.py`) sobre todos los JSON, métricas de mapas y los resultados de los
bots de prueba (`tests/playtest.tscn`), que ya recorren prólogo→final A, finales B y C,
las 5 misiones secundarias y el submarino.

---

## 1. Qué funciona (verificado con bots o validador)

| Sistema | Evidencia |
|---|---|
| Historia completa prólogo → cap. 6 → final A/B/C → epílogo | bot `--full`, `--ending=b`, `--ending=c`: PLAYTEST OK |
| 5 misiones secundarias (incluye atajo y foto imposible) | bot `--side`: OK |
| Viaje en submarino + radiobaliza desde el menú | bot `--radio`: OK |
| Guardado/carga manual (3 ranuras) | bot del prólogo: guarda, recarga y compara estado |
| Diálogos: 202 escenas, etiquetas, saltos, llamadas, eventos | validador: 0 errores de estructura |
| Retratos: 15 personajes, filas del PNG = layout | validador: 0 errores |
| Expresiones usadas hoy: todas resuelven a una fila real | validador: 0 caídas a neutral |
| 11 mapas conectados y alcanzables desde Pelagia | validador: grafo de warps completo |
| Warps: todos caen en baldosas caminables, sin bucles | validador |
| 44 objetos, 15 recetas, 16 misiones, tiendas: referencias válidas | validador |
| Materiales renovables (reaparecen o se compran con renovables) | validador: los 11 materiales lo son |
| 40 especies con aparición o registro por evento | validador: 40/40 en cada final (optimista) |
| Compilación de los 40+ scripts | `tests/check_scripts.tscn`: 0 fallos |
| APK firmada v1+v2 | apksig verify = true |

## 2. Qué está incompleto

1. **Presión, oscuridad y temperatura son sólo "puertas"**: se comprueban al cruzar un warp
   (`sys_presion`, `sys_oscuro`, `sys_temperatura`). Dentro del mapa no hay peligro ni
   explicación de por qué baja el O₂ o la salud.
2. **Comportamientos de criaturas**: "event" se comporta como "calm". No existen
   "luminoso" (reacción a la lámpara) ni "paciencia" (quieto + luz apagada + distancia);
   "still_only" sólo mide quietud. Los cardúmenes siguen al líder pero no cambian de
   dirección de forma coordinada.
3. **ABYSSDEX**: no hay entradas especiales para especies raras ni progreso por región.
4. **Finales**: el final elegido cambia NPCs, algunos diálogos, 2–3 spawns y la misión de
   epílogo. No cambia corrientes, aspecto de zonas, rutas ni eventos del mundo.
5. **Exploración**: 1 escondite (`hidden`) por mapa, sin cuevas laterales, sin registros
   antiguos fuera de la historia, sin puzles de sonar más allá de las puertas `=`, sin
   eventos ambientales y sin puntos de descanso fuera de refugios.
6. **Carta regional**: muestra regiones visitadas; no muestra rutas bloqueadas ni zonas
   recién habilitadas.
7. **Guardado**: no hay autoguardado ni copia de respaldo.
8. **Controles táctiles**: posición y tamaño fijos, sin acceso directo al inventario, sin
   opciones de tamaño/opacidad/posición.
9. **Personajes**: diálogos de regreso poco variados; casi no reaccionan a misiones
   secundarias, objetos, registros leídos o al final elegido (salvo epílogo).
10. **Fabricación**: no marca qué falta, no compara equipo nuevo con el actual, no pide
    confirmación.

## 3. Qué está mal implementado (errores reales)

| # | Problema | Dónde | Efecto |
|---|---|---|---|
| B1 | Bandera `c2_completo` se consulta pero nunca se activa | `pel_sonar_simbolo` | El texto del emblema nunca aparece |
| B2 | Bandera `elias_confeso` nunca se activa (la confesión es `c6_confesion`) | `pel_compu_archivo` | Las carpetas de Elías nunca se desbloquean |
| B3 | Bandera `final_visto` nunca se activa | ficha de `marelux`, `save_system.gd` | El nombre de capítulo "Epílogo" nunca aparece en la ranura |
| B4 | `doc_eco` (objeto + documento) no se obtiene en ningún lado | items/lore | Documento inaccesible |
| B5 | `aletas_basicas` no se obtiene en ningún lado | items | Objeto muerto; la ranura de aletas no se usa |
| B6 | Tres decisiones sin efecto: `c1_inicio` (2 preguntas), `c2_mara`, `c4_sena` | diálogos | Elegir no cambia nada |
| B7 | `has_anchor_boots()` consulta una ranura "boots" que no existe | `game.gd` | Código muerto. **Corrección posterior:** las botas son herramienta (categoría «herramienta»), no equipo; mirar el inventario es lo correcto. Se quitó la consulta a la ranura inexistente. |
| B8 | `lamp_radius()` y `thermal_level()` miran el inventario, no el equipo | `game.gd` | **Corrección posterior: no era un error.** Lámpara y módulo térmico son herramientas que se llevan en la mochila, no piezas de equipo. Se añadió apagar/encender la lámpara desde la mochila. |
| B9 | Guardado: borra el archivo viejo antes de renombrar el `.tmp` | `save_system.gd` | Si el juego muere entre ambos pasos, se pierde la partida |
| B10 | Fichas de 5 especies con regiones que no coinciden con donde aparecen | `creatures.json` | La ABYSSDEX muestra un hábitat incorrecto |
| B11 | Alias de expresiones globales: un alias puede apuntar a una fila que un personaje no tiene (ECO sólo tiene 4) → cae a la fila 0 sin aviso | `data.gd` | Riesgo de retrato equivocado al añadir texto |
| B12 | **Regresión introducida en F5 y detectada en F9.** La cápsula de descanso de las cuevas mide 32 px y ocupa dos casillas; el generador sólo comprobaba una, y tapó el único pasillo a la zona sur | `explore.py`, `cuevas` | Concha cantora (misión «La concha que canta»), cámara secreta y respiradero sur inaccesibles. Corregido: el generador y el validador tienen en cuenta el ancho real de cada objeto |
| B13 | **Venía de v1.0; lo encontró el usuario en su teléfono.** Los controles táctiles se creaban recién al entrar al mundo: en el título, el nombre, cargar y opciones no había botones, y en un teléfono sin mando no se podía empezar a jugar. El bot no lo detectaba porque pulsa acciones, no la pantalla | `main.gd`, `touch_controls.gd` | Juego inutilizable en Android sin mando. Corregido; nueva prueba `tests/title_touch.tscn` que empieza una partida sólo con toques |
| B14 | **Venía de v1.0; lo encontró el usuario.** Fotografiar varias veces al mismo ejemplar sumaba «registro 2, 3, 4…» sin fin y desbloqueaba la conducta en la ABYSSDEX sin buscar otros | `world.gd`, `game.gd` | Cada ejemplar cuenta una vez; el contador para en 3 (lo que pide la conducta); las partidas viejas se recortan al cargar |
| B15 | **Venía de v1.0; lo encontró el usuario.** En Luma, la corriente frente a la salida al Bosque (cerrada hasta el cap. 2) empujaba hacia ella: aviso de Nara, paso atrás sobre la misma corriente, la corriente te devolvía… y quedabas atrapado | `world.gd` (`_step_back`) | Al rebotar en una salida cerrada, el jugador sale hasta el agua quieta más cercana (vale para cualquier mapa) |
| B16 | **Venía de v1.0.** El botón o gesto «atrás» de Android cerraba la app al instante (opción por defecto de Godot); en el título no había autoguardado | `project.godot`, `controls.gd` | «Atrás» abre la pausa en el juego y hace de B en menús y escenas. Prueba en `title_touch` |
| B17 | **Venía de v1.0** (ya seguían en línea recta al líder). Cardumen: el seguidor iba en línea recta a su lugar en la formación; si el líder rodeaba una roca, chocaba, rebotaba y quedaba trabado lejos (la prueba del bot falló una vez a 139 px) | `creature.gd` | El líder deja un rastro de posiciones; el rezagado lo sigue un 50 % más rápido hasta volver. Prueba nueva en `--creatures` (3 de 3 corridas) |
| B18 | **Encontrado por la suite en v1.2 (el código venía de la corrección de B15).** Al rebotar en una salida cerrada, el jugador camina hasta el agua quieta; si un paso fallaba a mitad de camino (una criatura en la casilla, o el jugador todavía moviéndose porque la persona pulsó una dirección) el retroceso se cortaba y el jugador podía quedar otra vez sobre la corriente (el aviso salía dos veces). No se aisló cuál de las dos causas fue en esa corrida; la corrección cubre ambas | `world.gd` (`_step_back`) | Si un paso falla se recalcula el camino desde donde quedó (hasta 4 intentos). La prueba espera a que termine el paso en curso antes de medir |

## 4. Qué puede causar errores

- **Expresiones con espacios/acentos** (`"mirando el sonar"`, `"más amable"`): hoy se
  normalizan sólo espacios; acentos dependen de que exista el alias exacto.
- **Escenas que hacen warp dentro de un diálogo**: ya corregido con `pending_enter`, pero
  cualquier escena nueva con warp debe probarse.
- **Controles táctiles visibles sobre menús**: un toque puede llegar al mundo y a la UI.
- **Relaciones de aspecto extremas** (20:9, tablets 4:3): el HUD usa `expand`; no se probó
  en dispositivo real.
- **Cierre del sistema Android durante el guardado** (B9).
- **Misiones que dependen de un spawn aleatorio** (`ballena` 50 %): no bloquea la historia
  pero sí la misión de 30 especies si el jugador no reintenta.
- **Pérdida del 25 % de materiales al desmayarse**: si se pierde material de una misión,
  hay que verificar que siempre se puede reconseguir (el validador confirma que todos son
  renovables).

## 5. Qué conviene mejorar (orden de prioridad)

1. Corregir B1–B11.
2. Validador automático ejecutado antes de exportar (hecho: `tools/validate.py`).
3. Resolución de expresiones por personaje con registro de caídas.
4. Peligros reales en mapa (presión, frío/calor, oscuridad) con avisos que expliquen la causa.
5. Comportamientos de criaturas que faltan (luminoso, paciencia, evento, cardumen coordinado).
6. Consecuencias persistentes de los finales A/B/C en el mundo.
7. Exploración: secretos, registros, atajos, descanso, eventos, puzles de sonar.
8. Fabricación con faltantes, confirmación y comparación.
9. Autoguardado + respaldo + guardado atómico.
10. Controles táctiles configurables y ocultos en menús.

## 6. Qué requiere pruebas reales (no automatizables aquí)

- Ejecución en un **teléfono Android real** (rendimiento, toque, audio, pausa por llamada,
  guardado al cerrar la app). Aquí no hay dispositivo ni emulador.
- **Sensación de control** y legibilidad en pantallas pequeñas.
- **Mezcla de audio** con auriculares y parlante del teléfono.
- **Equilibrio** de consumo de O₂/energía y tiempo de juego total.
- Cualquier "se siente bien" (ritmo, dificultad, claridad de pistas) necesita jugadores.

---

## Métricas de mapas (antes de F5)

| Mapa | Tamaño | Caminable | Marcadores | Baldosas a >8 de cualquier marcador | Escondites |
|---|---|---|---|---|---|
| luma | 44×32 | 990 | 27 | 3 % | 1 |
| bosque | 48×32 | 554 | 38 | 8 % | 1 |
| olvidada | 40×28 | 466 | 27 | 1 % | 1 |
| cuevas | 52×34 | 427 | 21 | 9 % | 1 |
| ciudad | 54×38 | 872 | 29 | 4 % | 0 |
| borde | 54×36 | 393 | 19 | 10 % | 1 |
| volcan | 46×32 | 332 | 17 | 0 % | 1 |
| fosa | 44×40 | 307 | 15 | 5 % | 1 |
| nucleo | 32×26 | 448 | 12 | 5 % | 0 |
| pelagia | 30×19 | 313 | 32 | 0 % | 0 |
| refugio | 22×13 | 184 | 15 | 0 % | 0 |
