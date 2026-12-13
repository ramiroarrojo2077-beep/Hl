"""Mensajes de sistema y descripciones de objetos del mundo (no forman parte del guion de la biblia)."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL

D("sys_bloqueado", N("No se puede pasar por aquí todavía."))
D("sys_presion", N("El traje cruje con la presión. Para bajar a {_req_lugar} necesitas el *{_req}* (presión {_req_n}); tu traje aguanta {_req_h}. {_req_como}"))
D("sys_oscuro", N("{_req_lugar} está completamente a oscuras. Sin una *lámpara de profundidad* sería imposible orientarse. {_req_como}"))
D("sys_temperatura", N("El agua de {_req_lugar} está demasiado caliente. Hace falta un *módulo térmico* para soportarla. {_req_como}"))
D("sys_alga", N("Un muro de algas endurecidas bloquea el paso. Parecen duras como cuerda vieja."),
  IF("recipe:cortador", "pista"), END(), LABEL("pista"), N("Con un *cortador de algas* podrías abrirte camino."))
D("sys_puerta_sonica", N("Una compuerta lisa, sin manija. Vibra levemente cuando el sonar pasa cerca."))
D("sys_puerta_sonica_res", N("La compuerta vibra en una frecuencia exacta. Usá el *sonar de resonancia* cerca de ella."))
D("sys_lava", N("Roca fundida. Ni se te ocurra."))
D("sys_cofre_vacio", N("El cofre está vacío."))
D("sys_desmayo",
  N("Despiertas en el refugio. Alguien te trajo de vuelta a tiempo."),
  IF("var:materiales_perdidos>0", "perdidos"), END(),
  LABEL("perdidos"), N("En el camino perdiste algunos materiales ({n})."))

# ------------------------------------------------------------ Pelagia: objetos
D("pel_radio",
  IF("flag:pro_senal", "senal"),
  N("La radio de largo alcance emite un siseo suave. Una luz verde indica canal libre."), END(),
  LABEL("senal"), N("La radio repite en bucle tres pulsos grabados. Orin dejó una nota: «NO BORRAR»."))
D("pel_sonar", N("El sonar principal dibuja el contorno del arrecife en verde. Todo parece tranquilo."))
D("pel_sonar_simbolo",
  N("En una esquina de la pantalla sigue el símbolo: *tres círculos rodeando un punto*."),
  IF("quest:c2_bosque:done", "emblema"), END(),
  LABEL("emblema"), N("Es el mismo diseño que el fragmento del emblema que te dio Mara."))
D("pel_acuario",
  N("Un acuario con corales jóvenes. Una placa dice: «Vivero de Pelagia — No golpear el vidrio (esto va para ti, Tomi)»."))
D("pel_mesa",
  IF("flag:c1_inicio", "balizas"),
  N("Un mapa del sector extendido sobre la mesa. El arrecife de Luma está marcado con tinta azul."), END(),
  LABEL("balizas"),
  N("El mapa muestra las tres balizas del arrecife: oeste, la pradera del este y el sur, cerca del canal profundo."))
D("pel_compu_iris",
  N("La computadora de Iris muestra la ABYSSDEX: «Especies registradas en este sector: muy pocas. ¡AÚN!»."))
D("pel_compu_archivo",
  IF("flag:c6_completo", "luego"),
  N("Archivos de mantenimiento ordenados por fecha. Las carpetas más viejas están protegidas con contraseña."), END(),
  LABEL("luego"), N("Elías desbloqueó las carpetas viejas. Hay planos de estaciones que ya no existen."))
D("pel_estante_lab", N("Frascos con muestras de arena, conchas y una taza que dice «La ciencia no tiene horario de almuerzo»."))
D("pel_estante_archivo", N("Carpetas de papel envejecido. En el lomo de una se lee: «Red de hábitats — Fase 1»."))
D("pel_placa", N("ESTACIÓN PELAGIA — Investigación del arrecife y sus corrientes. «Observar, registrar, comparar.»"))
D("pel_sub",
  IF("item:radiobaliza", "ruta"),
  N("El minisubmarino de la estación. Huele a aceite y a café."), END(),
  LABEL("ruta"),
  CH(None, None, "El minisubmarino de la estación. ¿Adónde quieres ir?", [
      ("Arrecife de Luma", {"goto": "luma"}),
      ("Refugio del bosque", {"goto": "bosque", "if": "flag:c2_mara"}),
      ("Estación olvidada", {"goto": "olvidada", "if": "flag:c3_llegada"}),
      ("Ciudad de las corrientes", {"goto": "ciudad", "if": "flag:c4_llegada"}),
      ("Borde azul", {"goto": "borde", "if": "flag:c5_llegada"}),
      ("Quedarme", {"end": True})]),
  LABEL("luma"), DO("sfx:door", "warp:luma:21:4:down:dive"), END(),
  LABEL("bosque"), DO("sfx:door", "warp:bosque:10:6:down:dive"), END(),
  LABEL("olvidada"), DO("sfx:door", "warp:olvidada:12:24:up:dive"), END(),
  LABEL("ciudad"), DO("sfx:door", "warp:ciudad:2:20:right:dive"), END(),
  LABEL("borde"), DO("sfx:door", "warp:borde:2:6:right:dive"), END())
D("sub_llamar",
  IF("map:pelagia | map:refugio", "casa"),
  IF("map:nucleo", "nucleo"),
  CH(None, None, "La radiobaliza parpadea. ¿Llamar al minisubmarino y volver a Pelagia?", [
      ("Volver", {}), ("Ahora no", {"end": True})]),
  DO("sfx:sonar", "wait:0.6", "sfx:door", "warp:pelagia:11:13:down:dive"),
  N("El minisubmarino te deja en el muelle de la estación."), END(),
  LABEL("casa"), N("Ya estás bajo techo. La radiobaliza no tiene nada que hacer aquí."), END(),
  LABEL("nucleo"), N("La radiobaliza solo emite estática. Aquí abajo, la señal no llega."))
D("pel_banco",
  N("Banco de trabajo. Puedes fabricar objetos con los materiales que recolectes."),
  DO("craft"))
D("pel_cama",
  CH(None, None, "Tu cama en Pelagia. ¿Descansar? (recupera todo y guarda)", [("Descansar", {}), ("Ahora no", {"end": True})]),
  DO("shelter:pelagia:2:16", "rest"))

# ------------------------------------------------------------ Luma: objetos
D("luma_cartel", N("ARRECIFE DE LUMA — Zona de prácticas de Pelagia. No pasar del canal profundo. Respetar a las tortugas."))
D("luma_baliza",
  IF("flag:c1_completo", "ok"),
  N("Una baliza antigua del arrecife. Su luz parpadea sin ritmo."), END(),
  LABEL("ok"), N("La baliza late en sincronía con las demás. Las criaturas nadan tranquilas a su alrededor."))
D("luma_coral_cerrado", N("Una formación de coral con forma de arco. Algo metálico brilla debajo, pero está cubierto."))
D("luma_coral_no_entrar",
  N("La compuerta está abierta. Del otro lado, un pasaje metálico desciende hacia la oscuridad."),
  IF("flag:puerta_marcada", "ya"),
  DO("flag:puerta_marcada", "sfx:mark"),
  N("Marcas la ubicación en tu mapa. Nara pidió no entrar todavía."), END(),
  LABEL("ya"), N("Nara pidió no entrar todavía."))
D("luma_coral_entrar",
  N("La compuerta conduce a un pasaje oscuro."),
  DO("sfx:door", "warp:olvidada:12:25:up:cave"))
D("luma_bosque_cerrado",
  R("nara", "seria", "No te alejes de las balizas. El bosque de algas queda fuera de la zona de prácticas."))

# ------------------------------------------------------------ Refugio: objetos
D("ref_banco", N("El banco de trabajo del refugio. Mara dice que puedes usarlo."), DO("craft"))
D("ref_estante", N("Frascos de semillas, cuerdas de fibra y una colección de conchas pintadas."))
D("ref_acuario", N("Un tanque con algas luminosas. Brillan más fuerte cuando nadie las mira."))
D("ref_radio", N("Una radio armada con piezas de tres radios distintas. Funciona sorprendentemente bien."))
D("ref_cartel", N("REFUGIO DE LAS LUCES VERDES — «Si ves luces verdes, estás en casa.»"))
D("ref_semillero", N("El semillero de Abel. Los corales jóvenes crecen derechos ahora que el agua corre."))
D("ref_cama",
  CH(None, None, "Una hamaca del refugio. ¿Descansar? (recupera todo y guarda)", [("Descansar", {}), ("Ahora no", {"end": True})]),
  DO("shelter:refugio:2:5", "rest"))
