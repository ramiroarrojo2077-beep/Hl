"""PRÓLOGO — Una señal bajo el arrecife (vertical slice).

Fuente: Biblia narrativa, sección 5 (Llegada a Pelagia / Primera señal) y sección 6 (líneas de estación).
Las líneas marcadas como «añadida» son conectores breves que respetan personajes y orden de hechos.
"""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

Q("p_senal", "Una señal bajo el arrecife", "main",
  "Primera temporada de prácticas en la Estación Pelagia.",
  [
      "Hablar con la directora Nara en la sala central.",
      ("Recoger el traje, el tanque y el escáner en el taller.", "item:traje_basico & item:tanque_basico & item:camara", ["flag:equipo_listo"]),
      "Reunirte con Tomi en la esclusa del muelle.",
      "Registrar una criatura del arrecife con el escáner.",
      "Regresar a Pelagia por la esclusa.",
  ], chapter="Prólogo")

# ------------------------------------------------------------ Llegada a Pelagia
D("pro_llegada",
  DO("chapter:PRÓLOGO|Una señal bajo el arrecife", "wait:0.3", "emote:tomi:!", "face:tomi:player"),
  L("tomi", "sonriente", "¡Ey! ¡Por fin llegaste! Pensé que el transporte se había perdido entre las corrientes."),
  DO("emote:player:..."),
  L("tomi", "normal", "Soy Tomi. Me encargo de que el equipo no explote, no se moje por dentro y, con suerte, no desaparezca."),
  L("tomi", "contento", "Ven. La directora Nara quiere conocerte antes de tu primera salida."),
  DO("quest:start:p_senal", "move:tomi:RUUULUUU:0.22", "flag:pro_llegada", "hide:tomi", "refresh"),
  )

D("tomi_espera_nara",
  L("tomi", "bromeando", "La directora está ahí, junto al sonar. Tranqui, sólo muerde los lunes."),
  L("tomi", "feliz", "Es broma. Es la persona más tranquila de toda la estación."))

D("iris_reunion_espera",
  L("iris", "feliz", "¡Hola, hola! Soy Iris. Habla primero con Nara, después te cuento todo sobre la ABYSSDEX."))

D("pro_reunion",
  DO("face:nara:player"),
  L("nara", "amable", "Te damos la bienvenida a Pelagia. Aquí estudiamos la vida del arrecife y las corrientes que lo mantienen sano."),
  L("nara", "seria", "Tu primera tarea será sencilla: acompaña a Tomi, revisa el equipo y observa las criaturas cercanas. No te alejes de las balizas."),
  DO("face:iris:player"),
  L("iris", "entusiasmada", "¡Y si ves una especie que no está en la ABYSSDEX, avísame! Cada observación cuenta."),
  DO("face:tomi:iris"),
  L("tomi", "bromeando", "Traducción: Iris quiere llenar su enciclopedia antes del almuerzo."),
  DO("face:iris:tomi"),
  L("iris", "ofendida divertida", "¡La ciencia no tiene horario de almuerzo!"),
  L("nara", "sonriente", "Ya verás que te acostumbrarás a ellos. Habla con todos antes de salir."),
  # añadida: indica dónde está el equipo (objetivo en pantalla de la biblia)
  DO("face:tomi:player"),
  L("tomi", "normal", "Tu equipo está en el taller, al oeste del pasillo: traje con máscara, tanque y escáner. Te espero en la esclusa."),
  DO("flag:pro_reunion", "quest:next:p_senal", "move_async:iris:DDDDRRRRRRRRUU:0.24", "move:tomi:DDDRDDDLDD:0.22",
     "hide:tomi", "hide:iris", "refresh"),
  )

D("nara_prepara",
  L("nara", "tranquila", "El taller está al oeste del pasillo. Tomi deja todo ordenado... casi siempre."))
D("nara_sal",
  L("nara", "seria", "No confundas una lectura extraña con una amenaza. Primero observa, registra y compara."))
D("tomi_falta_equipo",
  L("tomi", "pensativo", "Te falta equipo. El traje, el tanque y el escáner están en el taller, al oeste."),
  L("tomi", "bromeando", "Puedes bucear sin tanque, claro. Una vez. Muy corto."))
D("pel_esclusa_aun_no",
  N("La esclusa está cerrada. Primero deberías presentarte con la directora."))
D("pel_esclusa_tomi",
  IF("flag:equipo_listo", "ok"),
  L("tomi", "normal", "¡Ey, ey! Sin equipo no se sale. Pasa por el taller primero."),
  END(),
  LABEL("ok"),
  CALL("pro_salida"))

D("tomi_antes_salida",
  L("tomi", "contento", "¿Tanque revisado? ¿Escáner cargado? Perfecto. Si algo empieza a hacer un ruido raro, probablemente sea normal. Probablemente."))

D("pro_salida",
  L("tomi", "contento", "¿Tanque revisado? ¿Escáner cargado? Perfecto. Si algo empieza a hacer un ruido raro, probablemente sea normal. Probablemente."),
  # añadidas: tutorial de supervivencia en la voz de Tomi
  L("tomi", "serio", "Bajo el agua, el oxígeno baja con el tiempo. Mira la barra azul de arriba. Si se vacía, empiezas a perder salud."),
  L("tomi", "normal", "Las columnas de burbujas son respiraderos: quédate encima y recuperas aire. Y la esclusa siempre te trae de vuelta."),
  L("tomi", "feliz", "Para registrar una criatura, acércate y pulsa *A*. Si la cámara la tiene en foco, aparece un icono arriba a la derecha."),
  # por qué Tomi baja contigo (lo pidió el usuario: que el compañero tenga un motivo dicho en voz alta)
  L("tomi", "serio", "Y una regla de Pelagia que no se discute: nadie hace su primera inmersión sin compañero de buceo."),
  L("tomi", "contento", "Hoy el tuyo soy yo. Tú vas delante y eliges el camino; yo voy detrás vigilando tu tanque."),
  CH("tomi", "pensativo", "¿Listo para tu primera inmersión?", [("¡Vamos!", {}), ("Un momento.", {"goto": "espera"})]),
  DO("flag:pro_salida", "quest:next:p_senal", "follower:tomi", "sfx:esclusa", "warp:luma:21:4:down:dive"),
  END(),
  LABEL("espera"),
  L("tomi", "bromeando", "Tomate tu tiempo. Las criaturas no se van a ningún lado. Bueno, algunas sí."))

