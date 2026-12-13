# THE DEEP — Changelog

## v1.1 — Auditoría profunda y reconstrucción de sistemas

Partida de v1.0 compatible: las partidas guardadas se migran solas (v1 → v3). El APK se
firma con la misma clave, así que se instala encima de v1.0 sin perder los guardados.

### Pantalla y controles
- **Corregido (grave, venía de v1.0):** en el teléfono no había controles táctiles en la
  pantalla de título, el nombre, cargar ni opciones, así que no se podía empezar a jugar
  sin mando. Ahora la cruceta, A, B y MENÚ están desde el título.
- **Pantallas alargadas (20:9, p. ej. 6,9"):** el título ocupa todo el ancho, con fondo, peces,
  burbujas y arrecife hasta los bordes, sin estirar los píxeles. En el juego ya se veía más
  mundo a los lados (355×160 en lugar de 240×160).
- **Controles táctiles configurables** (Opciones): tamaño (pequeño/normal/grande), opacidad,
  lado de la cruceta (izquierda/derecha), altura (abajo/media/alta).
- Botón **BOLSA** para abrir la mochila directamente (también tecla I y botón Back del mando).
- En los menús, los controles quedan más tenues y se ocultan SONAR, BOLSA y MENÚ.
- La profundidad del HUD se corre para no quedar debajo del botón de menú.

### Gráficos (mismo estilo pixel art)
- Las zonas de suelo alternativo (ondas de arena, guijarros, grietas, losas) se funden con el
  suelo base con un tramado, en vez de formar cuadrados con borde duro.
- Los muros proyectan sombra también hacia los costados, no sólo hacia abajo.
- Las criaturas tienen sombra en el fondo: separada del cuerpo en las que nadan (y se achica
  cuando suben), pegada en las que reptan.
- La penumbra de cada zona ya no lleva una trama de puntos sobre toda la pantalla: la trama
  queda sólo en los degradados alrededor de las luces.
- Cuevas y Fosa un poco menos negras (siguen pidiendo lámpara): se adivinan los contornos de
  las paredes, con una oscuridad azul violácea en lugar de negra.
- **Detalles sueltos en el suelo**, ocho tipos por región en dos variantes cada uno, más
  abundantes al pie de los muros: conchas, estrellas, corales chicos, anémonas y huesos en
  Luma; brotes, hojas y hongos en el Bosque; cristales y puntos luminosos en las Cuevas;
  chatarra, tornillos y cables en las ruinas; brasas y azufre en el Volcán. Son sólo decorado:
  no bloquean el paso ni se pueden recoger.
- Las **cáusticas** de las zonas poco profundas ahora son una red de líneas de luz que ondula,
  en lugar de manchas redondas difusas.
- **Rayos de luz** inclinados que bajan desde la superficie en Luma y el Bosque, en franjas de
  píxeles que se mecen despacio.

### Guardado
- Escritura segura: archivo temporal, verificación y copia `.bak`. Si el archivo principal
  queda dañado (cierre a mitad de guardado), se carga la copia.
- **Autoguardado** en momentos seguros: al cambiar de zona, al descansar, al completar
  misiones y al salir de la app. Nunca con poca salud, poco O₂ o en una escena. Se puede apagar.
- Ranura «Auto» en la pantalla de carga; las ranuras dañadas se marcan.
- Cargar no duplica objetos ni misiones.

### Supervivencia y equipo
- Los avisos explican **por qué** bajan el O₂ o la salud: falta de aire, carrera, energía,
  criaturas territoriales, corrientes.
- Con O₂ bajo, una **flecha junto a la barra apunta al respiradero más cercano**, y el aviso
  dice a cuántas casillas está o sugiere usar una cápsula.
- Latido con salud baja, alarma de peligro y la música se oye ahogada mientras dura el peligro.
- Al chocar con una zona bloqueada, el aviso nombra la pieza que falta (p. ej. «Traje
  reforzado, presión 1; el tuyo aguanta 0») y cómo conseguirla.
- Aviso cuando el equipo nuevo abre una zona en la que ya habías chocado.
- La lámpara se puede apagar y encender desde la mochila (hace falta para una especie).
- La carta regional muestra los requisitos de cada región (✓/✗), las rutas bloqueadas y las
  zonas nuevas, y cuántos cofres y escondites encontraste.

### Banco de trabajo
- Pestañas: Todo / Consumibles / Equipo / Herramientas.
- Íconos y marcas ✓ (se puede), ✗ (faltan materiales) y ★ (ya lo tienes).
- Materiales faltantes en rojo, con dónde conseguirlos (región o tienda).
- Comparación con el equipo puesto (▲/▼ por estadística).
- Confirmación antes de fabricar y «¿Equipar ahora?» después.

### Criaturas y ABYSSDEX
- Comportamientos reales: curiosas, tímidas, cardúmenes con líder, luminosas que siguen la
  lámpara, territoriales (aviso antes de embestir), de evento y pacientes (sólo con la
  lámpara apagada y quieto). Reaccionan a la foto (tinta, inflarse, huir, brillar…).
- Especies raras con entrada especial, recompensa única y nota de campo.
- Pistas en la ABYSSDEX: «vive en <región>» para especies aún sin ver.

### Exploración
- 8 **bitácoras antiguas** (una por región) que adelantan las revelaciones, con su misión.
- **Cámaras secretas** con cofre en 8 mapas, abiertas por tres piedras resonantes (sonar),
  por una puerta sónica o contra una corriente (botas de anclaje).
- Cápsulas de descanso en zonas profundas, escondites que revela el sonar.
- Eventos ambientales: cardúmenes de paso, columnas de burbujas (+O₂), destellos, temblores
  que desprenden material, cantos lejanos.
- Partículas de ambiente por zona: esporas, destellos de cristal, sedimento, brasas,
  bioluminiscencia.

### Historia, decisiones y finales
- **Los finales cambian el mundo** al volver a cada región:
  - **A (restaurar la red):** rutas de corriente que llevan hacia las salidas, especies viajeras
    fuera de su región, llegadas por las rutas restauradas, agua más clara.
  - **B (red pequeña):** cuatro balizas de supervisión y Ruy coordinando desde el Borde azul;
    recuperación parcial cerca de Pelagia.
  - **C (apagar el sistema):** se apagan las corrientes artificiales, algunas rutas empujan
    al revés, aparecen especies en lugares inesperados y hay fenómenos naturales imprevisibles.
- Misión de posfinal propia de cada final (Especies viajeras / Balizas de supervisión /
  Corrientes naturales), además de la de 30 especies, que se puede completar en los tres finales.
- Las elecciones de los capítulos 1, 2 y 4 tienen consecuencias: recompensas distintas y
  diálogos que las recuerdan.
- Conversaciones que vuelven para Nara, Tomi, Iris, Elías, Mara, Orin, Sena y ECO: pistas
  antes de las grandes revelaciones, momentos personales y reacciones al final elegido.
- ECO pregunta por las órdenes sin revisión; su respuesta final depende de lo que contestaste.

### Diálogos y retratos
- Expresiones resueltas por personaje con equivalencias (ECO sólo tiene neutro, alerta,
  interferencia y cálido). Nunca queda un retrato vacío; las caídas se registran.
- Variables en los textos (`{bitacoras}/8`, etc.).
- Glifos nuevos en la fuente (✗ ▲ ✦).

### Herramientas
- `tools/validate.py`: validador de datos que corre antes de cada exportación (diálogos,
  condiciones, mapas, warps, objetos, recetas, misiones, especies por final, banderas,
  expresiones, caracteres sin glifo, objetos anchos que tapan pasos). Resultado actual: 0 errores, 0 advertencias.
- Bot de pruebas con modos `--creatures`, `--explore`, `--endings` además de los anteriores.

### Corregido (ver `docs/AUDITORIA.md`)
- B1–B3: banderas que se consultaban y nunca se activaban (emblema, carpetas de Elías,
  capítulo «Epílogo» en la ranura).
- B4–B5: `doc_eco` y las aletas básicas no se podían conseguir.
- B6: las tres decisiones de la historia no tenían efecto.
- B7: consulta a una ranura de equipo inexistente (B8 resultó no ser un error).
- B9: el guardado podía perder la partida si el juego se cerraba a mitad de escritura.
- B10: fichas de 5 especies con regiones equivocadas.
- B14: fotografiar varias veces al mismo pez contaba como registros nuevos sin fin. Ahora
  cuenta cada ejemplar una vez, hasta 3 (los que desbloquean la conducta).
- B15: en Luma, la corriente frente a la salida cerrada al Bosque te dejaba atrapado
  (aviso, retroceso, la corriente te devolvía). Ahora te deja en agua quieta.
- B16: el gesto o botón «atrás» de Android cerraba el juego de golpe. Ahora abre la pausa
  (o hace de B en menús).
- B17: en los cardúmenes, si el líder rodeaba una roca, el pez de atrás chocaba con ella y
  quedaba trabado lejos del grupo. Ahora sigue el rastro del líder hasta reincorporarse.
- B11: alias de expresiones que podían mostrar un retrato equivocado.
- B12: durante esta misma versión, la cápsula de descanso nueva de las Cuevas tapaba el pasillo
  a la zona sur (concha cantora, cámara secreta). Lo detectó el bot de misiones secundarias;
  el validador ahora revisa que ningún objeto ancho corte un paso.
- Las especies que sólo aparecen con paciencia (dragoncillo) acuden a quien espera quieto en
  su zona; antes había que estar, sin saberlo, a pocas casillas de ellas.
