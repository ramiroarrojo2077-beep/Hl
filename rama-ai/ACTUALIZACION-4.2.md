# RAMA AI 4.2 — segundo plano, descargas, RAMA LEARNING y velocidad

Actualización sobre la 4.1.0 (no es una app nueva). Se conservan el chat, los estilos,
los niveles de pensamiento, la búsqueda web, los adjuntos, el catálogo, el ahorro de RAM,
la importación de modelos y la identidad visual.

## Arquitectura nueva

| Pieza | Archivo | Qué hace |
|---|---|---|
| Núcleo de proceso | `nucleo/Nucleo.kt` | Motor, asistente e hilo `rama-motor` viven en el proceso, no en la Activity: el modelo no se recarga al rotar, cambiar de chat o volver a la app. |
| Gestor de tareas | `nucleo/GestorTareas.kt` + `BaseRama.kt` (SQLite) | Tabla única de tareas: id, tipo, chat, modelo, estado, inicio/fin, progreso, detalle, resultado, error, cancelable. Las que quedan activas cuando muere el proceso pasan a «Interrumpida». |
| Respuestas en segundo plano | `nucleo/Respuestas.kt`, `ServicioRama.java`, `nucleo/TrabajoRespuestas.kt`, `nucleo/SegundoPlano.kt` | La respuesta sigue al salir de la app, cambiar de chat o **cerrarla desde Recientes** (servicio en primer plano START_STICKY, `stopWithTask=false`, `onTaskRemoved`). Si Android igual mata el proceso, una guardia de JobScheduler lo vuelve a levantar sin pantalla, abre el modelo y **retoma la respuesta sola** (hasta 3 intentos en 24 h); avisa con notificación al terminar. Pide una vez quitar la restricción de batería. |
| Archivos de RAMA CODE | `coder/ExtractorCodigo.kt`, `coder/ArchivosCoder.kt` | Cada bloque de código de una respuesta de RAMA CODE se guarda como archivo real (nombre y extensión tomados de la respuesta o deducidos). Sección «Archivos RAMA CODE» del Centro RAMA: ver, descargar a Descargas/RAMA Coder, «Guardar como…», compartir, copiar, .zip por trabajo o de todo, importar código de chats anteriores. |
| Aprendizaje en segundo plano | `nucleo/TrabajoAprendizaje.kt`, `aprendizaje/RamaLearning.kt` | Cada ~1 h con la app cerrada: repasa chats (lo no visto, «gracias, funcionó» → respuestas que sirvieron, lenguaje preferido en RAMA CODE), fusiona duplicados y verifica correcciones. |
| Conocimiento sin internet | `aprendizaje/ConocimientoOffline.kt` | «Versión con aprendizaje» por modelo (en Modelos, con su peso extra). Con Wi-Fi busca en la web lo que el modelo no supo, las preguntas de datos/actualidad de los chats y los temas que pidas; guarda los párrafos en SQLite con vectores. Sin internet se le pasan al modelo como contexto, con su fuente. Tope de tamaño configurable. |
| RAMA CODE: Mellum2.1 | `motor/Catalogo.java`, `motor/Asistente.kt`, `PantallaModelo.java` | El modelo de código pasa a ser **Mellum2.1-12B-A2.5B-Instruct** (JetBrains, Apache 2.0): MoE de 12 B con 2.5 B activos por token, el mejor que entra en un teléfono de 12 GB (HumanEval+ 89.1, MBPP+ 74.3, MultiPL-E 73.7). Variantes: Equilibrada IQ4_XS 6.97 GB (≥ 11 GB de RAM), Compacta IQ3_XS 6.29 GB (9–10 GB) y Liviana = el Qwen2.5-Coder 3B anterior (< 9 GB). Muestreo recomendado (0.6 / 0.95 / 20), respuestas de hasta 3072 tokens para archivos completos y pedido de nombrar cada archivo. Si ya tenías el modelo anterior, Modelos ofrece «Actualizar a Mellum2.1» sin perder el actual hasta que el nuevo esté verificado. |
| RAMA VISIÓN | `cpp/rama_llama.cpp` (libmtmd), `vision/VisionRama.kt`, `AdjuntosRama.kt` | Mira de verdad las fotos: un modelo multimodal (Qwen3.5-2B + proyector de imágenes, 1.84 GB, Apache 2.0) corre en el teléfono sin internet, contesta lo que le preguntás sobre la foto (no la describe entera ni habla de la cámara o del archivo, salvo que se lo pidas); lo que vio queda en el chat y se le pasa al modelo con el que estés hablando. También lee PDFs escaneados página por página. Se baja desde Centro RAMA → Modelos o con el botón que aparece al mandar una foto; usa ~2 GB sólo mientras mira y se suelta a los 90 s. |
| Dictado por voz | `VozRama.kt` | Micrófono en la barra de texto: hablás y se va escribiendo en la caja (resultados parciales en vivo), para corregir o mandar. Usa el reconocimiento de voz del teléfono: primero el que corre dentro del teléfono (Android 12+, sin internet); si no tiene el español, el del sistema prefiriendo el modo sin conexión; si el teléfono no ofrece servicio, la pantalla de dictado del sistema. Pide el permiso del micrófono la primera vez. |
| Adjuntar | `AdjuntosRama.kt`, `MainActivity.java` | Lo adjuntado no se manda solo: queda como ficha arriba de la caja de texto (miniatura, nombre, X para sacarlo), escribís qué querés saber y sale todo junto en un mismo mensaje; sin texto, pregunta «¿Qué hay en esta imagen?» / «Resumime este archivo». Las preguntas siguientes que hablan de la foto la vuelven a mirar. Los datos técnicos (cámara, fecha, resolución) sólo se usan si los preguntás. Al tocar el clip: foto de la galería (selector del sistema), sacar una foto con la cámara (se guarda en Imágenes/RAMA) o cualquier archivo. También se pueden compartir a RAMA fotos, PDF, documentos o texto desde otras apps. |
| Lectura de archivos | `vision/LectorArchivos.kt`, `AnalizadorAdjuntos.java` | Lee el contenido real: texto y código (60+ extensiones), CSV/JSON/HTML, Word, Excel (con celdas y hojas), PowerPoint, OpenDocument y el texto de los PDF (Android 15+). El contenido entra en el contexto del modelo según su tamaño. |
| Carga de modelos | `nucleo/CargaModelo.kt`, `cpp/rama_llama.cpp`, `MainActivity.java` | Progreso real y cancelable; elegir otro modelo mientras uno carga cancela el anterior (antes se ignoraba y quedaba «cargando el modelo…»); vigilante que corta una carga trabada; el motivo exacto de llama.cpp cuando no abre; si Android cierra la app en plena carga no se reintenta sola en bucle; sin reordenar pesos (repack) en modo ahorro para que el mmap ahorre de verdad. |
| Chats | `MainActivity.java` | Cada vez que se abre la app empieza un chat nuevo; los anteriores siguen en «Chats guardados». |
| Descargas | `descargas/GestorDescargas.kt`, `ServicioDescargas.kt`, `Integridad.kt`, `GestorModelos.kt` | Descargas propias con HTTP Range (reanudables), cola, SHA-256, «sólo Wi-Fi», espera de red, servicio dataSync y notificación con Pausar/Cancelar. Las descargas en curso de la 4.1 (DownloadManager) se migran solas. |
| Gestor de modelos | `descargas/GestorModelos.kt` | Una versión nueva se instala dejando la anterior como `.anterior`; sólo se borra cuando la nueva abre bien. Si no abre, vuelve la anterior. |
| RAMA LEARNING | `aprendizaje/RamaLearning.kt`, `Vectorizador.kt`, `Adaptacion.kt` | Memoria local con búsqueda semántica, deduplicación y revisión; correcciones verificadas en fuentes; adaptadores LoRA aplicados en tiempo de ejecución. |
| Mantenimiento | `nucleo/TrabajoMantenimiento.kt` | JobScheduler cada 6 h con controles de temperatura, batería, RAM, almacenamiento, CPU, horario y respuestas activas. |
| Rendimiento | `nucleo/Rendimiento.kt`, `motor/BancoDePruebas.kt`, `motor/PerfilRespuesta.kt` | Medición real en el teléfono (TTFT, tok/s, reuso), calibración del motor y perfiles RÁPIDA / EQUILIBRADA / ANÁLISIS PROFUNDO. |
| Centro RAMA | `CentroRama.kt` | Modelos, Descargas, RAMA LEARNING, Actividad RAMA, Rendimiento y Configuración (botón de chip en el encabezado y en Ajustes). |
| Motor nativo | `cpp/rama_llama.cpp`, `cpp/CMakeLists.txt` | llama.cpp b13085 con reuso de prefijo, caché de prefijo en disco, métricas nativas, LoRA y variantes de CPU elegidas al arrancar. |

