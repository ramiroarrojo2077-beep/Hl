# Arquitectura de MICROVERSE

## Vista general

```
 voz / texto ──► Intérprete ──► ScenarioSpec (JSON) ──► Validación ──► Motor físico ──► SimOutput ──► Laboratorio 3D
                 local o Claude    esquema versionado     zod + rangos    (Web Worker)     series,        Resultados
                 (solo traduce)                           + costo                          eventos,       Explicación
                                                                                           trayectorias   Comparación
```

| Capa | Ubicación | Responsabilidad |
|---|---|---|
| Protocolo | `web/src/protocol` | `ScenarioSpec` versionado (zod). Es la única forma en que la IA o el usuario describen un experimento. Incluye los patches de edición (operaciones tipadas, no texto libre). |
| Intérprete | `web/src/interpreter` | **Local**: analizador en español de cantidades, cuerpos y verbos, con catálogo de cuerpos reales. **Claude** (opcional): `beta.messages.parse` con salida estructurada → el mismo `Request` tipado. Ambos generan un pedido; `scenario/templates.ts` lo convierte en un spec con supuestos explícitos. |
| Motores | `web/src/engines` | Cinco motores deterministas en SI. Cada uno declara qué calcula, qué aproxima y qué no modela. Ninguno recibe ni ejecuta código. |
| Ejecución | `web/src/sim` | `SimRunner`: Web Worker con progreso y cancelación. Si el worker no arranca, calcula en el hilo principal. Si hay servidor remoto lo usa, y si falla calcula en el dispositivo. La serialización transporta los typed arrays sin copias. |
| Resultados | `web/src/results`, `web/src/interpreter/claude.ts` | Explicación generada solo desde valores calculados, más la verificación de trazabilidad de números (`untraceableNumbers`) para el texto redactado por la IA. |
| Render | `web/src/render` | three.js con origen flotante, depth buffer logarítmico y bloom según calidad. Hay una escena por motor (orbital, globo, relatividad, colonia), y en ellas la escala visual va aparte de la física. Línea de tiempo con mapeo adaptativo e interpolación de Hermite. |
| UI | `web/src/ui` | Preact con un store observable mínimo. Pantallas: inicio, revisión, laboratorio, comparación, explorador, guardados y ajustes. |
| Plataforma | `web/src/platform` | Puente nativo (`window.MicroverseNative`), almacenamiento y secretos. En el navegador usa Web Speech, speechSynthesis y localStorage. |
| Shell Android | `android/app/src/main/java` | `MainActivity` (WebView), `AssetServer`, `NativeBridge`, `SpeechController`, `TtsController`, `SecretStore` (Keystore) y `ShareProvider`. |

## Seguridad: la IA nunca ejecuta código

1. **Solo datos.** Claude devuelve un objeto que se valida contra un esquema zod cerrado, sin campos libres que se interpreten. Los textos que devuelve se muestran como texto.
2. **Validación antes de calcular.** Esquema, rangos físicos, coherencia entre cuerpos y presupuesto de costo (`estimateCost`). Si algo falla, no se ejecuta nada y se informa el motivo. El servidor remoto valida igual antes de correr.
3. **Física independiente de la IA.** Los resultados salen de los motores; la IA no aporta números. Si la explicación se redacta con IA y contiene un número que no está en los resultados, se descarta y se usa la explicación local.
4. **Sin `eval`, sin `Function`, sin HTML del modelo.** No hay plugins ni scripts de escenario.
5. **Android.**
   - La página se sirve desde un origen https virtual (`appassets.androidplatform.net`), sin `file://` ni acceso a contenido.
   - Cualquier navegación fuera del origen se abre afuera, y solo con https o mailto.
   - No se permite contenido mixto ni tráfico sin cifrar.
   - La clave de API se guarda con AES-256-GCM bajo una clave no exportable del Keystore.

## Decisiones

### Por qué no Unity

El pedido mencionaba Unity como opción para el 3D. Se descartó por tres razones:

