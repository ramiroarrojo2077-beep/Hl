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
- Voces cantadas: cada flecha suena como una sílaba afinada a la nota.
- Escenario propio: templo en la cima de la montaña al atardecer, con monjes que alientan y braseros con fuego.
- Ícono de vida, ícono de Freeplay, título y personaje animado en el menú.

![Formas de Kairo: normal, despertado y demonio](preview/formas-kairo.png)

## Instalar en Android
El juego carga el mod **directamente desde el zip**: no hay que descomprimir nada.
Los mods van en **`Android/data/me.funkin.fnf/files/mods/`** (no en `Android/obb`).

1. Abrí FNF una vez y cerralo (así crea la carpeta `mods`).
2. Descargá `dist/kairo.zip`.
3. Copiá **el archivo `kairo.zip` tal cual** (sin descomprimir) adentro de `mods`:
   - Forma fácil: en el juego, **Opciones → OPEN DATA FOLDER** → entrá a `mods` → pegá `kairo.zip`.
   - Si no, con un explorador de archivos o con el teléfono conectado a la PC por USB.
4. Cerrá FNF del todo (forzar cierre) y volvé a abrirlo.
5. La semana aparece en Modo Historia y las canciones en Freeplay.

Tiene que quedar: `mods/kairo.zip`. No lo renombres (el nombre del zip es el id del mod)
y no dejes al lado una carpeta `kairo` o copias viejas del mod descomprimido.
El juego tiene que ser versión **0.8.x** (se ve abajo a la izquierda en el menú principal).

## Instalar en iPhone / PC
- **iPhone:** app Archivos → En mi iPhone → Friday Night Funkin → `mods` → copiá `kairo.zip`.
- **PC:** copiá `kairo.zip` en la carpeta `mods` junto al ejecutable del juego.

## Si no aparece
- Verificá que el juego esté actualizado (el mod es para la versión 0.8.x).
- Revisá que en `mods` esté `kairo.zip` y que no haya carpetas viejas del mod con los archivos sueltos.
- Forzá el cierre de la app antes de abrirla de nuevo.
- Si el zip directo no carga en tu celular, usá **`kairo-carpeta.zip`** (se genera junto a `kairo.zip`):
  descomprimilo **dentro de `mods`** con un explorador que respete carpetas (por ejemplo ZArchiver).
  Tiene que quedar `mods/kairo/_polymod_meta.json`, `mods/kairo/data/...`, `mods/kairo/images/...`.
  Usá una sola de las dos formas: si queda la carpeta `kairo`, sacá `kairo.zip` de `mods`.

## Para desarrolladores
Todo se genera con código (`tools/`):
- `songs.py`: composición, charts y metadata (incluye la variación `gigante`). `music.py`: sintetizador.
- `voice.py` + `voice_bank/`: voces cantadas (sílabas reales afinadas nota por nota con Praat).
  `make_voice_bank.py` regenera el banco de sílabas (Kokoro TTS, solo hace falta una vez).
- `dialogue.py`: textos de las conversaciones, datos de diálogo y su música. `templates/`: scripts HScript.
- `art/kairo.cjs`: el personaje en SVG con esqueleto (IK con dirección de codo) y sus 3 formas.
  `art/dialogue.cjs`: retratos y cajas. `art/stage.cjs`: escenario. `art/render*.cjs`: render con Chromium.
  `art/design_sheet.cjs`: hoja de diseño. `preview.py`: vistas de cámara.
- `pack_atlas.py`: atlas Sparrow. `build_mod.py`: arma todo + zip. `validate.py`: chequeos de formato.

```
cd tools
python3 -m pytest -q test_songs.py
python3 build_mod.py          # genera kairo/ y dist/kairo.zip
python3 validate.py <assets del juego base>   # valida el mod (el argumento es opcional)
```
Requiere Python 3 (numpy, scipy, Pillow, praat-parselmouth, soundfile, pyloudnorm), ffmpeg con libvorbis,
Node + Playwright. Para regenerar el banco de voces: kokoro-onnx con su modelo.
