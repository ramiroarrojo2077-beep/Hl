"""CAPÍTULO 1 — El arrecife que escucha (biblia: «Las balizas del arrecife»)."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

Q("c1_balizas", "El arrecife que escucha", "main",
  "Las balizas del arrecife de Luma están perdiendo sincronización.",
  [
      ("Recuperar los tres módulos de memoria de las balizas de Luma.", "count:modulo_baliza>=3"),
      ("Examinar la compuerta del jardín de coral, al sureste.", "flag:puerta_marcada"),
      "Volver a Pelagia y entregar los módulos a Nara.",
  ], rewards=["flag:c1_completo", "recipe:botiquin"], chapter="Capítulo 1")

D("c1_inicio",
  DO("face:nara:player", "flag:c1_inicio", "quest:start:c1_balizas"),
  N("Nara señala tres puntos en el mapa del arrecife."),
  L("nara", "seria", "Las balizas del arrecife están perdiendo sincronización. Necesito que recuperes sus módulos de memoria."),
  DO("face:tomi:player"),
  L("tomi", "animado", "Yo te acompaño hasta la primera baliza. Esos paneles son viejos: tienen un cierre de presión que no figura en ningún manual."),
  L("tomi", "serio", "Si lo abres mal, el agua entra y el módulo se arruina. Te muestro cómo se hace en la primera; las otras dos son tuyas."),
  DO("face:iris:player"),
  L("iris", "curiosa", "Observa también a las criaturas. Algunas están cambiando sus rutas de nado."),
  CH(None, None, "...", [("¿Es peligroso?", {"goto": "peligro"}), ("¿Qué lo está causando?", {"goto": "causa"})]),
  LABEL("peligro"),
  DO("flag:c1_pregunta_peligro"),
  L("nara", "tranquila", "Todavía no lo sabemos. Por eso vamos paso a paso."),
  L("tomi", "serio", "Por si acaso, lleva esto. Dos cápsulas de oxígeno de reserva: las mías, no se lo digas a nadie."),
  DO("give:capsula_o2:2"),
  GOTO("sigue"),
  LABEL("causa"),
  DO("flag:c1_pregunta_causa"),
  L("nara", "tranquila", "Todavía no lo sabemos. Por eso vamos paso a paso."),
  L("iris", "pensativo", "Una pista: las criaturas se juntan alrededor de las balizas viejas. Como si esperaran algo de ellas."),
  LABEL("sigue"),
  # añadidas: entrega de herramientas que la biblia asigna a este capítulo
  L("tomi", "feliz", "¡Ah! Casi me olvido. Toma: el primer módulo de sonar. Lo armé anoche, en lugar de dormir."),
  DO("item_get:sonar"),
  L("tomi", "normal", "Pulsa *SONAR* para emitir un pulso. Revela objetos escondidos cerca y algunas criaturas que se ocultan."),
  L("nara", "normal", "Y lleva el mapa regional. Desde el menú puedes ver dónde estás y lo que ya exploraste."),
  DO("flag:mapa_regional", "toast:Mapa regional disponible en el menú."),
  L("iris", "feliz", "Si ves conchas o fibras de alga, recógelas. En el banco de trabajo se convierten en cápsulas de oxígeno."),
  DO("follower:tomi", "move_async:iris:DDDDRRRRRRRRUU:0.24", "wait:0.6", "hide:iris", "refresh"))

D("nara_c1",
  L("nara", "tranquila", "Tres balizas: oeste, la pradera del este y el sur, cerca del canal profundo. Ve con calma."))
D("tomi_c1",
  L("tomi", "pensativo", "¿Ya tienes los módulos? Las balizas viejas tienen el panel del lado del canal. Quién las habrá diseñado..."))

for b, lugar in (("a", "oeste"), ("b", "de la pradera"), ("c", "sur")):
    D(f"c1_baliza_{b}",
      IF("flag:c1_tomi_se_va | count:modulo_baliza>=1", "sola"),
      L("tomi", "concentrado", "Mira: primero giras la traba media vuelta, esperas a que salgan las burbujas... y recién ahí tiras."),
      N(f"Tomi libera el cierre de presión de la baliza {lugar}. Un hilo de burbujas escapa del panel."),
      GOTO("abrir"),
      LABEL("sola"),
      N(f"La baliza {lugar} parpadea sin ritmo. Giras la traba, esperas las burbujas y abres el panel con cuidado..."),
      LABEL("abrir"),
      DO("sfx:panel", f"flag:baliza_{b}", "refresh"),
      DO("item_get:modulo_baliza"),
      N("La luz de la baliza se apaga. Unos peces que nadaban alrededor se dispersan, desorientados."))

D("c1_tomi_se_va",
  DO("wait:0.3", "face:tomi:player"),
  L("tomi", "feliz", "¡Primer módulo! ¿Ves? Fácil."),
  L("tomi", "normal", "Ya viste cómo se abre el cierre. Prometí acompañarte hasta la primera: las otras dos son tuyas."),
  L("tomi", "bromeando", "Si te pierdes, sigue las balizas. Y si te quedas sin aire, vuelve a la esclusa. En ese orden no, al revés."),
  DO("emote:tomi:♪", "move_async:tomi:UUUU:0.3", "wait:1.1", "follower_off"))

D("c1_puerta",
  DO("wait:0.4", "shake:2.5:1.0", "sfx:rumble", "flag:c1_puerta", "refresh"),
  N("Un temblor recorre el arrecife. En el jardín de coral, al sureste, algo se abre entre los corales."),
  R("tomi", "sorprendido", "Eso no estaba en el mapa. Ni siquiera aparece en los planos viejos."),
  R("orin", "serio", "Estoy recibiendo una lectura desde el otro lado. La señal tiene el mismo patrón."),
  R("nara", "preocupada", "No entren. Marquen la ubicación y vuelvan. Necesitamos saber qué estamos viendo antes de abrir esa puerta."),
  R("tomi", "serio", "Por una vez, estoy de acuerdo con la directora."),
  DO("flag:puerta_coral_vista"))

D("c1_entrega",
  DO("face:nara:player", "take:modulo_baliza:3"),
  L("nara", "normal", "Los tres módulos. Buen trabajo."),
  L("nara", "pensativa", "Orin los está leyendo... Las tres balizas guardaron lo mismo: la señal, repetida durante años."),
  L("nara", "seria", "Con esto podemos resincronizarlas. Las devolveremos al arrecife esta misma tarde."),
  L("nara", "preocupada", "La compuerta es otra historia. Hasta que no sepamos quién la construyó, nadie entra."),
  DO("quest:done:c1_balizas", "music_map"),
  N("Las balizas de Luma vuelven a latir en sincronía."),
  DO("objective:Hablar otra vez con Nara."))

D("tomi_puerta",
  L("tomi", "pensativo", "Sigo pensando en esa compuerta. Una puerta que no figura en los planos siempre significa trabajo extra."))


# Si le hablas a Tomi mientras te acompaña, recuerda por qué está ahí.
D("follow_tomi",
  IF("quest:c1_balizas:active", "c1"),
  L("tomi", "contento", "Compañero de buceo: tú eliges el camino, yo vigilo tu tanque. Es la regla de la primera inmersión."),
  END(),
  LABEL("c1"),
  L("tomi", "normal", "Hasta la primera baliza voy contigo: el cierre de presión de esos paneles tiene su truco. Después, a orientarte solo."))
