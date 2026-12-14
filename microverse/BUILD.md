# Compilar MICROVERSE

## Instalar el APK ya compilado

`release/microverse-1.0.0.apk` es el APK firmado (v2 + v3), con minSdk 26 (Android 8.0) y targetSdk 35.

```bash
adb install -r release/microverse-1.0.0.apk
```

También podés copiarlo al teléfono y abrirlo. Para eso hay que permitir “instalar apps desconocidas” para el explorador de archivos.

Requisitos del dispositivo:

- **Android System WebView o Chrome 100 o superior** (recomendado: la última). Se actualiza desde Play Store.
- **OpenGL ES 3.**
- **Un servicio de reconocimiento de voz** (Google o el del fabricante) para dictar. Sin él se escribe la pregunta.
- **Un motor de texto a voz con voces en español** para la narración.

## App web

Requiere Node.js 20 o superior (probado con 22).

```bash
cd web
npm ci
npm run dev        # http://localhost:5173 (dictado con Web Speech en Chrome)
npm test           # 93 pruebas: motores, conservación, intérprete, ediciones, biblioteca y contrato Java↔JS
npm run build      # bundle de producción en web/dist
npm run e2e        # prueba de punta a punta del bundle de producción servido como en Android (Playwright)
```

Otros scripts:

- `npm run textures`: regenera las texturas procedurales de `public/textures`.
- `npm run thumbs`: regenera las miniaturas del explorador. Requiere `npm run dev` corriendo.

## APK sin Gradle (`android/tools/build-apk.sh`)

```bash
android/tools/build-apk.sh                 # compila la web, empaqueta y firma → android/build/microverse.apk
android/tools/build-apk.sh --skip-web      # reutiliza web/dist
android/tools/build-apk.sh --out app.apk
```

Pasos: Vite → `aapt` (recursos y R.java) → `javac -source 8 -target 8` → `d8` (o `dx`) → `aapt` (empaquetado) → `zipalign` → `apksigner`.

`applicationId`, versiones y niveles de SDK se leen de `android/app/build.gradle`, que es la única fuente de esos valores.

Herramientas, cualquiera de estas dos opciones:

- **Android SDK** (`ANDROID_HOME`) con `platforms/android-35` y build-tools.
- **Paquetes de Debian/Ubuntu**, sin descargar nada de Google:
  ```bash
  sudo apt-get install -y openjdk-17-jdk-headless aapt dalvik-exchange zipalign apksigner android-sdk-platform-23
  ```
  En este caso el script arma el classpath de API 35 con `android/tools/setup-local-sdk.sh`, a partir de `org.robolectric:android-all` en Maven Central.

**Firma.** Por defecto se usa la clave de desarrollo `android/keystore/microverse-dev.jks` (contraseña `microverse-dev`, alias `microverse`). Viene versionada para que los builds se instalen uno sobre otro. Para publicar en una tienda, usá tu propia clave:

```bash
MV_KEYSTORE=/ruta/release.jks MV_KEYSTORE_PASS=… MV_KEY_ALIAS=… MV_KEY_PASS=… android/tools/build-apk.sh
```

## Android Studio / Gradle

```bash
cd android
./gradlew assembleRelease      # o abrir la carpeta android/ en Android Studio
```

- La tarea `syncWebAssets` ejecuta `npm ci` y `npm run build` en `web/` y copia `web/dist` a `assets/www`.
- Requiere JDK 17, Node 20 o superior y acceso a `maven.google.com` (Android Gradle Plugin 8.7).
- Para firmar con tu clave: `-Pmv.keystore=… -Pmv.storePass=… -Pmv.keyAlias=… -Pmv.keyPass=…`.

> El APK de `release/` se generó con `build-apk.sh`. El proyecto Gradle no se pudo ejecutar en el entorno de desarrollo porque no tenía acceso a `maven.google.com`. Usa los mismos fuentes y el mismo manifiesto.

## Servidor de simulación (opcional)

Corre los mismos motores en una computadora. Se activa en *Ajustes → Cálculo remoto*. Si el servidor no responde, la app calcula en el dispositivo.

```bash
cd web
npm run build:server
npm run server                                     # http://0.0.0.0:8787
TLS_CERT=cert.pem TLS_KEY=key.pem npm run server   # https
```

- La app de Android solo se conecta por **https**: no envía datos sin cifrar y no permite contenido mixto. Usá un certificado válido o un proxy https.
- Desde el navegador sirve `http://localhost:8787`.
- Endpoints: `GET /health` y `POST /run` (un `ScenarioSpec` en JSON).
- Variables de entorno: `PORT`, `HOST`, `MAX_CONCURRENT`, `RUN_TIMEOUT_MS`, `ALLOW_ORIGIN`.

## Claude (opcional)

En *Ajustes* se carga la clave de API de Anthropic (`sk-ant-…`). Se puede elegir modelo (Claude Opus 5.5 por defecto, Sonnet 5.5 o Haiku 5.5) y esfuerzo de razonamiento. El botón *Probar conexión* verifica la clave.

Las solicitudes usan salida estructurada validada con zod y respaldo del lado del servidor: `betas: ["server-side-fallback-2026-07-01"]` con `fallbacks: "default"`. Si el modelo declina, la API reintenta con un modelo alternativo.

Sin clave, o sin conexión, se usa el intérprete local.