## RAMA LEARNING: qué hace y qué NO

- Aprende **guardando memoria local**: lo que pedís recordar («recordá que…»), lo que contás de vos y tus correcciones. Se usa como contexto en cada pregunta parecida.
- Lo que detecta solo queda **para revisar** (no se usa hasta que lo aprobás), salvo que actives «Guardar sin revisar».
- Las correcciones **no se toman como verdad**: se buscan en la web y Wikipedia y se puntúa el respaldo (coincidencia de términos, cantidad de fuentes y que las cifras aparezcan). Quedan «Respaldada», «Dudosa» o «Sin respaldo», y vos decidís.
- **No modifica los pesos del modelo.** Puede aplicar un adaptador LoRA (.gguf) aparte, que se quita cuando quieras. Entrenar un LoRA en el teléfono no está disponible: llama.cpp no trae entrenamiento para Android y pediría más RAM de la que hay. Se puede exportar el dataset (JSONL) para entrenarlo en una PC.
- Todo está en la base privada de la app. La única salida a internet es la verificación de correcciones, que se puede apagar.

## Velocidad: mediciones

Banco reproducible (`motor/BancoDePruebas.kt`): conversación fija de 8 turnos, Qwen3-1.7B Q4_K_M (RAMA LIVIANO), 96 tokens por respuesta y semilla fija. Medido en la PC con el mismo motor nativo (x86_64, 4 hilos).

