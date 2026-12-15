# Semana Kairo – mod para Friday Night Funkin' (FNF Mobile / V-Slice)

Mod para el FNF oficial (Play Store / App Store / PC), versión **0.8.x**.
Agrega una semana nueva con un rival original: **Kairo**, un luchador que domina el ki.

![Kairo](preview/vista-kairo.png)

![Hoja de diseño](preview/hoja-diseno-kairo.png)

![Diálogo antes de la canción](preview/dialogo-kairo.png)

## Qué trae
- **Semana Kairo** en el Modo Historia + las 3 canciones en Freeplay.
- **Diálogos antes de cada canción** en el Modo Historia (como en la Semana 6): Kairo con retratos
  de 10 expresiones, BF respondiendo con sus "bips", cajas propias, música de fondo para cada charla
  y un sonido de tipeo distinto para cada uno. Tocá la pantalla para avanzar. En Freeplay se juega directo.
- 3 canciones originales en Fácil / Normal / Difícil:
  - **Calentamiento** (118 BPM)
  - **Ki al Maximo** (148 BPM)
  - **Limite Roto** (172 BPM): a mitad de la canción Kairo **se transforma**. Aura roja, la cámara tiembla, flash, cambia de tono la música y el cielo se tiñe de rojo.
- **Limite Roto: versión Gigante**, solo en dificultad **Nightmare** (Freeplay): 186 BPM, mucho más
  rápida y con acordes. Al transformarse Kairo cambia de diseño a su **forma demonio** (piel de ceniza,
  pelo negro con puntas carmesí, cuernos de ki, ojos negros, grietas rojas y aura oscura), crece hasta
  ser gigante, la cámara se aleja, cada paso sacude el piso y cada nota que canta te saca vida.
- Voces cantadas: cada flecha suena como una sílaba afinada a la nota, justo en el tiempo, con ligados,
  vibrato en las notas largas y una voz más grave y áspera cuando Kairo se transforma.
  Muestra: `preview/muestra-voces.ogg`.
- Escenario propio: templo en la cima de la montaña al atardecer, con monjes que alientan y braseros con fuego.
- Ícono de vida, ícono de Freeplay, título y personaje animado en el menú.

![Formas de Kairo: normal, despertado y demonio](preview/formas-kairo.png)

## Instalar en Android
El juego carga el mod **directamente desde el zip**: no hay que descomprimir nada.

**Importante:** en Android 11 o más nuevo el juego **no puede leer** los archivos que pegás
en `Android/data/me.funkin.fnf/files/mods/` con un explorador (ZArchiver, Mis archivos, etc.)
o por USB: el sistema los deja como de otra app, se ven en la carpeta pero el juego no los ve.
Hay que copiarlos **a través del propio juego**:

1. Abrí FNF → **Opciones → OPEN DATA FOLDER**. Se abre la app *Archivos* del sistema
   parada en la carpeta del juego.
2. Desde ahí borrá todo lo que hayas puesto antes en `mods` (archivos sueltos, la carpeta
   `kairo`, zips viejos). **No borres la carpeta `mods`**; si ya la borraste y la creaste
   de nuevo a mano, borrala desde esta pantalla y abrí y cerrá el juego para que la cree él.
3. En esa misma app *Archivos*, abrí el menú (☰) → **Descargas** (o donde esté `kairo.zip`),
   mantené apretado `kairo.zip` → menú ⋮ → **Copiar a…** → en el menú ☰ elegí
   **Friday Night Funkin'** → entrá a `mods` → **Copiar**.
4. Cerrá FNF del todo (forzar cierre) y volvé a abrirlo.
5. La semana aparece en Modo Historia y las canciones en Freeplay.

Tiene que quedar solo `mods/kairo.zip`. No lo renombres (el nombre del zip es el id del mod).
El juego tiene que ser versión **0.8.x** (se ve abajo a la izquierda en el menú principal).

## Instalar en iPhone / PC
- **iPhone:** app Archivos → En mi iPhone → Friday Night Funkin → `mods` → copiá `kairo.zip`.
- **PC:** copiá `kairo.zip` en la carpeta `mods` junto al ejecutable del juego.

## Si no aparece
- Asegurate de haber copiado el zip con **Opciones → OPEN DATA FOLDER** (ver arriba).
  Es la causa más común: lo copiado con otro explorador o por USB el juego no lo puede leer.
- Verificá que el juego esté actualizado (el mod es para la versión 0.8.x).
- Revisá que en `mods` esté solo `kairo.zip`, sin carpetas viejas del mod.
- Forzá el cierre de la app antes de abrirla de nuevo.
- Alternativa: `kairo-carpeta.zip` (se genera junto a `kairo.zip`) trae todo dentro de una
  carpeta `kairo/`, por si preferís el mod descomprimido. También hay que pasarlo por
  OPEN DATA FOLDER, y tiene que quedar `mods/kairo/_polymod_meta.json`. Usá una sola forma.

## Para desarrolladores
Todo se genera con código (`tools/`):
- `songs.py`: composición, charts y metadata (incluye la variación `gigante`). `music.py`: sintetizador.
- `voice.py` + `voice_bank/`: voces cantadas (sílabas reales re-sintetizadas nota por nota con el vocoder WORLD).
  `make_voice_bank.py` regenera el banco de sílabas (Kokoro TTS, solo hace falta una vez).
- `dialogue.py`: textos de las conversaciones, datos de diálogo y su música. `templates/`: scripts HScript.
- `art/kairo.cjs`: el personaje en SVG con esqueleto (IK con dirección de codo) y sus 3 formas.
  `art/dialogue.cjs`: retratos y cajas. `art/stage.cjs`: escenario. `art/render*.cjs`: render con Chromium.
  `art/design_sheet.cjs`: hoja de diseño. `preview.py`: vistas de cámara. `preview_dialogue.py`: diálogos con la misma cuenta de posiciones que el juego (`dialogue_layout.py`), en 16:9 y 20:9.
- `pack_atlas.py`: atlas Sparrow. `build_mod.py`: arma todo + zip. `validate.py`: chequeos de formato.

```
cd tools
python3 -m pytest -q test_songs.py
python3 build_mod.py          # genera kairo/ y dist/kairo.zip
python3 validate.py <assets del juego base>   # valida el mod (el argumento es opcional)
```
Requiere Python 3 (numpy, scipy, Pillow, pyworld, praat-parselmouth, soundfile, pyloudnorm), ffmpeg con libvorbis,
Node + Playwright. Para regenerar el banco de voces: kokoro-onnx con su modelo.
