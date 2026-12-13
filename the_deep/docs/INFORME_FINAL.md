# THE DEEP v1.1: informe final de la auditoría y la reconstrucción

Este informe parte de la v1.0 (etiqueta `v1.0-respaldo`) y llega a la v1.1. No se quitó contenido:
11 mapas, 40 especies, 15 personajes, 45 objetos, 15 recetas, 20 misiones (antes 16),
252 escenas de diálogo (antes 202) y 3 finales.

v1.2 suma 3 centinelas, el arpón (47 objetos, 16 recetas, 262 escenas de diálogo) y una
segunda pasada gráfica sobre criaturas, personajes y objetos.

Documentos relacionados:
- `docs/AUDITORIA.md`: la auditoría técnica completa.
- `docs/CHANGELOG.md`: los cambios pensados para el jugador.
- `build/validation_report.txt`: el resultado del validador.

---

## 1. Auditoría (resumen)

La auditoría (F1) separó tres cosas: lo que se puede comprobar que funciona, lo que estaba
incompleto y lo que estaba mal. Los puntos incompletos más importantes eran estos:

- La presión, la oscuridad y la temperatura sólo funcionaban como puertas, sin explicar nada.
- Algunos comportamientos de criaturas estaban declarados pero no implementados.
- Los finales casi no cambiaban el mundo.
- Había poca exploración fuera de la historia.
- No había autoguardado.
- Los controles táctiles eran fijos.
- El banco de trabajo no indicaba qué faltaba.
- Las decisiones de la historia no tenían efecto.

Todos estos puntos se trabajaron (secciones 3 y 4).

## 2. Lista de errores

| # | Error | Estado |
|---|---|---|
| B1 | Bandera `c2_completo` consultada, nunca activada (texto del emblema) | Corregido |
| B2 | `elias_confeso` nunca activada (carpetas de Elías) | Corregido |
| B3 | `final_visto` nunca activada (capítulo «Epílogo» en la ranura) | Corregido |
| B4 | `doc_eco` imposible de conseguir | Corregido |
| B5 | `aletas_basicas` imposibles de conseguir | Corregido |
| B6 | Tres decisiones (cap. 1, 2 y 4) sin efecto | Corregido: recompensas y diálogos distintos |
| B7 | Consulta a una ranura de equipo «boots» inexistente | Corregido |
| B8 | Lámpara y módulo térmico leídos del inventario | No era un error (son herramientas) |
| B9 | El guardado podía perder la partida si la app se cerraba mientras guardaba | Corregido: archivo temporal, verificación, `.bak` |
| B10 | 5 fichas de especies con la región equivocada | Corregido |
| B11 | Alias de expresiones que podían mostrar el retrato equivocado | Corregido: resolución por personaje |
| B13 | Venía de v1.0: sin controles táctiles en el título, el nombre, cargar y opciones; en el teléfono no se podía empezar | Corregido. Lo encontró el usuario; nueva prueba que empieza una partida sólo con toques |
| B14 | Venía de v1.0: el mismo pez fotografiado varias veces sumaba registros sin fin | Corregido; lo encontró el usuario; prueba en `--creatures` |
| B15 | Venía de v1.0: atrapado entre la corriente y la salida cerrada al Bosque en Luma | Corregido; lo encontró el usuario; prueba en `--explore` que reproduce el bucle |
| B16 | Venía de v1.0: «atrás» de Android cerraba la app | Corregido: abre la pausa o hace de B |
| B17 | Venía de v1.0: en un cardumen, el pez de atrás quedaba trabado contra una roca lejos del grupo | Corregido: sigue el rastro del líder; lo detectó el bot (falló una vez a 139 px) |
| B12 | Regresión de esta versión: la cápsula de descanso nueva de las Cuevas tapaba el pasillo sur | Corregido; la detectó el bot. El validador ya revisa estos casos |

También se corrigieron fallos encontrados durante el trabajo:

- Caracteres sin glifo en la fuente (✗ ▲ ✦), que se veían como cuadros.
- Superposición de los botones A y B al agrandar los controles táctiles.
- El botón BOLSA tapaba el HUD.

## 3. Sistemas mejorados

- **Guardado:** escritura atómica con copia de respaldo, autoguardado en momentos seguros y
  ranura «Auto». Las partidas v1.0 se migran solas a v3.
- **Diálogos y retratos:** expresiones resueltas por personaje (ECO tiene sus 4 propias),
  caídas registradas y variables dentro del texto.
- **Criaturas:** comportamientos curioso, tímido, cardumen con líder, luminoso (sigue la
  lámpara), territorial (avisa antes de embestir), de evento y paciente (sólo aparece con la
  lámpara apagada y el jugador quieto). Reacciones a la foto.
- **ABYSSDEX:** especies raras con entrada especial, pistas de hábitat y progreso.
- **Supervivencia:** los avisos dicen la causa. Con O₂ bajo, una flecha señala el respiradero
  más cercano. Hay un latido con salud baja y la música se ahoga mientras dura el peligro.
