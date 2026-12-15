# Mod Semana Kairo – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generar un mod V-Slice instalable (carpeta `kairo/` + zip) con 3 canciones, personaje, escenario y transformación.
**Architecture:** Un "song spec" en Python define cada canción (BPM, secciones, patrones). De él salen la chart JSON y el audio (inst + voces sincronizadas a las notas). El arte se dibuja en SVG, se renderiza con Chromium y se empaqueta en atlas Sparrow.
**Tech Stack:** Python 3 (numpy, PIL), ffmpeg/libvorbis, Node + Playwright (Chromium).
**Spec:** docs/superpowers/specs/2026-12-15-fnf-kairo-mod-design.md

## Global Constraints
- `_polymod_meta.json` api_version "0.8.0"; chart version "2.0.0"; metadata version "2.2.4".
- Notas: d 0-3 = jugador, 4-7 = oponente; t y l en ms.
- Audio `.ogg`; archivos `Inst.ogg`, `Voices-bf.ogg`, `Voices-kairo.ogg`.
- IDs: personaje `kairo`, stage `kairoArena`, level `kairo-week`, canciones `calentamiento`, `ki-al-maximo`, `limite-roto`, note kind `kairo-awakened` (sufijo `awakened`).
- Sin assets copiados de terceros; bf/gf se referencian por id.

## Review Focus
- Nota del oponente en el mismo instante que una del jugador: la chart no debe tener dos notas del mismo carril y lado en el mismo t.
- Notas largas que se pisan con la siguiente del mismo carril: l < distancia a la siguiente.
- Duración del audio menor que la última nota: el audio debe durar al menos última nota + 2 compases.
- Frames del atlas fuera de los límites de la PNG: el validador revisa cada SubTexture.
- JSON referencia un asset inexistente (imagen, canción, personaje): el validador resuelve cada referencia.

### Task 1: Generador de canciones (chart + audio)
**Files:** Create `fnf-mod/tools/songs.py`, `fnf-mod/tools/music.py`, `fnf-mod/tools/build_songs.py`
- [ ] Definir las 3 canciones (BPM 120/150/175) con secciones que se alternan entre oponente y jugador, y dificultades derivadas por densidad.
- [ ] Generar `*-chart.json` y `*-metadata.json`, con eventos FocusCamera por sección.
- [ ] Sintetizar inst (batería, bajo, acordes) y voces (melodía por nota) a 44.1k y codificar a ogg.

### Task 2: Arte
**Files:** Create `fnf-mod/tools/art/*.html|js`, `fnf-mod/tools/pack_atlas.py`
- [ ] Kairo en SVG con poses idle (bop de 2+ frames) y LEFT/DOWN/UP/RIGHT, versión normal y despertada.
- [ ] Renderizar frames con Playwright y empaquetar en atlas Sparrow + JSON del personaje con offsets.
- [ ] Ícono 300x150, fondo del escenario, título del Modo Historia, ícono del mod.

### Task 3: Datos del mod y script
**Files:** `kairo/data/{characters,stages,levels}/*.json`, `kairo/scripts/**.hxc`, `_polymod_meta.json`
- [ ] Escribir los JSON, el note kind y el script de transformación.

### Task 4: Validación y empaquetado
**Files:** Create `fnf-mod/tools/validate.py`
- [ ] Validar la estructura contra los formatos del juego y los puntos de Review Focus; hacer previews en PNG y armar el zip.
