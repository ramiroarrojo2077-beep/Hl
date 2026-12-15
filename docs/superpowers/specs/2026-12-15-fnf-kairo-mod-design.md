# Mod "Semana Kairo" para Friday Night Funkin' (V-Slice / FNF Mobile)

## Intención
Un mod que se instala directamente en el FNF oficial de Play Store (V-Slice, 0.8.x),
no un juego aparte. Rival original: Kairo, luchador de artes marciales con aura de ki.

## Objetivos
- Semana nueva en Modo Historia + canciones en Freeplay.
- 3 canciones (calentamiento, ki-al-maximo, limite-roto) × easy/normal/hard.
- Música original generada por código: Inst.ogg + Voices-bf.ogg + Voices-kairo.ogg.
  Las voces se generan a partir de la chart, así siguen las notas.
- Personaje Kairo (Sparrow atlas PNG+XML) con idle y 4 direcciones, más set "awakened".
- Ícono de vida (300x150, formato legacy de 2 cuadros).
- Escenario propio (arena en la montaña).
- Transformación en limite-roto: note kind con sufijo `awakened` + script de canción que
  cambia el idle, flash, sacudida de cámara y zoom.

## No-objetivos / anti-objetivos
- Nada de personajes, arte o música con copyright (ni Goku ni assets de terceros copiados).
  BF y GF se referencian desde el juego base, no se copian.
- No compatible con Psych Engine.

## Restricciones
- api_version 0.8.0 (regla del juego: >=0.8.0 <0.9.0). Requiere el juego actualizado.
- Audio .ogg (no web). Instalación Android: /sdcard/Android/obb/me.funkin.fnf/mods/.
- No se puede probar en el juego desde aquí: se valida contra el código fuente oficial.

## Enfoques
- V-Slice (elegido): único formato que carga el FNF Mobile oficial.
- Psych Engine: descartado, no corre en la app de Play Store.
- Juego web aparte: descartado por el usuario.

## Cómo se construye
Generadores en Python (charts, audio, atlas) y arte en SVG renderizado con Chromium.
Código en `fnf-mod/tools/`, salida en `fnf-mod/kairo/` + zip.