- **No era verificable en este entorno.** Unity necesita el Editor con licencia y un servidor de licencias para compilar. No hay forma de producir ni probar un APK de Unity sin ellos, y el pedido exige “probar las funciones reales” y no dejar placeholders.
- **Peso y arranque.** Un APK de Unity con IL2CPP pesa 40–80 MB antes de agregar contenido. El de MICROVERSE pesa 5 MB, texturas incluidas.
- **Un solo código para todo.** Los mismos motores en TypeScript corren en el teléfono, en el navegador, en las pruebas (vitest, sin GPU) y en el servidor de simulación. Con Unity, la física en C# quedaría separada de las pruebas automatizadas y del servidor.

El costo de esta elección: el render es WebGL2 (three.js) dentro de WebView, en lugar de un motor nativo. Para compensarlo hay tres niveles de calidad, partículas instanciadas, origen flotante para las escalas astronómicas y se reconstruye el renderer si el sistema lo mata por memoria.

### Por qué Java y no Kotlin en el shell

El shell nativo es chico: unas 1000 líneas que solo hacen de puente con servicios del sistema. Se escribió en Java 8 por la cadena de compilación:

- El entorno de desarrollo no tenía acceso a `dl.google.com` ni a `maven.google.com`, así que no podía correr el Android Gradle Plugin, ni `d8`, ni el compilador de Kotlin para Android.
- El APK se compila con las herramientas empaquetadas en Debian (`aapt`, `dx`, `zipalign`, `apksigner`). `dx` solo acepta bytecode Java 8.
- Kotlin agrega además su biblioteca estándar al DEX.

Java 8 compila igual con Gradle/Android Studio (`android/app/build.gradle`) y con `tools/build-apk.sh`. Migrar el shell a Kotlin más adelante no cambia nada del lado web.

### Por qué un WebView y no solo una PWA

La app necesita cuatro cosas que el navegador del teléfono no garantiza:

- **Reconocimiento de voz del sistema** con resultados parciales y sesiones largas.
- **TTS con voces locales.**
- **Keystore** para la clave.
- **Integración con compartir y el botón atrás.**

La UI es la misma en ambos casos: en el navegador, el puente cae a las APIs web.

### Escalas y tiempo

- **Escala física y visual separadas.** La física usa unidades SI en coordenadas del motor. El render convierte a coordenadas visuales con escala y origen propios, y el radio visual se puede ampliar ×10, ×100 o ×1000 sin tocar la física. La leyenda indica cuándo una escala no es real.
- **Tiempo simulado y tiempo real separados.** La reproducción recorre frames guardados con tiempo simulado, según velocidad y mapeo (lineal o adaptativo, que dedica más tiempo real a los eventos rápidos). La velocidad nunca cambia el resultado del cálculo.

## Calidad y pruebas

| Prueba | Qué verifica |
|---|---|
| `npm test` (vitest, 93 pruebas) | Conservación de energía y momento, órbitas contra soluciones analíticas, colisiones y Roche, relatividad, rotación, clima, colonias, intérprete (preguntas reales, ambiguas y no calculables), ediciones en lenguaje natural, los 22 experimentos de la biblioteca de punta a punta con números trazables, y el contrato entre el puente Java y `bridge.ts`. |
| `npm run e2e` (Playwright) | Bundle de producción servido bajo `/www/` como en Android, con un puente nativo simulado: dictado, revisión, simulación, render, resultados, TTS, compartir, edición en lenguaje natural, variante, comparación, botón atrás, Keystore, explorador y funcionamiento sin worker. |
| `build-apk.sh` | Compila, empaqueta, alinea, firma y verifica la firma (`apksigner verify`). |

**Límite conocido.** No hubo emulador ni dispositivo Android en el entorno de desarrollo. El shell Java compila contra la API 35 y su contrato con la web está probado, pero la prueba en un teléfono real (permisos de micrófono, voces TTS, rendimiento WebGL) queda pendiente.
