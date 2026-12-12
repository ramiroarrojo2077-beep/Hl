// Pruebas en la JVM de la lógica pura de la 4.2 (sin teléfono ni red):
// RAMA LEARNING (vectorizador, detección, clasificación, puntaje de respaldo),
// tabla de integridad de descargas y catálogo. Uso: ver tools/pruebas/correr.sh
import ar.rama.ai.aprendizaje.Categoria
import ar.rama.ai.aprendizaje.RamaLearning
import ar.rama.ai.aprendizaje.Vectorizador
import ar.rama.ai.descargas.Integridad
import ar.rama.ai.motor.Catalogo
import ar.rama.ai.motor.Resultado
import ar.rama.ai.coder.ExtractorCodigo

var fallas = 0
var total = 0
fun prueba(nombre: String, ok: Boolean, detalle: String = "") {
    total++
    if (ok) println("  OK   $nombre") else { fallas++; println("  FALLA $nombre $detalle") }
}

fun regex(nombre: String): Regex {
    val f = RamaLearning::class.java.getDeclaredField(nombre); f.isAccessible = true
    return f.get(null) as Regex
}

fun main() {
    println("== Vectorizador")
    val a = Vectorizador.vector("Mi perro se llama Toby y es un caniche")
    val b = Vectorizador.vector("¿Cómo se llama mi perro?")
    val c = Vectorizador.vector("La capital de Francia es París")
    val sAB = Vectorizador.coseno(a, b); val sAC = Vectorizador.coseno(a, c)
    prueba("norma 1", Math.abs(Vectorizador.coseno(a, a) - 1f) < 1e-4, "${Vectorizador.coseno(a, a)}")
    prueba("relacionado > no relacionado ($sAB > $sAC)", sAB > sAC)
    prueba("relacionado supera el umbral de recuerdo 0.22 ($sAB)", sAB >= 0.22f)
    prueba("no relacionado bajo el umbral ($sAC)", sAC < 0.22f)
    val dup = Vectorizador.coseno(Vectorizador.vector("Prefiero respuestas cortas"), Vectorizador.vector("prefiero las respuestas cortas"))
    prueba("casi duplicado ≥ 0.9 ($dup)", dup >= 0.9f)
    val ida = Vectorizador.deBytes(Vectorizador.aBytes(a))!!
    prueba("bytes ida y vuelta", ida.contentEquals(a))
    prueba("sin palabras vacías", "que" !in Vectorizador.palabras("Lo que quiero es que respondas"))

    println("== Detección de RAMA LEARNING")
    val explicito = regex("EXPLICITO")
    prueba("«recordá que…» se detecta", explicito.find("Recordá que mi cumpleaños es el 3 de mayo")?.groupValues?.get(1) == "mi cumpleaños es el 3 de mayo")
    prueba("«rama, acordate de que…»", explicito.containsMatchIn("rama, acordate de que tomo café sin azúcar"))
    prueba("pregunta normal no es explícita", !explicito.containsMatchIn("¿Qué es la fotosíntesis?"))
    val personal = regex("PERSONAL")
    prueba("dato personal", personal.containsMatchIn("Hola, me llamo Ramiro y vivo en Córdoba"))
    prueba("sin dato personal", !personal.containsMatchIn("Explicame la ley de Ohm"))
    val corrige = regex("CORRIGE")
    prueba("corrección «no, …»", corrige.containsMatchIn("No, la capital de Australia es Canberra"))
    prueba("corrección «eso está mal»", corrige.containsMatchIn("Eso está mal: el agua hierve a 100 grados"))
    prueba("«nota» no es corrección", !corrige.containsMatchIn("Nota: quiero más detalle"))
    prueba("afirmación limpia", RamaLearning.afirmacion("No, eso está mal: la capital de Australia es Canberra") == "la capital de Australia es Canberra",
        RamaLearning.afirmacion("No, eso está mal: la capital de Australia es Canberra"))

    println("== Clasificación")
    prueba("personal", RamaLearning.clasificar("me llamo Ana") == Categoria.PERSONAL, RamaLearning.clasificar("me llamo Ana").name)
    prueba("preferencia", RamaLearning.clasificar("prefiero respuestas cortas y en tono informal") == Categoria.PREFERENCIA, RamaLearning.clasificar("prefiero respuestas cortas y en tono informal").name)
    prueba("proyecto", RamaLearning.clasificar("el examen de física es el viernes") == Categoria.PROYECTO, RamaLearning.clasificar("el examen de física es el viernes").name)

    println("== Puntaje de respaldo (verificación de correcciones)")
    val claim = "la capital de Australia es Canberra"
    val buenas = listOf(
        Resultado("Canberra - Wikipedia", "https://es.wikipedia.org/wiki/Canberra", "Canberra es la capital de Australia y su ciudad interior más grande."),
        Resultado("Australia capital city", "https://example.org/au", "La capital de Australia es Canberra, no Sídney.")
    )
    val malas = listOf(Resultado("Sídney", "https://example.org/syd", "Sídney es la ciudad más poblada del país, famosa por su ópera."))
    val pB = RamaLearning.puntuar(claim, buenas); val pM = RamaLearning.puntuar(claim, malas)
    prueba("con fuentes que respaldan ≥ 0.7 (${"%.2f".format(pB.confianza)}, apoyos ${pB.apoyos})", pB.confianza >= 0.7 && pB.apoyos >= 1)
    prueba("sin respaldo < 0.45 (${"%.2f".format(pM.confianza)})", pM.confianza < 0.45)
    val cifra = RamaLearning.puntuar("el Everest mide 8849 metros", listOf(Resultado("Everest", "u", "El Everest mide 8848 metros según mediciones antiguas")))
    prueba("cifra que no aparece → tope 0.45 (${"%.2f".format(cifra.confianza)})", cifra.confianza <= 0.45 && !cifra.numerosOk)
    val cifraOk = RamaLearning.puntuar("el Everest mide 8849 metros", listOf(Resultado("Everest", "u", "El Everest mide 8849 metros según la medición de 2020")))
    prueba("cifra encontrada (${"%.2f".format(cifraOk.confianza)})", cifraOk.numerosOk && cifraOk.confianza >= 0.7)
    prueba("sin fuentes → baja", RamaLearning.puntuar(claim, emptyList()).confianza < 0.45)

    println("== Integridad de descargas y catálogo")
    val eds = Catalogo.INSTANCE.getEDICIONES()
    prueba("4 ediciones (${eds.joinToString { it.nombre }})", eds.size == 4)
    prueba("nombres RAMA", eds.map { it.nombre } == listOf("RAMA LIVIANO", "RAMA EQUILIBRADO", "RAMA ULTRA", "RAMA CODE"), eds.map { it.nombre }.toString())
    for (e in eds) for (v in listOf(e) + e.variantes.map { e.con(it) }) for (f in v.fuentes) {
        val url = "https://huggingface.co/${f.repositorio}/resolve/main/${f.archivo}?download=true"
        val esp = Integridad.esperado(url)
        prueba("SHA-256 conocido: ${v.nombre} ${v.cuantizacion} ← ${Integridad.clave(url)}", esp != null && esp.sha256.length == 64)
    }

    println("== Archivos de RAMA CODE (extracción de código)")
    val r1 = ExtractorCodigo.extraer("""Acá va el servidor:

**app.py**
```python
from flask import Flask
app = Flask(__name__)
```

Y la página:

```html
<!-- templates/index.html -->
<!DOCTYPE html>
<html><body>Hola</body></html>
```

Instalalo con:
```bash
pip install flask
```

Salida esperada:
```
 * Running on http://127.0.0.1:5000
```
""")
    prueba("2 archivos (comandos y salidas no cuentan): ${r1.map { it.nombre }}", r1.size == 2)
    prueba("nombre desde **app.py**", r1.getOrNull(0)?.nombre == "app.py")
    prueba("lenguaje python", r1.getOrNull(0)?.lenguaje == "python")
    prueba("nombre desde comentario con carpeta", r1.getOrNull(1)?.nombre == "templates/index.html")
    prueba("contenido completo", r1.getOrNull(0)?.contenido == "from flask import Flask\napp = Flask(__name__)\n")
    val r2 = ExtractorCodigo.extraer("```js title=\"src/app.js\"\nconsole.log(1)\n```\n```python:util.py\nx = 1\ny = 2\nprint(x + y)\n```\n```kotlin\nfun main() {\n    println(\"hola\")\n}\n```")
    prueba("title=\"…\" (${r2.getOrNull(0)?.nombre})", r2.getOrNull(0)?.nombre == "src/app.js")
    prueba("lenguaje:archivo (${r2.getOrNull(1)?.nombre})", r2.getOrNull(1)?.nombre == "util.py")
    prueba("sin nombre → codigo-N.kt (${r2.getOrNull(2)?.nombre})", r2.getOrNull(2)?.nombre == "codigo-3.kt")
    val r3 = ExtractorCodigo.extraer("```\n#include <stdio.h>\nint main(){\n  printf(\"hola\");\n}\n```\n```python\nprint(1)\nprint(2)\nprint(3)\n```\n```python\nprint(4)\nprint(5)\nprint(6)\n```")
    prueba("sin etiqueta: deduce C (${r3.getOrNull(0)?.nombre})", r3.getOrNull(0)?.nombre?.endsWith(".c") == true)
    prueba("nombres repetidos no se pisan (${r3.map { it.nombre }})", r3.map { it.nombre }.toSet().size == r3.size)
    prueba("ruta peligrosa rechazada", ExtractorCodigo.archivoValido("../../etc/passwd.txt") == null)
    prueba("versión no es archivo", ExtractorCodigo.archivoValido("1.5") == null && ExtractorCodigo.archivoValido("v2.0") == null)
    prueba("Dockerfile reconocido", ExtractorCodigo.archivoValido("Dockerfile") == "Dockerfile")
    prueba("bloque sin cerrar se guarda igual", ExtractorCodigo.extraer("```python\nimport os\nprint(os.name)\n").size == 1)

    println("== Aprendizaje en segundo plano")
    prueba("«gracias, funcionó» le sirvió", RamaLearning.leSirvio("Gracias, funcionó perfecto"))
    prueba("«genial!!» le sirvió", RamaLearning.leSirvio("genial!!"))
    prueba("«gracias pero sigue dando error» NO", !RamaLearning.leSirvio("gracias pero sigue dando error"))
    prueba("«no funcionó» NO", !RamaLearning.leSirvio("no funcionó"))

    println("== Adjunto como parte del mensaje")
    val pv = ar.rama.ai.vision.VisionRama.armarPrompt("<IMG>", false, "¿De qué color es el auto?")
    prueba("visión con pregunta: la pregunta va en el turno del usuario", pv.contains("<IMG>\n¿De qué color es el auto?\n\n(Contestá sólo eso"))
    prueba("visión con pregunta: no pide describir la imagen entera", !pv.contains("Decime qué hay en esta imagen"))
    prueba("visión con pregunta: prohíbe datos de la cámara/archivo", pv.contains("No hables de la cámara ni del archivo"))
    prueba("visión sin pregunta: describe", ar.rama.ai.vision.VisionRama.armarPrompt("<IMG>", false, " ").contains("Decime qué hay en esta imagen"))
    prueba("página: transcribe", ar.rama.ai.vision.VisionRama.armarPrompt("<IMG>", true, null).contains("Transcribí todo el texto"))
    val A = ar.rama.ai.motor.Asistente
    prueba("marca 📎 se saca de la pregunta", A.sinMarcaDeAdjunto("📎 IMG_2031.jpg\n¿Qué raza es el perro?") == "¿Qué raza es el perro?")
    prueba("sin marca queda igual", A.sinMarcaDeAdjunto("hola") == "hola")
    fun datos(t: String) = A.PREGUNTA_POR_DATOS.containsMatchIn(ar.rama.ai.motor.Texto.INSTANCE.normalizar(t))
    prueba("«¿con qué celular la sacaron?» pide datos", datos("¿Con qué celular la sacaron?"))
    prueba("«¿cuándo se sacó?» pide datos", datos("¿Cuándo la sacaron?"))
    prueba("«¿qué raza es el perro?» no pide datos", !datos("¿Qué raza es el perro?"))
    prueba("«¿qué dice el cartel?» no pide datos", !datos("¿Qué dice el cartel?"))
    prueba("seguimiento que nombra la foto vuelve a mirarla", ar.rama.ai.AdjuntosRama.preguntaPorLaFoto("¿Y qué más hay en la foto?", 20))
    prueba("seguimiento vago reciente vuelve a mirarla", ar.rama.ai.AdjuntosRama.preguntaPorLaFoto("¿y eso qué es?", 2))
    prueba("seguimiento vago viejo no", !ar.rama.ai.AdjuntosRama.preguntaPorLaFoto("¿y eso qué es?", 12))
    prueba("pregunta de otro tema no", !ar.rama.ai.AdjuntosRama.preguntaPorLaFoto("Explicame la fotosíntesis", 2))
    prueba("pregunta por la cámara va al EXIF, no a visión", !ar.rama.ai.AdjuntosRama.preguntaPorLaFoto("¿con qué cámara se sacó la foto?", 2))

    println("== Dictado y velocidad")
    prueba("dictado en caja vacía: mayúscula inicial", ar.rama.ai.VozRama.juntar("", "hola qué tal") == "Hola qué tal")
    prueba("dictado se agrega a lo escrito", ar.rama.ai.VozRama.juntar("Mirá esto:", "es un perro") == "Mirá esto: es un perro")
    prueba("dictado vacío no cambia nada", ar.rama.ai.VozRama.juntar("abc", "  ") == "abc")
    val largo = "Primera oración bastante larga para la prueba. Segunda oración que también es larga. Tercera oración que no entra."
    val r600 = ar.rama.ai.aprendizaje.ConocimientoOffline.recortar(largo, 90)
    prueba("fragmento se corta en fin de oración ($r600)", r600 == "Primera oración bastante larga para la prueba. Segunda oración que también es larga.")
    prueba("fragmento corto queda igual", ar.rama.ai.aprendizaje.ConocimientoOffline.recortar("corto", 600) == "corto")
    println("\n$total pruebas, $fallas fallas")
    if (fallas > 0) kotlin.system.exitProcess(1)
}
