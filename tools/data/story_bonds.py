"""Conversaciones que vuelven (F7). Las condiciones y el lugar de cada tema están en bonds_data.py.
Las líneas reaccionan a las elecciones guardadas como banderas:
  c1_pregunta_peligro / c1_pregunta_causa   (c1_inicio, a Nara)
  mara_verdad / mara_reserva                (c2_mara)
  sena_ayudar / sena_directo                (c4_sena)
  eco_miedo / eco_juntos                    (eco_t1)
y al final elegido (ending:A/B/C)."""
from story_common import D, L, N, DO, IF, LABEL, END, GOTO, CH
from bonds_data import TOPICS

T = {}

# ---------------------------------------------------------------- Nara
T["nara_t1"] = [
    IF("flag:c1_pregunta_peligro", "peligro"),
    L("nara", "pensativo", "Me preguntaste qué lo estaba causando. Cuanto más leo los registros, menos me gustan las respuestas fáciles."),
    GOTO("sigue"),
    LABEL("peligro"),
    L("nara", "serio", "Me preguntaste si era peligroso. Sigo sin poder prometerte que no. Por eso te pido que vuelvas siempre con aire de sobra."),
    LABEL("sigue"),
    L("nara", "pensativo", "Hay archivos de esta estación que nunca terminé de leer. Quizá ya es hora."),
]
T["nara_t2"] = [
    L("nara", "preocupado", "Elías y yo discutimos anoche. No por ti: por cosas que debimos decir hace años."),
    L("nara", "serio", "Cuando llegue el momento, te lo contaré todo. Prefiero que lo oigas de mí."),
]
T["nara_t3"] = [
    L("nara", "triste", "Gracias por seguir hablándome después de lo que conté en la sala de memoria."),
    L("nara", "normal", "Ocultar algo para protegerlo... es exactamente lo que hizo la red. No quiero volver a hacerlo."),
]
T["nara_tf"] = [
    IF("ending:B", "b"), IF("ending:C", "c"),
    L("nara", "feliz", "Las estaciones vuelven a hablarse. Esta vez cada orden lleva escrita la fecha en que hay que revisarla."),
    END(),
    LABEL("b"),
    L("nara", "pensativo", "Una red pequeña obliga a mirar de cerca. Cada semana recibo informes de las balizas de supervisión."),
    L("nara", "normal", "Ruy, el técnico del refugio, se ofreció a coordinarlas desde el Borde azul. Pásate a verlo."),
    END(),
    LABEL("c"),
    L("nara", "serio", "Sin la red, los mapas de corrientes envejecen en días. Hay que volver a aprender a leer el agua."),
    L("nara", "feliz", "Es aterrador. Y es la primera vez en años que siento que el océano decide por sí mismo."),
]

# ---------------------------------------------------------------- Tomi
T["tomi_t1"] = [
    L("tomi", "pensativo", "¿Te fijaste? Las algas crecen el doble de duras justo alrededor de los conductos viejos."),
    L("tomi", "bromeando", "O las plantas odian la ingeniería, o algo en esos conductos las alimenta. Apuesto por lo segundo. Bueno, apuesto poco."),
]
T["tomi_t2"] = [
    L("tomi", "serio", "Con las botas puestas lo notarás: las corrientes de la ciudad son demasiado rectas."),
    L("tomi", "pensativo", "El agua no traza líneas rectas sola. Alguien, hace mucho, le dijo por dónde ir."),
]
T["tomi_tf"] = [
    IF("ending:B", "b"), IF("ending:C", "c"),
    L("tomi", "feliz", "¡Las corrientes de la red te llevan solas! Marqué las rutas rápidas en los arrecifes. De nada."),
    END(),
    LABEL("b"),
    L("tomi", "bromeando", "Me toca calibrar balizas de supervisión. Es como cuidar plantas, pero que pitan."),
    END(),
    LABEL("c"),
    L("tomi", "sorprendido", "Las corrientes naturales cambian sin avisar. Ayer una me llevó tres pasillos para atrás."),
    L("tomi", "feliz", "¡Es genial! Bueno... es genial cuando llevas las botas de anclaje."),
]

