// Pruebas en la JVM de la lógica pura de la 4.2 (sin teléfono ni red):
// RAMA LEARNING (vectorizador, detección, clasificación, puntaje de respaldo),
// tabla de integridad de descargas y catálogo. Uso: ver tools/pruebas/correr.sh
import ar.rama.ai.aprendizaje.Categoria
import ar.rama.ai.aprendizaje.RamaLearning
import ar.rama.ai.aprendizaje.Vectorizador
import ar.rama.ai.descargas.Integridad
import ar.rama.ai.motor.Catalogo
import ar.rama.ai.motor.Resultado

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
    println("\n$total pruebas, $fallas fallas")
    if (fallas > 0) kotlin.system.exitProcess(1)
}
