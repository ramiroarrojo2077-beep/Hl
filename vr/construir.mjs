// Arma la carpeta web (motor + modelo de manos + fuentes) que va adentro de la APK.
import { build } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";

const salida = process.argv[2] ?? "build/web";
await rm(salida, { recursive: true, force: true });
await mkdir(`${salida}/wasm`, { recursive: true });
await cp("web", salida, { recursive: true });
await build({
  entryPoints: { mirador: "motor/main.ts", trabajador: "motor/manos/trabajador.ts" },
  outdir: salida,
  bundle: true,
  minify: true,
  format: "iife", // el detector carga su wasm con importScripts, que no existe en workers tipo módulo
  target: "chrome90",
  logLevel: "warning",
});
const mp = "node_modules/@mediapipe/tasks-vision/wasm";
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) await cp(`${mp}/${f}`, `${salida}/wasm/${f}`);
await cp("modelos/hand_landmarker.task", `${salida}/hand_landmarker.task`);
for (const r of ["red.wasm", "red.bin"]) await cp(`motor/manos/red/${r}`, `${salida}/${r}`);
await mkdir(`${salida}/fuentes`, { recursive: true });
const f = "node_modules/@fontsource-variable";
await cp(`${f}/atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2`, `${salida}/fuentes/atkinson.woff2`);
await cp(`${f}/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2`, `${salida}/fuentes/bricolage.woff2`);