| Configuración | TTFT promedio | Tokens de prompt evaluados por turno | Reuso de caché KV | Tiempo total |
|---|---|---|---|---|
| 4.1 (antes) | 2238 ms | 298 | 58 % | 64,0 s |
| + historial estable | 1261 ms | 172 | 74 % | 55,0 s |
| + reuso del bloque de pensamiento vacío (4.2) | **734 ms (−67 %)** | **101** | **85 %** | **48,1 s (−25 %)** |

- **Caché de prefijo en disco:** el prompt de sistema (363 tokens) se carga en 33 ms en lugar de evaluarse. La primera respuesta después de abrir el modelo pasa a TTFT de 144 ms.
- **Calibración por teléfono:** «Rendimiento → Calibrar» prueba lote 512, todos los núcleos y caché KV F16, y sólo aplica una variante si mejora al menos 5 % en ese teléfono. En la PC, lote 512 quedó dentro del ruido y KV F16 dio +28 % de velocidad de prompt a cambio de más RAM, por eso no es la opción por defecto.
- La velocidad de generación (tok/s) depende del procesador y no cambia: se ganó en no re-evaluar el contexto.
- **Conocimiento guardado (versión con aprendizaje):** cada pregunta leía el texto de toda la base aprendida para comparar; ahora compara sólo los vectores y trae el texto de los mejores. Además se le pasan al modelo hasta 3 fragmentos de 600 caracteres (antes 4 de 900): es texto que el modelo lee antes de la primera palabra y no queda en caché. Medido con Qwen3-1.7B en la PC (motor nativo, 4 hilos, 3 corridas cada uno): el prompt baja de ~1000 a ~525 tokens y el tiempo hasta la primera palabra de 8,3–10,5 s a 3,8–4,3 s (−55 a −59 %).
- **Búsqueda web:** las consultas (dólar, clima, noticias, web, Wikipedia) salen juntas, pero se esperaban de a una hasta 9 s cada una; con red lenta se sumaban 18–45 s. Ahora comparten un único plazo de 9 s.