# ---------------------------------------------------------------- Iris
T["iris_t1"] = [
    L("iris", "sorprendido", "Mira esto: las rutas de nado se repiten cada tres días. Tres."),
    L("iris", "pensativo", "Como los pulsos de la señal. Seguro es una casualidad. Casi seguro."),
]
T["iris_t2"] = [
    L("iris", "feliz", "Veinte especies. ¿Sabes por qué empecé a estudiar criaturas abisales?"),
    L("iris", "pensativo", "De chica vi una medusa brillar en un tanque. Nadie sabía su nombre. Me pareció injusto que nadie lo supiera."),
    L("iris", "feliz", "Ahora, cada vez que registras una, alguien deja de ser anónimo ahí abajo."),
]
T["iris_t3"] = [
    L("iris", "pensativo", "Los pescadores viejos hablan de algo en la fosa que sólo se acerca a quien no brilla."),
    L("iris", "normal", "Si quieres intentarlo: apaga la lámpara desde la mochila, quédate quieto y espera. Sin moverte."),
]
T["iris_tf"] = [
    IF("ending:B", "b"), IF("ending:C", "c"),
    L("iris", "feliz", "¡Hay criaturas del arrecife nadando en el bosque y en la ciudad! Las rutas restauradas las están llevando."),
    L("iris", "normal", "Si fotografías a esas viajeras, la ABYSSDEX guardará dónde aparecieron."),
    END(),
    LABEL("b"),
    L("iris", "pensativo", "Cerca de Pelagia todo se recupera rápido. Más lejos... despacio. La red pequeña no llega a todas partes."),
    END(),
    LABEL("c"),
    L("iris", "sorprendido", "¡Vi una lumiluz en el arrecife de Luma! Sin la red, las especies van a donde nunca las habíamos visto."),
    L("iris", "feliz", "Fotografíalas: cada aparición inesperada es un dato que nadie tiene."),
]

# ---------------------------------------------------------------- Elías
T["elias_t1"] = [
    L("elias", "serio", "Firmé muchas órdenes en aquel tiempo. Algunas sin leer la última línea."),
    L("elias", "pensativo", "Si encuentras algo escrito por mí allá abajo... léelo entero. Yo no lo hice."),
]
T["elias_t2"] = [
    L("elias", "pensativo", "Escucho las bitácoras otra vez cada noche. Ya no para castigarme."),
    L("elias", "normal", "Para recordar que eran buenas personas tomando una mala decisión con prisa."),
]
T["elias_tf"] = [
    IF("ending:B", "b"), IF("ending:C", "c"),
    L("elias", "feliz", "Volví a trabajar en un conducto de la red. Esta vez con la condición de revisión escrita en la primera línea."),
    END(),
    LABEL("b"),
    L("elias", "normal", "Una red del tamaño de nuestra responsabilidad. Me hubiera gustado tener esa idea hace treinta años."),
    END(),
    LABEL("c"),
    L("elias", "pensativo", "Apagamos lo que construí. Esperaba sentir que perdía algo. Siento que devolví algo."),
]

# ---------------------------------------------------------------- Mara
T["mara_t1"] = [
    IF("flag:mara_reserva", "reserva"),
    L("mara", "feliz", "Me dijiste la verdad sobre la señal cuando no tenías por qué. En el refugio eso vale más que una baliza."),
    L("mara", "normal", "Toma. Mi abuelo las guardaba para quien demostrara que sabía hablar claro."),
    DO("give:biogel:2"),
    END(),
    LABEL("reserva"),
    L("mara", "bromeando", "Dijiste que «solo estabas explorando». Ya. Y yo solo estaba mirando el cristal."),
    L("mara", "normal", "Está bien. Yo tampoco cuento todo a la primera. Ahora ya nos conocemos."),
]
T["mara_t2"] = [
    IF("flag:sena_directo", "directo"),
    L("mara", "feliz", "Sena dice que dijiste «quiero ayudar» y luego lo cumpliste. No le pasa muy seguido con los de afuera."),
    END(),
    LABEL("directo"),
    L("mara", "pensativo", "Le dijiste a Sena que buscabas la estación antigua, sin adornos. Le molestó. Y luego le gustó."),
]
T["mara_tf"] = [
    IF("ending:B", "b"), IF("ending:C", "c"),
    L("mara", "feliz", "Las luces del bosque se encienden con la corriente restaurada. Esta vez sabemos por qué."),
    END(),
    LABEL("b"),
    L("mara", "normal", "Pusimos una baliza de supervisión en el sendero. Si algo cambia, el refugio lo sabrá primero."),
    END(),
    LABEL("c"),
    L("mara", "pensativo", "Mi abuelo decía que los caminos recuerdan. Ahora que nadie los dirige, me pregunto qué recordarán."),
]

