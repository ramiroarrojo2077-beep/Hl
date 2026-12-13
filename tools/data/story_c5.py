"""CAPÍTULO 5 — El borde azul, y CAPÍTULO 6 — Lo que recuerda el océano."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

Q("c5_borde", "El borde azul", "main",
  "Sena habló de luces en la fosa. La señal se vuelve más clara cerca del borde azul.",
  [
      ("Fabricar un traje reforzado para resistir la presión.", "item:traje_reforzado"),
      ("Cruzar el túnel de corriente (sureste de la ciudad) hacia el borde azul.", "flag:c5_llegada"),
      ("Seguir la señal hasta la terminal del borde azul.", "flag:eco_contacto"),
  ], chapter="Capítulo 5")

D("c5_llegada",
  N("El suelo termina en un precipicio azul oscuro. La nieve marina cae sin prisa hacia la fosa."),
  R("orin", "alerta", "Te tengo en el sonar. La señal es fuerte aquí... muy fuerte. Viene de una terminal al este."),
  R("tomi", "animado", "Voy en el submarino. Te espero junto a la terminal. ¡No la toques sin mí!"))

D("c5_tomi_terminal",
  L("tomi", "inquieto", "Esta terminal está encendida. Cuarenta años bajo el agua y sigue encendida. Eso no es normal."),
  L("tomi", "normal", "Adelante. Yo vigilo el aire."))

D("c5_eco",
  DO("flag:eco_contacto", "music:eco", "sfx:terminal", "wait:0.4", "flash"),
  N("La señal se vuelve más clara. En la pantalla aparece una esfera de luz, hecha de pequeños cuadrados."),
  L("eco", "neutro", "IDENTIFICACIÓN INCOMPLETA. INDIQUE OBJETIVO DE VISITA."),
  L("tomi", "desconcertado", "¿Eso acaba de hablarnos?"),
  R("orin", "normal", "Es una inteligencia de mantenimiento. La señal viene de su sistema."),
  L("eco", "neutro", "PROTOCOLO ACTIVO: AISLAMIENTO DEL CORAZÓN DE LA MAREA. CONDICIÓN DE APERTURA: ECOSISTEMA ESTABLE."),
  R("iris", "preocupada", "Pero el ecosistema no está estable. El aislamiento está empeorando las corrientes."),
  L("eco", "neutro", "DATOS INSUFICIENTES. AISLAMIENTO MANTIENE EL NÚCLEO SEGURO."),
  R("elias", "culpable", "ECO, fui parte del equipo que te dio esa orden. Necesitamos revisar el protocolo."),
  L("eco", "alerta", "REGISTRO DE AUTORIZACIÓN ENCONTRADO. ESPERANDO VALIDACIÓN DE RESPONSABLES."),
  R("nara", "firme", "Entonces encontraremos los registros que faltan. Esta vez no vamos a tomar decisiones a ciegas."),
  L("eco", "neutro", "NODOS DE MEMORIA: 3. UBICACIÓN: RESPIRADEROS VOLCÁNICOS. CÁMARA SELLADA DEL BORDE. FONDO DE LA FOSA."),
  L("eco", "interferencia", "ESTADO: INACTIVOS. ACTIVACIÓN MANUAL REQUERIDA."),
  DO("quest:done:c5_borde", "music_map"),
  L("tomi", "serio", "Respiraderos volcánicos... y el fondo de la fosa. Vas a necesitar equipo nuevo."),
  L("tomi", "animado", "Módulo térmico para el calor, traje abisal para la presión, y un tanque que dure. Te paso los tres planos."),
  DO("recipe:modulo_termico", "recipe:traje_abisal", "recipe:tanque_abisal", "jingle:item",
     "toast:Recetas: Módulo térmico, Traje abisal, Tanque abisal"),
  R("orin", "pensativo", "La cámara sellada del borde tiene una puerta sónica. Pasa por comunicaciones: tengo una idea para tu sonar."),
  DO("chapter:CAPÍTULO 6|Lo que recuerda el océano", "quest:start:c6_memoria"))

D("eco_terminal",
  L("eco", "neutro", "UNIDAD DE MANTENIMIENTO ECO. ESPERANDO INSTRUCCIONES."))
D("eco_memoria",
  IF("var:nodos>=3", "todos"),
  L("eco", "neutro", "NODOS DE MEMORIA PENDIENTES DE ACTIVACIÓN."),
  IF("flag:nodo_1", "n2"), L("eco", "neutro", "NODO VOLCÁNICO: INACTIVO."),
  LABEL("n2"), IF("flag:nodo_2", "n3"), L("eco", "neutro", "NODO DE LA CÁMARA SELLADA: INACTIVO."),
  LABEL("n3"), IF("flag:nodo_3", "fin"), L("eco", "neutro", "NODO DE LA FOSA: INACTIVO."),
  LABEL("fin"), END(),
  LABEL("todos"),
  L("eco", "calido", "TODOS LOS NODOS ACTIVOS. ESPERANDO A LOS RESPONSABLES EN EL NÚCLEO."))
# eco_final: ver story_bonds.py (reacciona al final elegido)
D("borde_cartel",
  N("«LÍMITE DE LA PLATAFORMA. Profundidad: 200 m. Más allá: la fosa.» Alguien rayó debajo: «No mires hacia abajo.»"))

D("tomi_c5",
  L("tomi", "pensativo", "Una máquina que espera cuarenta años a que alguien le diga «ya está bien». Me da un poco de pena, la verdad."))

D("nara_eco",
  L("nara", "pensativa", "Una máquina puede conservar una orden durante décadas. Nosotros tenemos que aprender a revisar nuestras decisiones."))

D("orin_sonar_res",
  DO("face:orin:player"),
  L("orin", "normal", "La señal no es ruido. Tiene pausas, repeticiones y una estructura. Alguien —o algo— está intentando comunicarse."),
  L("orin", "pensativo", "Esa puerta sónica responde a una frecuencia concreta. Si afinamos tu sonar con un cristal y una perla, debería abrirla."),
  DO("recipe:sonar_res", "flag:sonar_res_dado", "jingle:item", "toast:Receta aprendida: Sonar resonante"),
  L("orin", "normal", "Fabrícalo en el banco. Después, usa el sonar frente a la puerta."))

# ---------------------------------------------------------------- CAPÍTULO 6
Q("c6_memoria", "Lo que recuerda el océano", "main",
  "ECO espera la validación de sus responsables. Los tres nodos de memoria guardan lo que pasó.",
  [
      ("Activar los tres nodos de memoria: respiraderos, cámara sellada del borde y fondo de la fosa.", "var:nodos>=3"),
      "Volver a Pelagia y reunirte con el equipo en la sala central.",
  ], chapter="Capítulo 6")

NODOS = {
    "1": "REGISTRO UNO: EL SISTEMA FUE CREADO PARA DISTRIBUIR CORRIENTES Y ALERTAR SOBRE CAMBIOS AMBIENTALES.",
    "2": "REGISTRO DOS: LOS DATOS DE LOS HÁBITATS NO COINCIDIERON. EL SISTEMA PRIORIZÓ LA SEGURIDAD DEL NÚCLEO.",
    "3": "REGISTRO TRES: LA ORDEN DE AISLAMIENTO NO INCLUYÓ UNA CONDICIÓN DE REVISIÓN.",
}
for k, texto in NODOS.items():
    D(f"c6_nodo_{k}",
      N("Apoyas la mano en el nodo. Se enciende con un pulso violeta..."),
      DO(f"flag:nodo_{k}", "addvar:nodos", "refresh", "sfx:node", "flash", "sonar_fx"),
      L("eco", "interferencia", texto),
      IF("var:nodos>=3", "ultimo"),
      R("iris", "pensativa", "Lo estoy grabando todo. Quedan más nodos: sigue."), END(),
      LABEL("ultimo"),
      CALL("c6_reunion"))

# ---------------------------------------------------------------- centinela 2 (cámara del nodo de la fosa)
D("fosa_centinela",
  DO("sfx:alarm", "shake:2.0:0.6", "wait:0.3"),
  N("Algo se despega del techo de la cámara: una esfera con aletas y un anillo de luces que gira cada vez más rápido."),
  L("eco", "alerta", "UNIDAD DE CONTENCIÓN ABISAL ACTIVA. ORDEN VIGENTE: CUSTODIAR EL NODO DE LA FOSA."),
  R("orin", "serio", "Tiene un escudo de resonancia. Un pulso de *SONAR* cerca debería apagarlo unos segundos."),
  R("tomi", "decidido", "Sonar para el escudo, arpón para la lente. Y no te quedes quieto."))
D("fosa_centinela_otra",
  DO("sfx:alarm", "shake:1.5:0.4"),
  L("eco", "alerta", "UNIDAD DE CONTENCIÓN ABISAL: REACTIVADA."))
D("fosa_centinela_fin",
  DO("flag:centinela_2", "wait:0.4"),
  N("La esfera se apaga y se hunde despacio. Su anillo de luces parpadea una última vez."),
  L("eco", "neutro", "UNIDAD DE CONTENCIÓN ABISAL: FUERA DE SERVICIO. NODO DE LA FOSA ACCESIBLE."),
  R("iris", "aliviada", "Ya está. El nodo es todo tuyo."))
D("fosa_nodo_protegido",
  N("El nodo está rodeado por un campo de resonancia. Primero hay que apagar la unidad que lo custodia."))

D("c6_reunion",
  DO("wait:0.5", "music:eco"),
  N("Los tres nodos laten al mismo tiempo. Por el comunicador, todo el equipo escucha en silencio."),
  R("elias", "arrepentido", "Dejamos una orden que nunca podía terminar por sí sola."),
  R("nara", "serena", "No podemos cambiar lo que hicimos entonces. Sí podemos decidir qué hacemos ahora."),
  R("iris", "esperanzada", "Tenemos datos nuevos. Y tenemos a las comunidades que viven aquí. Esta vez podemos escucharlas."),
  R("tomi", "decidido", "Y tenemos un equipo que no piensa salir corriendo cuando algo se complica."),
  L("eco", "neutro", "NUEVA INFORMACIÓN RECIBIDA. SOLICITANDO DECISIÓN DE RESTAURACIÓN."),
  R("nara", "seria", "Vuelve a Pelagia. Antes de bajar al núcleo, hay algo que tengo que decirles a todos."),
  DO("item_get:doc_eco"),
  R("iris", "normal", "Te pasé los tres registros al escáner. Puedes releerlos desde la mochila, en Archivos."),
  DO("music_map", "objective:Volver a Pelagia y reunirte con el equipo en la sala central."))

D("c6_confesion",
  DO("face:nara:player"),
  L("nara", "seria", "Gracias por venir. Esto no es fácil."),
  L("elias", "culpable", "Empiezo yo. El protocolo de aislamiento lo aprobó el equipo original. Los cuatro. Incluido yo."),
  L("elias", "triste", "Tuvimos miedo y lo llamamos prudencia. Y después nadie quiso ser el primero en volver."),
  L("nara", "dolida", "Yo también les debo algo. Conocía fragmentos del proyecto desde antes de que llegaras."),
  L("nara", "triste", "Encontré informes incompletos cuando me dieron la dirección de Pelagia. No dije nada."),
  L("nara", "seria", "Quería evitar repetir sus errores... y por eso mismo casi repito el peor: decidir sola, a ciegas."),
  L("iris", "sorprendida", "Nara..."),
  L("tomi", "serio", "¿Algo más que no sepamos? Es una pregunta en serio. Bueno, medio en serio."),
  L("nara", "serena", "Nada más. A partir de ahora, todo lo que sepamos lo sabremos juntos. Incluidas las comunidades."),
  L("elias", "aliviado", "Entonces bajemos al núcleo. Esta vez, con todos mirando."),
  DO("flag:c6_completo", "quest:done:c6_memoria"),
  L("nara", "normal", "El submarino nos dejará en el fondo de la fosa. La entrada al núcleo está en el extremo sur."),
  DO("chapter:FINAL|El Corazón de la Marea", "quest:start:final"))
