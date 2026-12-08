package ar.rama.ai.motor

/**
 * Habilidad "calculadora" de Skills, reconstruida a mano desde el bytecode de la
 * 4.1.0 (la salida del descompilador era incorrecta: tomaba como candidato el
 * texto crudo aunque no fuera una expresión).
 */
object SkillCalculadora {
    @JvmStatic
    fun calcular(texto: String): String? {
        val plano = Texto.INSTANCE.normalizar(texto)
        val literal = Texto.INSTANCE.quitarAcentos(texto.lowercase(java.util.Locale.ROOT)).replace(",", ".")
        val crudo = texto.trim().replace("×", "*").replace("÷", "/")
        Skills.PORCENTAJE.find(literal)?.let { m ->
            val pct = m.groupValues[1].toDouble()
            val total = m.groupValues[2].toDouble()
            val c = Calculadora.INSTANCE
            return "El " + c.formatear(pct) + "% de " + c.formatear(total) + " es " + c.formatear(total * pct / 100) + "."
        }
        Skills.RAIZ.find(literal)?.let { m ->
            val n = m.groupValues[1].toDouble()
            val c = Calculadora.INSTANCE
            return "La raíz cuadrada de " + c.formatear(n) + " es " + c.formatear(Math.sqrt(n)) + "."
        }
        val enPalabras: String? =
            if (plano.any { it.isDigit() } && Skills.PALABRAS_OPERADOR.any { it.first.containsMatchIn(plano) })
                Skills.INSTANCE.traducirOperadores(Skills.PREFIJO_CALCULO.replace(plano, ""))
            else null
        var resultado: String? = null
        if (enPalabras != null && Skills.ARITMETICA_LIMPIA.matches(enPalabras) && Skills.TIENE_OPERADOR.containsMatchIn(enPalabras)) {
            resultado = try {
                enPalabras.trim() + " = " + Calculadora.INSTANCE.formatear(Calculadora.INSTANCE.evaluar(enPalabras))
            } catch (e: ErrorCalculo) {
                null
            }
        }
        if (resultado != null) return resultado
        val candidato: String = when {
            Skills.PISTA_CALCULO.containsMatchIn(plano) ->
                Skills.SOLO_NUMEROS.findAll(crudo).map { it.value }.maxByOrNull { it.length }?.trim() ?: ""
            Skills.EXPRESION.matches(crudo) && crudo.any { it.isDigit() } -> crudo
            else -> ""
        }.trimEnd('?', '¿', '!', '¡', '.', ' ')
        if (candidato.isEmpty() || !Skills.TIENE_OPERADOR.containsMatchIn(candidato)) return null
        return try {
            candidato.trim() + " = " + Calculadora.INSTANCE.formatear(Calculadora.INSTANCE.evaluar(candidato))
        } catch (e: ErrorCalculo) {
            if (e.message?.contains("cero") == true) "No se puede dividir por cero. Es la única regla que la matemática no negocia." else null
        }
    }
}
