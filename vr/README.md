# Mirador VR

App de Android para visores de cartón o plástico tipo VR Box. No necesita servidor ni otro aparato: todo corre en el teléfono.

- **Manos en tiempo real** con la cámara trasera (MediaPipe). Se apunta con la mano y se pellizca para tocar. También anda con la mirada o con un control Bluetooth.
- **Red propia de palma y dorso**, entrenada para esta app, que corrige al detector cuando confunde los lados de la mano. Corre en el teléfono, sin Internet.
- **Calibración guiada** de un minuto: mostrar las manos, pellizcar al ritmo, cerrar el puño, tapar un punto y mover la cabeza. Aprende el tamaño de las manos, cómo pellizca cada persona, y el ángulo, el retraso y la posición de la cámara.
- **Modo sin visor**: todo se puede usar en la pantalla del celular, mirando alrededor con el teléfono y tocando con el dedo.
- **Navegador web real** dentro del visor, con búsqueda de Google, teclado virtual en español y dictado.
- **Juegos**: Sables (ritmo), Drones (disparos), Básquet y Montaña rusa.
- **Cine** para los videos y fotos del teléfono: comunes, 3D, 180° y 360°.
- **Pintar** en el aire, **Afuera** (ver a través de la cámara) y **Ajustes** de lentes, imagen y manos.

Lo que ve la cámara se procesa en el teléfono y no se guarda ni se envía: la página del visor no tiene permiso para conectarse a nada de afuera. El dictado usa el reconocimiento de voz del propio Android, y el navegador se conecta a los sitios que se abran.

Requiere Android 8 o superior, con "Android System WebView" actualizado. Sin giroscopio funciona, pero la vista no sigue a la cabeza.

## Armar la APK

Hace falta Node 22.18 o superior, un JDK 17 o superior y las herramientas de Android de Debian/Ubuntu:

```bash
sudo apt-get install aapt apksigner zipalign
./construir.sh        # deja build/mirador-vr.apk
```

La primera vez baja las clases de Android 13 (180 MB). Con el SDK oficial instalado se puede usar el suyo: `ANDROID_JAR=/ruta/android.jar ./construir.sh`.

La APK se firma con `android/desarrollo.keystore`, una clave de desarrollo que está en el repositorio a propósito, para que cada versión se instale encima de la anterior. **No sirve para publicar en Play Store**: para eso hay que crear una clave propia y guardarla fuera del repositorio.

Para publicar una versión nueva, subir `versionCode` en `android/AndroidManifest.xml`.

## Pruebas

```bash
npm run check    # tipos
npm test         # geometría y calibración de manos, filtros, óptica, direcciones
```

`pruebas/ServidorPrueba.java` corre el servidor interno en una PC con un teléfono simulado, para abrir el visor en Chrome.

## Cómo está hecho

| Carpeta | Qué hay |
| --- | --- |
| `android/` | La cáscara nativa: pantalla completa, permisos, servidor interno, navegador, galería y voz |
| `motor/nucleo/` | Óptica de los lentes, giro de la cabeza, bucle principal, sonido |
| `motor/manos/` | Detección, posición 3D, pellizco y cuentas de la calibración |
| `motor/manos/red/` | La red propia y [cómo se entrenó](motor/manos/red/LEEME.md) |
| `motor/ui/` | Paneles, teclado e íconos |
| `motor/apps/` | Menú, navegador, cine, juegos, pintar, ajustes, calibración |
| `modelos/` | Modelo de manos de Google (MediaPipe, licencia Apache 2.0) |

El navegador es un segundo WebView que se dibuja en una pantalla virtual; sus cuadros se pegan sobre un panel 3D. Si el teléfono no entrega esos cuadros, a los 4 segundos pasa solo a un modo más lento en el que no se ven los videos de las páginas.