## Pruebas realizadas

| Prueba | Dónde | Resultado |
|---|---|---|
| Compilación Kotlin + Java + dex + APK firmado | build local | OK (`tools/build.sh`) |
| Lógica pura: vectorizador, detección, clasificación, puntaje de respaldo, tabla SHA-256 de las 4 ediciones y todas sus fuentes | JVM (`tools/pruebas/correr.sh`) | 47/47 |
| HTTP real del descargador: redirecciones, tamaño y SHA-256 publicados, reanudación con Range, archivo GGUF, fuente inexistente | JVM con red | 6/6 |
| Arranque, detección del modelo instalado, carga del motor (backend de CPU elegido) y Centro RAMA | Emulador Android 14 | OK |
| Descarga sin red → «Esperando conexión» con servicio en primer plano y notificación; Pausar | Emulador | OK |
| Respuesta en segundo plano: se envía y se sale con HOME; la tarea termina sola (41 s), queda COMPLETADA, el chat se guarda en disco y llega la notificación «Rama respondió…», que abre ese chat | Emulador | OK |
| Generación completa con el modelo | Emulador | No viable: sin aceleración (TCG) el emulador no expone AVX y ggml usa el kernel escalar; el precalentamiento solo llevó más de 15 min. La velocidad se midió en la PC con el mismo motor nativo. |

Las pruebas encontraron y corrigieron:
- dos fuentes del catálogo heredadas de la 4.1 que ya no existen (HTTP 404);
- el refresco del Centro RAMA, que podía perder toques;
- un estado «Cancelada» que podía quedar pisado.

## Límites de Android

- **Respuestas en segundo plano:** usan un servicio en primer plano con notificación y siguen al cerrar la app desde Recientes. Si el sistema igual mata la app (poca RAM, ahorro agresivo de algunos fabricantes), JobScheduler la levanta y la respuesta se **vuelve a generar desde el principio** (llama.cpp no puede continuar exactamente un texto cortado de otro proceso). «Forzar detención» cancela también los trabajos programados: eso no se puede sortear.
- **Conocimiento sin internet:** es texto guardado, no conocimiento dentro de los pesos; puede quedar desactualizado (los temas de actualidad se vuelven a buscar cada 24 h). Los buscadores pueden limitar consultas automáticas.
- **Descargas:** el servicio dataSync está limitado a unas 6 h por día en Android 15 o superior. Si Android no deja iniciarlo desde segundo plano, la descarga se retoma al abrir la app.
- **Mantenimiento:** JobScheduler decide cuándo corre (puede demorarse horas). Sólo corre si se cumplen las condiciones.
- **Fabricantes:** conviene excluir a RAMA de la optimización de batería.

## Agregado después (pedidos del usuario)

