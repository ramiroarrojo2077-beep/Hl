package ar.rama.ai

/** Peso tipográfico (reescrito en Kotlin desde el original 4.1; misma API). */
enum class Peso(val valor: Int) {
    NORMAL(400), MEDIO(500), NEGRITA(600), EXTRA(700)
}