- **Zonas bloqueadas:** el aviso nombra la pieza que falta, tu nivel actual y cómo conseguirla.
  Cuando el equipo nuevo abre una zona, aparece un aviso.
- **Banco de trabajo:**
  - Pestañas por categoría y marcas ✓, ✗ y ★.
  - Materiales faltantes con el lugar donde conseguirlos.
  - Comparación con el equipo puesto (▲▼).
  - Confirmación antes de fabricar y opción de equipar después.
- **Carta regional:** requisitos por región, rutas bloqueadas, zonas nuevas y cofres
  encontrados.
- **Pantallas alargadas (20:9, 6,9"):** se ve más mundo (355×160) sin estirar los píxeles, y
  el título ocupa todo el ancho.
- **Audio:** transiciones con fundido (un cambio nuevo cancela el anterior), la música baja
  durante los diálogos y un filtro de peligro.

- **Gráficos (mismo estilo):** fundido entre tipos de suelo, sombras laterales de los muros,
  sombras de criaturas, penumbra sin trama en toda la pantalla y cuevas algo más legibles.
  Detalles sueltos por región (conchas, brotes, cristales, chatarra, brasas…) al pie de los
  muros y en el suelo abierto, cáusticas como red de líneas de luz y rayos de luz desde la
  superficie en Luma y el Bosque. Revisado con capturas a 20:9 en Luma, Bosque, Cuevas,
  Ciudad y Volcán; no se probó en un teléfono real.

## 4. Funciones nuevas

- **Finales que cambian el mundo** de forma persistente al volver a cada región:
  - **A:** rutas de corriente hacia las salidas, especies viajeras fuera de su región, agua
    más clara y misión «Especies viajeras».
  - **B:** cuatro balizas de supervisión, Ruy en el Borde azul y misión «Balizas de
    supervisión».
  - **C:** se apagan las corrientes artificiales, algunas rutas empujan al revés, hay
    fenómenos imprevisibles y misión «Corrientes naturales».
- **Conversaciones que vuelven** para 8 personajes. Dan pistas antes de las revelaciones,
  recuerdan tus decisiones y reaccionan al final. ECO responde según lo que le contestaste.
- **Exploración:**
  - 8 bitácoras antiguas, con su misión.
  - 8 cámaras secretas, con tres tipos de llave: piedras resonantes, puerta sónica y corriente.
  - Cápsulas de descanso, escondites para el sonar y eventos ambientales.
- **Partículas de ambiente** por zona.
- **Controles táctiles configurables:** tamaño, opacidad, lado de la cruceta y altura, además
  del botón BOLSA.
- **Validador de datos** (`tools/validate.py`), que corre antes de cada exportación.

### v1.2: Centinelas y arpón

El usuario pidió jefes que se pudieran pelear y armas (arpones). La biblia dice que las
criaturas no son enemigos y pide evitar la violencia explícita, así que se eligió (con el
usuario) que los jefes sean **máquinas**: unidades de contención del sistema de aislamiento,
sin nadie adentro. El arpón espanta a los animales sin dañarlos.

- `scripts/entities/sentinel.gd`: 3 tipos (mantenimiento, abisal con escudo, núcleo con
  escudo y segunda fase), aviso antes de cada ataque, patrones de descargas, arena con salida
  que reinicia el combate.
- `scripts/fx/harpoon_bolt.gd`: arpón con cable que vuelve; daña centinelas, espanta criaturas,
  engancha recursos.
- Tres combates en la historia (cap. 3, cap. 6 y antes del núcleo), cada uno con diálogos de
  entrada, de reintento y de cierre, y con recompensas.
- Arte, efectos, 8 sonidos y una pista nueva («centinela»), generados con las mismas
  herramientas (`tools/art/combat.py`, `sfx.py`, `music.py`).
- Migración de partidas v4 → v5 para que nadie quede trabado.
- El validador revisa las arenas: tipo, condición, tamaño, casillas libres y recompensas.
- Pasada gráfica 2 (mismo estilo): volumen con luz desde arriba en todas las criaturas,
  escamas en peces grandes, medusas translúcidas, luz suave en personajes y contorno
  selectivo en criaturas, personajes, objetos y centinelas. Revisado en capturas.

## 5. Pruebas y resultados

Todas las pruebas se corrieron en este entorno, con Godot 4.4.1 en modo headless o con una
pantalla virtual (Xvfb).

| Prueba | Qué recorre | Resultado |
|---|---|---|
| Validador | Datos completos (diálogos, condiciones, mapas, warps, objetos, misiones, fuente, pasos) | 0 errores, 0 advertencias |
| `check_scripts` | Compilación de todos los scripts | 0 fallos |
| Bot por defecto | Prólogo, guardar/cargar, menús | OK (57 comprobaciones) |
| `--creatures` | Comportamientos y reacciones, cardumen con rezagado | OK (27), en 3 corridas seguidas |
| `--explore` | Bitácoras, cámaras secretas, escondites, banco de trabajo, avisos de supervivencia | OK (49), 3 corridas seguidas tras corregir B18 |
| `--endings` | Cambios del mundo en A/B/C, misiones de posfinal, charlas | OK (30) |
| `--full` | Historia completa del prólogo al final, jugada por el bot, con los 3 centinelas | OK (109) |
| `--from-c6` A / B / C | Capítulo 6 (con 2 centinelas), final y epílogo de cada final | OK (16 cada uno) |
| `--side` | Las 5 misiones secundarias | OK (21) |
| `--radio` | Submarino y radiobaliza | OK (7) |
| `--boss` | Arpón (sale, vuelve, no daña criaturas, engancha recursos), los 3 centinelas jugados por el bot **sin trampa de salud**, escudo y sonar, segunda fase, salir de la arena, compuertas, migración v4 | OK (31). Golpes recibidos por el bot: 5, 1-3 y 2 |
| Capturas 20:9 y 3:2 | Título, juego, controles táctiles (zurdo/grande, pequeño/tenue), las 9 zonas con detalles, cáusticas y rayos | Revisadas a ojo |
| Toque real simulado | `InputEventScreenTouch` sobre BOLSA | Abre la mochila |
| `title_touch` | Partida nueva sólo con toques enviados como los de Android: título, menú, nombre, escenas del prólogo, cruceta, botón «atrás» | OK (15) |

Sobre la estabilidad del bot:

- La primera corrida de `--full` falló a mitad de camino. La causa era que el bot comprobaba
  demasiado pronto si el juego había respondido a la pulsación, o que un empujón de una
  criatura lo movía justo antes de pulsar.
- Ahora el bot reintenta como lo haría una persona y deja el motivo anotado en el registro.
  Con ese cambio, `--full` pasa completo.
- No se encontró ningún error del juego detrás de esos fallos.

Las pruebas sí encontraron dos problemas reales del juego, y los dos están corregidos:

- **B12:** la cápsula de las Cuevas tapaba un pasillo.
- **El dragoncillo** (especie que sólo aparece si te quedas quieto) únicamente acudía si el
  jugador estaba a menos de ~6 casillas de donde estaba él, invisible. Si esperabas en su
  pradera pero un poco más lejos, nunca aparecía. Ahora acude a quien espera quieto en su zona.

También se corrigió una prueba de criaturas que fallaba al azar porque contaba todos los
efectos de la pantalla. Ahora busca la mancha de tinta concreta.

## 6. Limitaciones conocidas (lo que no se pudo probar o no está hecho)

- **Centinelas:** la dificultad sólo la midió el bot, que esquiva leyendo la posición exacta de
  cada descarga. Una persona con el dedo en una pantalla táctil puede encontrarlos más difíciles
  o más fáciles; hace falta jugarlos de verdad para ajustar daño, velocidad y recarga.
- **Arpón en táctil:** el botón ARPÓN se revisó en capturas (diestro y zurdo), no con un dedo.

- **No se probó en un teléfono real.**
  - El APK se generó, se firmó y se verificó con apksig, pero no se instaló en ningún
    dispositivo.
  - El rendimiento, el tamaño real de los botones con el dedo, la vibración y los cortes de
    audio en Android están sin comprobar.
- **Táctil:** sólo se probó con toques simulados (`InputEventScreenTouch`) y con capturas, no
  con un dedo. Ese hueco dejó pasar B13 (no se podía empezar a jugar en el teléfono) desde
  v1.0 hasta que lo encontró el usuario. Ahora hay una prueba que juega el arranque sólo con
  toques, pero sigue sin ser un dedo en un teléfono.
- **Audio:** se comprobó que los efectos existen, se cargan y se disparan en el momento
  correcto. La mezcla (volúmenes, el filtro de peligro, la música baja en los diálogos) no se
  escuchó.
- **Partículas:** en mapas oscuros (Cuevas, Fosa) la oscuridad tapa buena parte de las
  partículas. Es coherente con la zona, pero se notan poco.
- **Finales:** Volcán y Fosa no tienen rutas de corriente nuevas, porque el trazado no deja
  lugar sin cortar pasos. Allí el final se nota en las especies, el tono del agua y los eventos.
- **Ballena:** aparece en la Fosa con un 50 % de probabilidad cada vez que entras. No bloquea
  la historia; para registrarla puede hacer falta volver a entrar.
- **Equilibrio y sensaciones:** el ritmo, la dificultad, el consumo de O₂ y la claridad de las
  pistas necesitan personas que jueguen. El bot sólo comprueba que todo se puede completar.
- **Firma:** la clave es propia, la misma de v1.0, así que el APK se instala encima sin perder
  la partida. No sirve para publicar en Google Play.

## 7. APK

- Archivo: `THE_DEEP_v1.1.apk`, versión 1.1 (código 2), firmado con v1 y v2 y verificado con
  apksig.
- Se instala encima de la v1.0 y conserva las partidas (se migran solas).

## 8. Changelog

Ver `docs/CHANGELOG.md`.