| Prueba | Dónde | Resultado |
|---|---|---|
| Extracción de archivos de código (nombres por `**x**`, comentario, `title=`, `lenguaje:archivo`, deducción de lenguaje, comandos/salidas descartados, rutas peligrosas) y detección de «me sirvió» | JVM | OK |
| Pruebas JVM completas (incluye autoaprendizaje offline, tabla SHA-256 de Mellum2.1 y RAMA VISIÓN, prompt de visión por pregunta, «📎», detección de preguntas por datos técnicos y de seguimiento sobre la foto, dictado y recorte de fragmentos) | JVM | 94/94 |
| Foto compartida desde otra app → ficha arriba de la caja (miniatura, «imagen · 32.7 KB · escribí qué querés saber», X), pista «¿Qué querés saber de la foto?», botón enviar activo sin texto, micrófono en la barra | Emulador | OK |
| Enviar la foto y ver la respuesta en el emulador | Emulador | No completado: en esta sesión el Android del emulador (sin aceleración) se reinició solo cada pocos minutos por su watchdog, también con la app cerrada. La lógica se probó en JVM y la visión con el modelo real en la PC |
| Dictado reconociendo voz real | — | No probado: el emulador no tiene micrófono. Probado: botón, permisos y armado del texto (JVM) |
| RAMA VISIÓN contestando preguntas con el prompt final (PC, modelo real): «¿Qué dice el cartel?» → «Panadería Abre 7 a 13»; «¿De qué color es el círculo?» → «rojo»; «¿Cuánto sale el pan?» (no está) → «No se puede determinar…» en vez de inventar; «Contame en detalle…» → lista completa. Con la charla previa en el prompt el modelo repetía la respuesta anterior, por eso va sólo la pregunta | PC (x86_64) | OK |
| Mellum2.1 IQ4_XS: descarga verificada por SHA-256 y generación de código (Python con `**primo.py**` y bloque cerrado, formato que lee Archivos RAMA CODE) | PC, llama.cpp b13085 | OK |
| RAMA VISIÓN con el mismo motor nativo (librama_llama.so + JNI): portada de diario → describe y transcribe el titular, la fecha y el tema; foto de paisaje → describe montañas, agua y casas; después responde texto normal | PC (x86_64) | OK, 7–12 s por imagen en CPU |
| Librerías nativas arm64-v8a y x86_64 con libmtmd; carga en el emulador | Emulador | OK |
| Base de datos 4.1 → 4.2 (tablas de conocimiento) y chat nuevo al abrir | Emulador | OK |
| Clip → «Foto de la galería / Sacar una foto ahora / Archivo» | Emulador | OK |
| Word (.docx), Excel (.xlsx) y .txt: se lee el contenido real (texto, «Hoja 1: Mes \| Unidades / Marzo \| 1240», líneas, tamaño) | Emulador | OK |
| Foto sin RAMA VISIÓN instalada → datos de la imagen + explicación + botón «Descargar RAMA VISIÓN» | Emulador | OK |
| Compartir texto desde otra app → queda escrito en la caja | Emulador | OK |
| Carga del modelo: porcentaje en pantalla, «RAMA LIVIANO · lista» al terminar | Emulador | OK |
| Carga interrumpida por Android (marca de otro proceso) → no se reintenta sola, explica por qué | Emulador | OK |
| Modelo dañado → «No pude cargar…: el archivo está dañado o incompleto» (antes quedaba «cargando…») | Emulador | OK |
| Motor nativo: progreso 0→1, cancelación en plena carga, nueva carga después de cancelar, sin repack, error de archivo dañado | PC (JNI real) | 4/4 |
| RAMA VISIÓN mirando en el teléfono | Emulador | No viable (TCG, mismo motivo que la generación); verificado en la PC con el mismo código nativo |

## Compilar

```
LLAMA_DIR=/ruta/llama.cpp-b13085 tools/nativo.sh                 # arm64-v8a
LLAMA_DIR=/ruta/llama.cpp-b13085 ABI=x86_64 tools/nativo.sh      # opcional (emulador, Chromebook)
KOTLIN_HOME=/ruta/kotlinc tools/build.sh                         # build/RamaAI-4.2.0.apk
KOTLIN_HOME=/ruta/kotlinc tools/pruebas/correr.sh                # pruebas JVM
```