# ------------------------------------------------------------ Arrecife de Luma
D("pro_tutorial_luma",
  DO("wait:0.4"),
  L("tomi", "feliz", "¡Bienvenido al Arrecife de Luma! Bueno, técnicamente es mi segunda casa."),
  L("tomi", "normal", "Busquemos algo para tu primer registro. Algo pequeño, que no muerda. Idealmente."),
  L("tomi", "bromeando", "Yo te sigo a un par de brazadas. Si me pierdes de vista, no te preocupes: el que se pierde soy yo."))

D("luma_aun_no_volver",
  L("tomi", "bromeando", "¿Ya? ¡Si recién llegamos! Registremos al menos una criatura para Iris, o no nos deja entrar."))

D("pro_senal",
  DO("music_stop", "wait:0.6", "pulse", "pulse", "pulse", "wait:0.3", "emote:tomi:!"),
  L("tomi", "confundido", "¿Escuchaste eso? No venía de mi equipo."),
  R("orin", "alerta", "Pelagia a equipo de campo. Detectamos tres pulsos en el canal profundo. Repito: tres pulsos."),
  L("tomi", "inquieto", "Ese canal está vacío. No hay ninguna baliza registrada allí."),
  R("nara", "seria", "No investiguen todavía. Regresen a la estación."),
  DO("sonar_fx", "pulse", "pulse", "pulse"),
  L("tomi", "mirando el sonar", "Espera... acaba de repetirse."),
  R("orin", "sorprendido", "La señal respondió a nuestro sonar. No es una interferencia."),
  R("nara", "firme", "Regresen. Ahora. Revisaremos los datos en Pelagia."),
  DO("quest:next:p_senal", "music:tension"))

# ------------------------------------------------------------ Regreso a Pelagia
D("pro_regreso",
  DO("fade_out:0.3", "warp:pelagia:13:2:up", "face:nara:player", "fade_in:0.3"),
  L("nara", "seria", "Volvieron los dos. Bien. Orin, ¿qué tenemos?"),
  R("orin", "serio", "Reproduzco los pulsos en el sonar principal... Esperen."),
  DO("pulse", "flag:sonar_simbolo", "sfx:sonar"),
  N("En la pantalla del sonar aparece un símbolo desconocido: *tres círculos rodeando un punto*."),
  R("orin", "sorprendido", "Respuesta recibida desde las profundidades. Es idéntica a nuestros pulsos."),
  L("tomi", "preocupado", "¿Idéntica? Eso no es un eco. Eso lo hace alguien."),
  L("nara", "preocupada", "O algo."),
  L("nara", "seria", "Nadie vuelve a ese canal hasta que entendamos qué es. Descansen. Mañana seguimos."),
  DO("follower_off", "quest:done:p_senal", "music_map", "fade_out:0.6", "warp:pelagia:2:16:up", "fade_in:0.6"),
  N("Fin del prólogo. Tu cama en el dormitorio de Pelagia sirve para descansar y guardar."),
  DO("chapter:CAPÍTULO 1|El arrecife que escucha", "objective:Hablar con Nara en la sala central.", "save_prompt"))

# ------------------------------------------------------------ NPCs del prólogo y de la estación
D("orin_inicio",
  IF("flag:pro_senal", "senal"),
  L("orin", "normal", "...Hola. Orin. Comunicaciones."),
  L("orin", "pensativo", "Si allá abajo escuchas algo raro, no lo ignores. Casi nunca es nada. Casi."),
  END(),
  LABEL("senal"),
  L("orin", "serio", "La señal no es ruido. Tiene pausas, repeticiones y una estructura. Alguien —o algo— está intentando comunicarse."))
D("orin_senal",
  L("orin", "serio", "La señal no es ruido. Tiene pausas, repeticiones y una estructura. Alguien —o algo— está intentando comunicarse."))
D("elias_antes",
  L("elias", "serio", "Hay lugares que uno reconoce incluso después de muchos años. No siempre es fácil volver."))
D("elias_despues",
  L("elias", "sereno", "Gracias por escucharme. No espero que olvides lo que pasó. Solo quiero ayudar a corregirlo."))
D("iris_vacia",
  L("iris", "entusiasmada", "La ABYSSDEX está casi vacía. ¡Eso es fantástico! Significa que tenemos muchísimo por descubrir."))
D("iris_progreso",
  L("iris", "feliz", "¡Cada registro nuevo es un pedacito del mapa de la vida del arrecife!"),
  L("iris", "pensativo", "Si fotografías a la misma especie tres veces, la ABYSSDEX aprende cómo se comporta."))
D("iris_diez",
  L("iris", "sorprendida", "Diez especies registradas. Ya se empieza a notar cómo cada una ocupa su propio espacio en el arrecife."),
  DO("flag:iris_diez"))
D("tomi_generico",
  L("tomi", "normal", "Si fabricas algo en el banco de trabajo, tráeme los planos después. Me encanta ver qué rompiste... digo, qué armaste."))
D("nara_generico",
  L("nara", "tranquila", "Primero observa, registra y compara. El océano siempre deja pistas."))
