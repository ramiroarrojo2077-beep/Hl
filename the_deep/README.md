# THE DEEP

Un RPG original de exploración y supervivencia submarina, en pixel art 2D, hecho con Godot 4.4 y pensado para Android.

## Contenido

- **Historia:** prólogo, capítulos 1–6 y un final con tres desenlaces (A/B/C), con epílogo y modo libre.
  - Sigue la biblia narrativa del proyecto.
- **Regiones:** 11 mapas.
  - Estación Pelagia y Arrecife de Luma.
  - Bosque de algas y su refugio.
  - Estación olvidada y las cuevas.
  - Ciudad de las corrientes y el Borde azul.
  - Volcán, Fosa y Núcleo.
- **Criaturas:** 40 especies con comportamiento propio y la enciclopedia ABYSSDEX.
- **Supervivencia:**
  - Oxígeno, energía, temperatura, presión y oscuridad.
  - Equipo, recolección, fabricación y refugios.
- **Diálogos:**
  - Ventana con retrato, expresiones y etiqueta de nombre.
  - Texto que se escribe letra a letra con sonidos configurables.
  - Opciones y ramificaciones definidas en datos.
- **Misiones:** 16 misiones, entre principales, secundarias y de epílogo.
- **Viaje rápido:** el minisubmarino de Pelagia lleva a las regiones ya visitadas, y la radiobaliza te trae de vuelta.
- **Sonido:** música chiptune por región, efectos, guardado en 3 ranuras, opciones y controles táctiles.

## Estructura

```
the_deep/          proyecto Godot (scripts/, data/, assets/, tests/)
tools/art/         generadores de pixel art (tiles, personajes, criaturas, UI, fuente)
tools/audio/       generador de música y efectos
tools/data/        fuente de verdad de mapas, criaturas y guion (→ the_deep/data/*.json)
tools/build_apk.sh exporta y firma el APK
```

Los JSON de `the_deep/data` se generan con estos comandos:

```
python3 tools/data/make_maps.py
python3 tools/data/make_story.py
python3 tools/data/make_creatures.py && python3 tools/art/creatures.py
```

## Pruebas

```
godot --headless res://tests/check_scripts.tscn              # compila todos los scripts
godot --headless res://tests/playtest.tscn                   # bot: prólogo completo + guardado/carga
godot --headless res://tests/playtest.tscn -- --full         # bot: historia completa hasta el final A (+ punto de control)
godot --headless res://tests/playtest.tscn -- --from-c6 --ending=b   # desde el capítulo 6: final B (o c)
godot --headless res://tests/playtest.tscn -- --from-c6 --side       # las cinco misiones secundarias
godot --headless res://tests/playtest.tscn -- --from-c6 --radio      # menú real: radiobaliza y submarino
```

## APK

```
GODOT=/ruta/a/godot KEYSTORE=/ruta/a/clave.keystore KS_PASS=... tools/build_apk.sh
```

Requiere las plantillas de exportación de Godot 4.4.1. El APK firmado queda en `build/THE_DEEP.apk`.
