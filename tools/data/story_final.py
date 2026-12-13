"""FINAL — El Corazón de la Marea (A, B, C) y epílogos con modo libre."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

Q("final", "El Corazón de la Marea", "main",
  "ECO solicita una decisión de restauración. Todo el equipo espera en el núcleo.",
  [
      ("Llegar al núcleo por la puerta del extremo sur de la fosa.", "flag:final_llegada"),
      "Elegir una solución en una de las tres consolas del núcleo.",
  ], chapter="Final")

D("fosa_nucleo_cerrado",
  IF("quest:final:active & !flag:centinela_3", "maquina"),
  N("Una compuerta circular con el emblema del proyecto. Está sellada."),
  IF("quest:c6_memoria:active", "nodos"), END(),
  LABEL("maquina"),
  N("La unidad de contención del núcleo flota frente a la compuerta. No se abrirá mientras siga encendida."), END(),
  LABEL("nodos"),
  R("orin", "serio", "Todavía no. Primero los nodos... y Nara quería hablar con todos en Pelagia."))
D("fosa_cartel",
  N("Una boya de medición caída. Su placa dice: «PUNTO DE CONTROL 3 — PROFUNDIDAD 2000 M»."))

# ---------------------------------------------------------------- centinela 3 (antesala del núcleo)
D("final_centinela",
  DO("sfx:alarm", "shake:2.5:0.8", "wait:0.3"),
  N("Frente a la compuerta del núcleo, una máquina hexagonal se desprende de la pared. Lleva el emblema del proyecto en el centro."),
  L("eco", "alerta", "UNIDAD DE CONTENCIÓN DEL NÚCLEO ACTIVA. SU ORDEN NO TIENE CONDICIÓN DE REVISIÓN."),
  L("eco", "interferencia", "NO PUEDO DETENERLA."),
  R("elias", "culpable", "La última unidad. La orden la mantiene encendida aunque ECO ya sepa la verdad."),
  R("nara", "firme", "Estamos en el submarino, junto a la compuerta. Sonar para el escudo, arpón para la lente. Te esperamos."))
D("final_centinela_otra",
  DO("sfx:alarm", "shake:1.5:0.4"),
  L("eco", "alerta", "UNIDAD DE CONTENCIÓN DEL NÚCLEO: REACTIVADA."))
D("final_centinela_fin",
  DO("flag:centinela_3", "wait:0.5"),
  N("La unidad se apaga. Las tres luces del emblema se extinguen una a una y la compuerta del núcleo deja de vibrar."),
  L("eco", "neutro", "UNIDAD DE CONTENCIÓN DEL NÚCLEO: FUERA DE SERVICIO. ACCESO AL NÚCLEO ABIERTO."),
  R("nara", "serena", "Ya no queda nada entre nosotros y el Corazón. Entremos juntos."))

D("final_llegada",
  DO("wait:0.4"),
  N("Una gran sala de máquinas. Tres rutas de luz conducen a tres consolas. En el centro, el Corazón de la Marea late despacio."),
  L("eco", "neutro", "RESPONSABLES PRESENTES. NUEVA INFORMACIÓN VALIDADA."),
  L("eco", "neutro", "OPCIÓN A, CONSOLA OESTE: RESTAURAR LA RED COMPLETA CON LOS DATOS ACTUALIZADOS."),
  L("eco", "neutro", "OPCIÓN B, CONSOLA SUR: MANTENER UNA RED PEQUEÑA Y SEGURA. SUPERVISIÓN LOCAL."),
  L("eco", "neutro", "OPCIÓN C, CONSOLA ESTE: APAGAR EL SISTEMA. EL OCÉANO SE RECUPERARÁ SIN INTERVENCIÓN."),
  DO("face:nara:player"),
  L("nara", "serena", "Ninguna opción es perfecta. Escuchamos a todos: ahora te toca a ti presionar el botón."),
  L("mara", "seria", "Sea cual sea, la ciudad y el refugio la sabrán. Esta vez nadie decide a escondidas."),
  DO("objective:Elegir una solución en una de las tres consolas del núcleo."))

D("final_nara", L("nara", "serena", "Tómate tu tiempo. Habla con quien necesites antes de decidir."))
D("final_elias", L("elias", "pensativo", "Restaurarla toda es lo que soñábamos entonces. Ahora sé que los sueños grandes necesitan vigilancia grande."))
D("final_iris", L("iris", "pensativa", "Los datos dicen que cualquiera de las tres puede funcionar. Lo que cambia es quién cuida qué."))
D("final_tomi", L("tomi", "serio", "Si apagamos todo, prometo no extrañar las alarmas. Bueno, un poquito."))
D("final_mara", L("mara", "pensativa", "Mi abuelo decía que los caminos recuerdan. Me pregunto qué recordarán de hoy."))

D("nucleo_consola", N("La consola está en reposo. Una luz suave recorre sus bordes."))
D("nucleo_corazon", N("El Corazón de la Marea. Un núcleo de cristal y metal que late con un pulso triple."))
D("nucleo_corazon_final",
  IF("ending:C", "c"),
  N("El Corazón late tranquilo, sincronizado con las corrientes."), END(),
  LABEL("c"), N("El Corazón está en silencio. A su alrededor, las corrientes buscan su propio camino."))

COMUN_FIN = ["flag:final_hecho", "quest:done:final", "music_stop"]


def consola(letra, titulo, desc, escena):
    D(f"final_consola_{letra}",
      N(desc),
      CH(None, None, f"¿Elegir: {titulo}?", [("Sí, esta es la decisión.", {"goto": "si"}), ("Todavía no.", {"end": True})]),
      LABEL("si"),
      DO(f"ending:{letra.upper()}", *COMUN_FIN, "sfx:node", "shake:3:1.5", "flash", "wait:0.6"),
      *escena,
      DO("fade_out:1.2", "credits", "warp:pelagia:15:5:up", "fade_in:0.8", "music_map"),
      CALL("epilogo_" + letra))


consola("a", "Restaurar la red", "Consola oeste. «RESTAURAR LA RED COMPLETA — supervisión de todas las estaciones.»", [
    L("eco", "calido", "RESTAURACIÓN COMPLETA. LA RED VOLVERÁ A FUNCIONAR CON LOS DATOS ACTUALIZADOS."),
    L("nara", "emocionada", "Las corrientes están recuperando sus rutas. Esta vez la red tendrá supervisión de todas las estaciones."),
    L("elias", "aliviado", "No borra el pasado. Pero puede ayudar a que algo bueno salga de él."),
    L("iris", "feliz", "¡Mira la ABYSSDEX! Hay especies regresando a zonas donde no las veíamos desde hace años."),
    L("tomi", "sonriente", "Bueno... parece que nos ganamos unas vacaciones. ¿No?"),
])
consola("b", "Red pequeña y segura", "Consola sur. «RED LIMITADA — distribución reducida, supervisión local.»", [
    L("eco", "neutro", "RED LIMITADA ACTIVADA. FUNCIONES DE DISTRIBUCIÓN REDUCIDAS. SUPERVISIÓN LOCAL REQUERIDA."),
    L("nara", "pensativa", "No resolverá todo de inmediato, pero podremos vigilar cada cambio y actuar con cuidado."),
    L("elias", "sereno", "Quizá esta vez el sistema sea tan grande como nuestra responsabilidad, y no más."),
    L("mara", "sonriente", "La ciudad seguirá cuidando sus propios caminos. Y ahora tendremos una forma de avisarnos."),
])
consola("c", "Apagar el sistema", "Consola este. «APAGADO DEL NÚCLEO — la red dejará de modificar las corrientes.»", [
    L("eco", "neutro", "NÚCLEO DESACTIVADO. LA RED DEJARÁ DE MODIFICAR LAS CORRIENTES."),
    L("iris", "seria", "El océano tendrá que encontrar un nuevo equilibrio sin ayuda del sistema."),
    L("nara", "serena", "No sabemos cuánto tardará. Pero las comunidades podrán decidir cómo proteger sus hábitats."),
    L("elias", "aliviado", "Por primera vez en mucho tiempo, la decisión no está escondida detrás de una orden antigua."),
])

# ---------------------------------------------------------------- epílogos (modo libre)
Q("e_rutas", "Rutas que vuelven", "side",
  "La red restaurada cambia las rutas de las criaturas. Iris quiere observar cómo se reparten.",
  [("Registrar 30 especies en la ABYSSDEX.", "species>=30"), "Contarle a Iris lo que observaste."],
  rewards=["give:perla:5"], chapter="Epílogo")
Q("e_seguimiento", "Expediciones de seguimiento", "side",
  "La red pequeña necesita ojos en cada región. Nara organiza expediciones de control.",
  [("Registrar 30 especies en la ABYSSDEX.", "species>=30"), "Entregar el informe a Nara."],
  rewards=["give:perla:5"], chapter="Epílogo")
Q("e_natural", "Recuperación natural", "side",
  "Sin la red, las corrientes cambian solas. Aparecen especies en lugares inesperados.",
  [("Registrar 30 especies en la ABYSSDEX.", "species>=30"), "Contarle a Iris dónde aparecieron."],
  rewards=["give:perla:5"], chapter="Epílogo")

D("epilogo_a",
  N("Epílogo: Pelagia se convierte en un centro compartido de investigación. Las comunidades participan en el cuidado de la red."),
  DO("quest:start:e_rutas", "quest:start:e_visitantes"),
  N("Se desbloqueó una misión: observar cómo cambian las rutas de las criaturas."),
  N("Las corrientes de la red vuelven a recorrer los arrecifes, y con ellas llegan especies viajeras."),
  DO("save_prompt"))
D("epilogo_b",
  N("Epílogo: algunas regiones se recuperan lentamente y otras siguen siendo misteriosas."),
  DO("quest:start:e_seguimiento"),
  N("Se desbloquearon expediciones de seguimiento y tareas comunitarias."),
  N("Ruy, el técnico del refugio, coordina ahora las balizas de supervisión desde el Borde azul."),
  DO("save_prompt"))
D("epilogo_c",
  N("Epílogo: las corrientes cambian de manera natural. Algunas rutas se vuelven más difíciles y aparecen especies en lugares inesperados."),
  DO("quest:start:e_natural", "quest:start:e_fenomenos"),
  N("Modo de exploración libre: observa la recuperación natural del océano."),
  N("Las corrientes de la red se apagan; en su lugar aparecen corrientes naturales que nadie puede predecir."),
  DO("save_prompt"))

D("e_entrega_iris",
  IF("quest:e_rutas:active", "a"),
  L("iris", "feliz", "¡Treinta especies! Ya puedo ver un patrón nuevo: se reparten donde la corriente las deja elegir."),
  DO("quest:done:e_natural"), END(),
  LABEL("a"),
  L("iris", "feliz", "¡Treinta especies! Las rutas restauradas ya se notan: hay criaturas del arrecife en el bosque."),
  DO("quest:done:e_rutas"))
D("e_entrega_nara",
  L("nara", "feliz", "Un informe impecable. Lo compartiré con la ciudad y el refugio. Esta red la cuidamos entre todos."),
  DO("quest:done:e_seguimiento"))

D("nara_final",
  IF("quest:e_seguimiento:active & species>=30", "entrega"),
  L("nara", "serena", "Pelagia está más llena que nunca. Gente de la ciudad, del refugio... Así debió ser desde el principio."), END(),
  LABEL("entrega"), CALL("e_entrega_nara"))
D("tomi_final",
  L("tomi", "sonriente", "La estación está más tranquila. Eso significa que pronto alguien va a encontrar otra cosa misteriosa. Ya verás."))
D("iris_final",
  IF("quest:e_rutas:active & species>=30 | quest:e_natural:active & species>=30", "entrega"),
  L("iris", "feliz", "Los registros nuevos muestran cambios interesantes. El océano nunca deja de sorprenderme."), END(),
  LABEL("entrega"), CALL("e_entrega_iris"))
D("mara_final",
  L("mara", "sonriente", "Las luces del bosque ya no se encienden solas. Ahora las encendemos nosotros, cuando hace falta."))
