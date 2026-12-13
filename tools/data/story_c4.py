"""CAPÍTULO 4 — La ciudad de las corrientes."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

Q("c4_ciudad", "La ciudad de las corrientes", "main",
  "El registro menciona un nodo de distribución en una ciudad construida sobre los conductos, más allá de las cuevas.",
  [
      ("Fabricar una lámpara de profundidad para cruzar las cuevas oscuras.", "item:lampara"),
      ("Atravesar las cuevas de cristal hacia el este.", "flag:c4_llegada"),
      ("Encontrar a Mara en la ciudad.", "flag:c4_sena"),
      ("Fabricar una pieza de conducto (banco de trabajo).", "item:pieza_conducto | flag:conducto_reparado"),
      ("Reparar el conducto dañado, al este de la plaza.", "flag:conducto_reparado"),
      "Hablar con la guardiana Sena en su casa, al norte de la plaza.",
  ], rewards=["recipe:pieza_conducto"], chapter="Capítulo 4")

D("c4_cuevas",
  N("La lámpara ilumina paredes de cristal. Cada paso devuelve un eco largo."),
  R("orin", "pensativo", "Tu señal llega entrecortada. Las cuevas rebotan el sonar... sigue hacia el este."))

D("c4_llegada",
  N("Columnas antiguas, jardines cerrados y túneles por donde corre el agua. Aquí vive gente."),
  N("Los habitantes se detienen al verte pasar. Nadie saluda."),
  R("iris", "fascinada", "¡Una comunidad entera! ¿Cuánto tiempo llevarán aquí abajo?"),
  R("nara", "seria", "Ve despacio. Somos visitantes."))

D("c4_sena",
  DO("flag:c4_sena"),
  N("Un grupo de habitantes bloquea el acceso a un conducto dañado. Mara se adelanta."),
  L("mara", "normal", "Llegaste. Ven, quiero presentarte a alguien."),
  L("sena", "firme", "No necesitamos más investigadores prometiendo soluciones."),
  L("mara", "decidida", "Esta persona nos ayudó cuando nadie más vino."),
  CH(None, None, "...", [("Quiero ayudar.", {"goto": "ayudar"}), ("Necesito llegar a la estación antigua.", {"goto": "directo"})]),
  LABEL("ayudar"),
  DO("flag:sena_ayudar"),
  L("sena", "seria", "Todos dicen eso. Repara el conducto y veremos si es cierto."),
  GOTO("sigue"),
  LABEL("directo"),
  DO("flag:sena_directo"),
  L("sena", "seria", "Al menos eres honesto. Las dos cosas pueden ser ciertas: repara el conducto y hablaremos."),
  LABEL("sigue"),
  L("sena", "normal", "Soy Sena. Este conducto llevaba la corriente a los jardines bajos. Desde que se rompió, todo aquí se apaga."),
  R("tomi", "pensativo", "Un conducto de la red vieja... Si tiene la misma junta que los de la estación, puedo pasarte el diseño de una pieza nueva."),
  DO("recipe:pieza_conducto", "jingle:item", "toast:Receta aprendida: Pieza de conducto"),
  R("tomi", "normal", "Chatarra, una aleación y un circuito. Cora, la del trueque, quizá tenga lo que falta."),
  L("mara", "sonríe", "Hay un banco de trabajo en la casa de Sena. Úsalo; yo respondo por ti."),
  DO("objective:Fabricar una pieza de conducto (banco de trabajo)."))

D("sena_conducto",
  L("sena", "seria", "La corriente no espera. Trae la pieza y veremos si tus manos valen tanto como tus palabras."))
D("mara_ciudad",
  L("mara", "normal", "Sena es dura, pero es justa. Si cumples, lo va a recordar."))

D("c4_conducto_falta",
  N("El conducto tiene una junta rota. Hace falta una *pieza de conducto* para reemplazarla."))
D("ciudad_conducto",
  N("Un conducto enorme. El agua debería pasar por aquí, pero apenas gotea."))

D("c4_reparar",
  DO("take:pieza_conducto"),
  N("Retiras la junta rota y encajas la pieza nueva. Algo cruje en lo profundo de la ciudad..."),
  DO("sfx:panel", "wait:0.4", "shake:2.5:1.2", "sfx:rumble", "flag:conducto_reparado", "refresh",
     "open_tile:20:29", "open_tile:21:29", "open_tile:22:29", "flash", "sfx:door_sonic"),
  N("Después de reparar el conducto, las luces de la ciudad vuelven a encenderse."),
  DO("music:ciudad"),
  R("tomi", "feliz", "¡Funciona! Ya sabía yo. Bueno, lo sospechaba. Bueno, lo deseaba muchísimo."),
  DO("objective:Hablar con la guardiana Sena en su casa, al norte de la plaza."))

D("ciudad_conducto_ok",
  N("El conducto zumba. Una corriente constante fluye hacia los jardines bajos."))

D("c4_sena_gracias",
  DO("face:sena:player"),
  L("sena", "agradecida", "Cumpliste tu palabra. La corriente vuelve a pasar por los jardines."),
  L("sena", "más amable", "Mi gente vio luces en la fosa. Si buscas respuestas, allí encontrarás una entrada."),
  L("mara", "sonriente", "Te dije que este lugar tenía más historias de las que parece."),
  L("sena", "normal", "Para llegar al borde de la fosa tendrás que cruzar el túnel de corriente, al sureste. Sin anclaje, el agua te devolverá aquí."),
  DO("item_get:botas_anclaje"),
  L("sena", "normal", "Y toma esto. Lo escribió mi abuela; habla de cuando los conductos eran nuevos."),
  DO("item_get:doc_ciudad"),
  R("tomi", "serio", "Ojo: el borde azul está a más de doscientos metros. Con el traje básico, la presión te aplasta como una lata."),
  R("tomi", "animado", "Te mando los planos de un *traje reforzado*. Aleación, fibra y mineral. Cora seguro te ayuda con la aleación."),
  DO("recipe:traje_reforzado", "recipe:aletas_turbo", "jingle:item", "toast:Recetas: Traje reforzado, Aletas turbo"),
  DO("quest:done:c4_ciudad", "flag:c4_completo"),
  L("sena", "seria", "Ahora puedes comerciar con nosotros. Cora te tratará bien... más o menos."),
  DO("chapter:CAPÍTULO 5|El borde azul", "quest:start:c5_borde"))

D("sena_generico",
  L("sena", "normal", "La ciudad vuelve a tener corriente. Los niños ya se pelean por quién nada primero en los jardines."))
D("sena_final",
  L("sena", "serena", "Dicen que la red volvió a cambiar. Aquí cuidamos nuestros caminos, como siempre. Pero ahora sabemos a quién avisar."))

D("cora_desconfia",
  L("cora", "desconfiada", "¿Pelagia? No hago trueques con gente que no conozco. Habla primero con Sena."))
D("cora_trueque",
  L("cora", "normal", "¿Qué traes? Aquí no hay monedas: conchas, perlas, chatarra. Todo vale algo si sabes mirar."),
  DO("shop:ciudad"),
  L("cora", "bromeando", "Vuelve cuando quieras. Y trae perlas."))

D("ciudad_vecino",
  IF("flag:conducto_reparado", "ok"),
  L("vecino1", "serio", "Los de la superficie vienen, miden, prometen y se van. ¿Tú también?"), END(),
  LABEL("ok"),
  L("vecino1", "feliz", "¡Arreglaste el conducto! Mi huerto de algas ya está levantando cabeza."))
D("ciudad_vecina",
  IF("flag:conducto_reparado", "ok"),
  L("vecino2", "preocupada", "Desde que se cortó la corriente, las rayas dejaron de venir a la plaza."), END(),
  LABEL("ok"),
  L("vecino2", "feliz", "Mira las luces de la plaza... Hacía años que no se veían todas encendidas."))
D("ciudad_banco", DO("craft"))
D("ciudad_cartel", N("«CIUDAD DE LAS CORRIENTES. Respeta los jardines. Respeta la corriente.»"))
D("ciudad_estante", N("Tablillas de coral con dibujos de conductos y rutas de agua."))
D("ciudad_farol",
  IF("flag:conducto_reparado", "on"),
  N("Un farol apagado. Su cristal está frío."), END(),
  LABEL("on"), N("El farol brilla con una luz cálida y constante."))
D("ciudad_mural",
  N("Un mural antiguo: tres círculos unidos por líneas de agua alrededor de un punto central."))
D("ciudad_jardin",
  N("«JARDINES BAJOS — cultivados por todas las familias de la ciudad.»"))
D("ciudad_tunel_cerrado",
  N("La corriente del túnel es demasiado fuerte. Sena dijo que nadie cruza sin su permiso... y sin anclaje."))

D("tomi_c4",
  L("tomi", "pensativo", "Una ciudad entera montada sobre conductos de la red vieja. Me encantaría desarmar uno. Con permiso. Probablemente."))