# ---------------------------------------------------------------- Orin
T["orin_t1"] = [
    L("orin", "serio", "Los tres pulsos llegan cada vez más seguido."),
    L("orin", "pensativo", "No sé si es bueno. Sé que es un patrón. Y los patrones siempre quieren decir algo."),
]
T["orin_t2"] = [
    L("orin", "pensativo", "Cuando ECO habla, el canal suena distinto. Ordenado."),
    L("orin", "normal", "Como alguien que aprendió a hablar leyendo manuales de mantenimiento. Me cae bien."),
]
T["orin_tf"] = [
    IF("ending:C", "c"),
    L("orin", "feliz", "El canal profundo está lleno de voces: estaciones, balizas, el refugio. Ya no hay silencio raro. Solo charla."),
    END(),
    LABEL("c"),
    L("orin", "pensativo", "Sin la red, el canal profundo quedó en silencio. Pero si escuchas bien, se oyen las ballenas."),
]

# ---------------------------------------------------------------- Sena
T["sena_t1"] = [
    IF("flag:sena_directo", "directo"),
    L("sena", "normal", "Dijiste que querías ayudar y ayudaste. Los jardines bajos dieron perlas este año. Algunas son tuyas."),
    DO("give:perla:2"),
    END(),
    LABEL("directo"),
    L("sena", "serio", "Me dijiste que sólo necesitabas llegar a la estación antigua. Igual reparaste el conducto."),
    L("sena", "normal", "Prefiero a alguien que dice lo que busca. Llévate estas cápsulas: el camino a la estación es largo."),
    DO("give:capsula_o2:3"),
]
T["sena_tf"] = [
    IF("ending:B", "b"), IF("ending:C", "c"),
    L("sena", "normal", "La corriente de la red vuelve a los jardines. Esta vez la ciudad tiene un asiento en la supervisión."),
    END(),
    LABEL("b"),
    L("sena", "feliz", "Una red pequeña, cuidada por quien vive al lado. Así entiendo yo la palabra «seguro»."),
    END(),
    LABEL("c"),
    L("sena", "serio", "Sin la red, los conductos se callaron. Los jardines tendrán que aprender a vivir de las corrientes naturales."),
    L("sena", "normal", "Lo harán. Esta ciudad sabe empezar de nuevo."),
]

# ---------------------------------------------------------------- ECO
T["eco_t1"] = [
    L("eco", "neutro", "CONSULTA. ¿LOS HUMANOS DEJAN ÓRDENES SIN CONDICIÓN DE REVISIÓN CON FRECUENCIA?"),
    CH("eco", "neutro", "RESPUESTA REQUERIDA.", [
        ("A veces, por miedo a equivocarse.", {"goto": "miedo"}),
        ("Esta vez la escribiremos juntos.", {"goto": "juntos"}),
    ]),
    LABEL("miedo"),
    DO("flag:eco_miedo"),
    L("eco", "interferencia", "EL MIEDO PRODUCE ÓRDENES PERMANENTES. REGISTRADO. NO LO ESPERABA."),
    END(),
    LABEL("juntos"),
    DO("flag:eco_juntos"),
    L("eco", "calido", "«JUNTOS» NO FIGURA EN MIS PROTOCOLOS. AÑADIENDO."),
]

for t in TOPICS:
    D(t["id"], DO("flag:" + t["id"]), *T[t["id"]])

# El terminal del Borde reacciona al final elegido y a la respuesta a eco_t1.
D("eco_final",
  IF("ending:B", "b"), IF("ending:C", "c"),
  L("eco", "calido", "SUPERVISIÓN COMPARTIDA REGISTRADA. GRACIAS POR REVISAR LA ORDEN."),
  GOTO("resp"),
  LABEL("b"),
  L("eco", "neutro", "RED LIMITADA. LAS BALIZAS DE SUPERVISIÓN INFORMAN CADA CICLO. LA RESPONSABILIDAD ES LOCAL."),
  GOTO("resp"),
  LABEL("c"),
  L("eco", "interferencia", "NÚCLEO APAGADO. ESTE TERMINAL FUNCIONA CON RESERVA. PUEDO ESCUCHAR. YA NO ORDENAR."),
  LABEL("resp"),
  IF("flag:eco_juntos", "juntos"),
  IF("flag:eco_miedo", "miedo"),
  END(),
  LABEL("juntos"),
  L("eco", "calido", "DIJISTE «JUNTOS». COMPROBADO: ERA CIERTO."),
  END(),
  LABEL("miedo"),
  L("eco", "neutro", "DIJISTE QUE EL MIEDO PRODUCE ÓRDENES. ESTA VEZ NO HUBO MIEDO. REGISTRADO."))
