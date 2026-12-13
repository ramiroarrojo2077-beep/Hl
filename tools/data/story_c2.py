"""CAPÍTULO 2 — El bosque sumergido."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

Q("c2_bosque", "El bosque sumergido", "main",
  "Las rutas del bosque de algas están bloqueadas por plantas endurecidas. Alguien vive allí.",
  [
      ("Atravesar el arrecife hacia el este y buscar el refugio del bosque.", "flag:c2_mara"),
      ("Fabricar un cortador de algas en un banco de trabajo.", "item:cortador"),
      ("Despejar el sendero norte del bosque (3 matas endurecidas).", "var:algas_cortadas>=3"),
      ("Investigar lo que hay al final del sendero.", "item:doc_corazon"),
      "Volver con Mara al refugio de las luces verdes.",
      "Regresar a Pelagia y hablar con Elías en el archivo.",
  ], rewards=["recipe:sopa"], chapter="Capítulo 2")

D("c2_inicio",
  DO("face:nara:player", "flag:c2_inicio"),
  L("nara", "normal", "Las balizas vuelven a latir juntas. Orin dice que la señal se calmó... pero no desapareció."),
  L("nara", "pensativa", "Hay algo más. Desde el bosque sumergido, al este del arrecife, llegan lecturas de luces que no deberían estar ahí."),
  L("nara", "seria", "Las rutas del bosque están bloqueadas por algas endurecidas. Ve con cuidado y vuelve si el aire empieza a faltar."),
  DO("chapter:CAPÍTULO 2|El bosque sumergido", "quest:start:c2_bosque"),
  L("nara", "tranquila", "El paso al bosque está al este de Luma, después de la corriente. Ya lo abrí en el registro de rutas."),
  DO("objective:Atravesar el arrecife hacia el este y buscar el refugio del bosque."))

D("nara_c2",
  IF("step:c2_bosque>=5", "elias"),
  L("nara", "tranquila", "No confundas una lectura extraña con una amenaza. Primero observa, registra y compara."), END(),
  LABEL("elias"),
  L("nara", "preocupada", "Elías está en el archivo. No ha dicho una palabra desde la llamada."))

D("c2_bosque_llegada",
  N("Las algas gigantes forman pasillos verdes. Entre los tallos, a lo lejos, parpadean luces verdes."),
  R("tomi", "curioso", "¿Ves esas luces? En los mapas viejos esa zona figura como deshabitada. Raro, ¿no?"))

D("c2_refugio_cerrado",
  N("La puerta de la cápsula está cerrada. Alguien vigila desde el otro lado del cristal."))

D("c2_mara",
  DO("flag:c2_mara", "face:mara:player", "emote:mara:!"),
  N("Junto al refugio de luces verdes, una buceadora te observa con atención."),
  L("mara", "desconfiada", "No te había visto antes. ¿Vienes de Pelagia?"),
  CH(None, None, "...", [("Sí, estoy investigando la señal.", {"goto": "verdad"}), ("Solo estoy explorando.", {"goto": "reserva"})]),
  LABEL("verdad"),
  DO("flag:mara_verdad"),
  L("mara", "seria", "Entonces quizá deberías escuchar esto. Las luces del bosque se encienden cuando la corriente se queda quieta."),
  GOTO("sigue"),
  LABEL("reserva"),
  DO("flag:mara_reserva"),
  L("mara", "desconfiada", "Nadie baja hasta aquí «solo explorando». Pero bueno: escucha igual."),
  L("mara", "seria", "Las luces del bosque se encienden cuando la corriente se queda quieta."),
  LABEL("sigue"),
  L("mara", "pensativa", "Mi abuelo decía que el océano tenía caminos que recordaban a quienes los construyeron."),
  R("iris", "fascinada", "¿Una tradición local? Me encantaría registrar esa historia."),
  L("mara", "sonríe", "Primero ayúdanos a despejar el sendero. Después te cuento lo que quieras."),
  L("mara", "normal", "Soy Mara. El sendero norte lleva semanas cerrado por algas endurecidas: con las manos no se cortan."),
  R("tomi", "animado", "¡Eso es trabajo para un cortador! Te paso los planos. Fibras de alga y algo de chatarra, nada raro."),
  DO("recipe:cortador", "jingle:item", "toast:Receta aprendida: Cortador de algas"),
  L("mara", "normal", "Hay un banco de trabajo en el refugio. Pasa cuando quieras: aquí nadie se queda sin aire."),
  DO("shelter:refugio:10:10", "move_async:mara:UURR:0.24", "wait:0.9", "hide:mara"))

D("c2_mara_refugio",
  L("mara", "normal", "El banco está junto a la entrada. Con un cortador, las matas del sendero norte caen enseguida."),
  L("mara", "seria", "Si sigues las luces verdes llegarás al jardín. Si ves luces blancas, detente y revisa el mapa."))

D("mara_sendero",
  L("mara", "pensativa", "Al final del sendero hay una puerta medio enterrada. Nunca supimos quién la puso ahí."))

D("c2_sendero_libre",
  DO("sfx:discover_small"),
  N("La última mata cae. Una corriente suave vuelve a recorrer el sendero... y, por un instante, las luces del bosque se apagan."),
  R("mara", "sorprendida", "¿Lo viste? Las luces se encendieron todas a la vez. Nunca había pasado con alguien tan cerca."))

D("bosque_puerta_enterrada",
  IF("flag:c3_inicio", "luego"),
  N("Una puerta metálica, medio enterrada en la arena. En el centro, un emblema: un círculo con tres marcas."),
  R("orin", "serio", "Ese emblema... la señal del sonar tenía la misma forma. Tres puntos alrededor de uno."), END(),
  LABEL("luego"),
  N("La puerta enterrada sigue sellada. El emblema brilla débilmente cuando te acercas."))

D("c2_mara_fragmento",
  DO("face:mara:player", "quest:next:c2_bosque"),
  L("mara", "feliz", "¡El sendero está libre! La corriente vuelve a pasar por el jardín. Gracias."),
  L("mara", "normal", "Te prometí una historia, pero creo que esto te interesa más."),
  DO("item_get:fragmento_emblema"),
  L("mara", "seria", "Lo encontramos cerca de una puerta enterrada. Nadie del refugio sabe qué significa."),
  R("elias", "tenso", "¿Dijiste que tiene un círculo con tres marcas?"),
  R("nara", "sorprendida", "Elías... ¿reconoces ese símbolo?"),
  R("elias", "evasivo", "No por radio. Cuando vuelvan, les explicaré."),
  L("mara", "pensativa", "Parece que tu gente también tiene historias que contar."),
  L("mara", "normal", "Puedes volver cuando quieras. Este refugio también es tuyo."),
  DO("objective:Regresar a Pelagia y hablar con Elías en el archivo."))

D("c2_elias_explica",
  DO("face:elias:player"),
  L("elias", "serio", "Viniste por el emblema. Lo sé."),
  L("elias", "pensativo", "Hay lugares que uno reconoce incluso después de muchos años. No siempre es fácil volver."),
  L("elias", "serio", "Ese círculo con tres marcas pertenece a un proyecto antiguo. Detrás de la compuerta del jardín de coral hay una instalación."),
  L("elias", "triste", "No me pidas que lo cuente aquí. Prefiero mostrarlo. Allí todo tendrá más sentido... también para mí."),
  DO("quest:done:c2_bosque", "flag:c3_inicio"),
  L("elias", "normal", "Le avisaré a Nara. Iremos todos: nos vemos frente a la compuerta del jardín de coral."),
  DO("chapter:CAPÍTULO 3|La estación olvidada", "quest:start:c3_estacion"))

D("bosque_atajo_cerrado",
  N("Un pasaje oscuro se abre hacia el este, pero una roca bloquea la salida. Sin luces, nadie se atreve a cruzarlo."))
D("bosque_cartel",
  N("«REFUGIO DE LAS LUCES VERDES. Si las luces están verdes, la corriente es segura. Si están blancas, espera.»"))
D("bosque_farola", N("Una farola de cristal verde. Late al ritmo de la corriente."))
D("bosque_refugio",
  N("Una cápsula-refugio cubierta de algas. Sus luces verdes iluminan el claro."))
D("bosque_poste",
  N("Un poste vacío. Parece pensado para sostener una baliza pequeña."))
D("bosque_valvula",
  N("Una válvula antigua, cubierta de algas. Está trabada; harían falta herramientas."))
