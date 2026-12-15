# Semana Kairo – mod para Friday Night Funkin' (FNF Mobile / V-Slice)

Mod para el FNF oficial (Play Store / App Store / PC), versión **0.8.x**.
Agrega una semana nueva con un rival original: **Kairo**, un luchador que domina el ki.

![Kairo](preview/vista-kairo.png)

![Hoja de diseño](preview/hoja-diseno-kairo.png)

## Qué trae
- **Semana Kairo** en el Modo Historia + las 3 canciones en Freeplay.
- 3 canciones originales en Fácil / Normal / Difícil:
  - **Calentamiento** (118 BPM)
  - **Ki al Maximo** (148 BPM)
  - **Limite Roto** (172 BPM): a mitad de la canción Kairo **se transforma**. Aura roja, la cámara tiembla, flash, cambia de tono la música y el cielo se tiñe de rojo.
- Escenario propio: arena en la cima de la montaña al atardecer.
- Ícono de vida, ícono de Freeplay, título y personaje animado en el menú.

## Instalar en Android
El juego busca los mods en **`Android/data/me.funkin.fnf/files/mods/`** (no en `Android/obb`).

1. Abrí FNF una vez y cerralo (así crea la carpeta `mods`).
2. Descargá `dist/kairo-mod.zip` y descomprimilo. Te queda una carpeta `kairo`.
3. Copiá la carpeta `kairo` adentro de: `/sdcard/Android/data/me.funkin.fnf/files/mods/`
   - Forma fácil: en el juego, **Opciones → OPEN DATA FOLDER**. Se abre la carpeta del juego; entrá a `mods` y pegá `kairo` ahí.
   - Si no, con ZArchiver / MiXplorer / el explorador del sistema, o con el teléfono conectado a la PC por USB.
4. Cerrá FNF del todo (forzar cierre) y volvé a abrirlo.
5. La semana aparece en Modo Historia y las canciones en Freeplay.

Adentro de `mods/kairo/` tiene que haber **4 carpetas** (`data`, `images`, `scripts`, `songs`) y 2 archivos (`_polymod_icon.png`, `_polymod_meta.json`).
Si ves todos los archivos sueltos (pngs, jsons y oggs mezclados), se perdieron las carpetas al descomprimir: borrala y descomprimí de nuevo con ZArchiver.
Tampoco tiene que quedar `mods/kairo/kairo/...`.
El juego tiene que ser versión **0.8.x** (se ve abajo a la izquierda en el menú principal).

## Instalar en iPhone / PC
- **iPhone:** app Archivos → En mi iPhone → Friday Night Funkin → `mods` → copiá la carpeta `kairo`.
- **PC:** carpeta `mods` junto al ejecutable del juego.

## Si no aparece
- Verificá que el juego esté actualizado (el mod es para la versión 0.8.x).
- Revisá que la carpeta no quede duplicada (`mods/kairo/kairo`).
- Forzá el cierre de la app antes de abrirla de nuevo.

## Para desarrolladores
Todo se genera con código (`tools/`):
- `songs.py`: composición, charts y metadata. `music.py`: sintetizador (inst + voces que siguen las notas).
- `art/kairo.cjs`: el personaje en SVG con esqueleto (IK). `art/render*.cjs`: render con Chromium. `art/design_sheet.cjs`: hoja de diseño. `preview.py`: vistas de cámara.
- `pack_atlas.py`: atlas Sparrow. `build_mod.py`: arma todo + zip. `validate.py`: chequeos de formato.

```
cd tools
python3 -m pytest -q test_songs.py
python3 build_mod.py          # genera kairo/ y dist/kairo-mod.zip
python3 validate.py           # valida el mod
```
Requiere Python 3 (numpy, scipy, Pillow), ffmpeg con libvorbis, Node + Playwright.
