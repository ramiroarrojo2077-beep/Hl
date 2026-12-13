"""Misiones secundarias de la biblia: La concha que canta, Jardín sin corriente, Fotografía imposible,
La caja de Elías y Luces para todos."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

# ---------------------------------------------------------------- LA CONCHA QUE CANTA
Q("s_concha", "La concha que canta", "side",
  "Peri perdió una concha que suena cuando pasa una corriente. Cree que se la llevó el agua hacia las cuevas.",
  [("Buscar la concha cantora en las cuevas de cristal.", "item:concha_cantora"), "Devolverle la concha a Peri en el refugio."],
  rewards=["register:caracola", "flag:deco_concha"])

D("s_concha_ofrece",
  L("peri", "triste", "Perdí mi concha cantora. Suena cuando pasa la corriente, como si silbara."),
  L("peri", "preocupada", "La corriente se la llevó hacia el este. Mara dice que por ahí hay cuevas de cristal..."),
  CH(None, None, "...", [("La buscaré.", {"goto": "si"}), ("Ahora no puedo.", {"end": True})]),
  LABEL("si"),
  DO("quest:start:s_concha"),
  L("peri", "feliz", "¿De verdad? ¡Gracias! Es blanca con rayas rosas. La vas a escuchar antes de verla."))
D("s_concha_activa",
  L("peri", "pensativa", "Cuando la encuentres, acércala a una corriente. Vas a ver que canta."))
D("s_concha_cueva",
  DO("sfx:discover_small"),
  N("La concha vibra con la corriente de la cueva: tres notas, una pausa, tres notas."),
  R("orin", "sorprendido", "Espera. Eso que suena... coincide con una parte de la señal. Exactamente la misma secuencia."),
  R("iris", "fascinada", "¿Una concha que aprendió el ritmo de la red? Necesito registrar esto."))
D("s_concha_entrega",
  DO("take:concha_cantora"),
  L("peri", "feliz", "¡Mi concha! ¡Y canta igual que siempre!"),
  L("peri", "sorprendida", "¿Que suena como la señal? Entonces el mar me la prestó para que te la trajera a ti."),
  L("peri", "feliz", "Tengo otra pequeña. Llévala a tu estación: así no se sienten solos."),
  DO("quest:done:s_concha"),
  N("ABYSSDEX: registro especial de la Caracola Cantora. Una concha decorativa se instaló en la sala central de Pelagia."))
D("peri_gracias",
  L("peri", "feliz", "¡Escucha! Cuando la corriente se queda quieta, la concha también se calla. Como las luces del bosque."))
D("pel_concha",
  N("La concha cantora de Peri. Cuando pasa la ventilación, silba tres notas."))

# ---------------------------------------------------------------- JARDÍN SIN CORRIENTE
Q("s_jardin", "Jardín sin corriente", "side",
  "Abel necesita restaurar el flujo de agua de su vivero en el bosque. Tres válvulas están trabadas.",
  [("Abrir las tres válvulas del vivero de Abel, al sureste del bosque.", "var:valvulas>=3"),
   "Volver con Abel al refugio."],
  rewards=["give:semillas_coral"])

D("s_jardin_ofrece",
  L("abel", "preocupado", "Mi vivero se queda sin agua. Las tres válvulas que lo alimentan se trabaron con las algas."),
  L("abel", "normal", "Sin corriente, las plantas no respiran. El agua quieta se queda sin oxígeno y sin alimento."),
  CH(None, None, "...", [("Yo las abro.", {"goto": "si"}), ("Quizá más tarde.", {"end": True})]),
  LABEL("si"),
  DO("quest:start:s_jardin"),
  L("abel", "feliz", "Toma la llave. El vivero está al sureste del bosque, pasando la pradera."),
  DO("item_get:llave_valvula"))
D("s_jardin_activa",
  L("abel", "normal", "Cada válvula abre un tramo del vivero. Fíjate cómo cambian las plantas cuando pasa el agua."))
for k in ("1", "2", "3"):
    D(f"s_jardin_valvula_{k}",
      N("Encajas la llave y giras con fuerza. La válvula cede con un chirrido..."),
      DO("sfx:panel", f"flag:valvula_{k}", "addvar:valvulas", "refresh", "sfx:bubbles"),
      N("El agua vuelve a correr. Las algas cercanas se estiran hacia la corriente."),
      IF("var:valvulas>=3", "ok"), END(),
      LABEL("ok"),
      N("Las tres válvulas están abiertas. Todo el vivero se mueve con la corriente."))
D("s_jardin_valvula_ok", N("La válvula está abierta. El agua corre sin problemas."))
D("s_jardin_entrega",
  DO("take:llave_valvula"),
  L("abel", "feliz", "¡Lo sentí desde aquí! El agua del refugio cambió de sabor. Sabe a vivero."),
  L("abel", "pensativo", "¿Viste? Las plantas no necesitan que las toquemos. Necesitan que el agua pase. Igual que la gente."),
  L("abel", "feliz", "Llévate estas semillas de coral decorativo. Y mira el semillero: ahí quedan las mías."),
  DO("quest:done:s_jardin"))
D("abel_gracias",
  L("abel", "feliz", "El vivero está precioso. Si plantas esas semillas en Pelagia, que sea cerca de una corriente."))

# ---------------------------------------------------------------- FOTOGRAFÍA IMPOSIBLE
Q("s_foto", "Fotografía imposible", "side",
  "Iris busca una criatura tímida del bosque que solo aparece cuando nadie se mueve.",
  [("Registrar al Dragoncillo en la pradera sur del bosque (quédate quieto).", "known:dragoncillo"),
   "Mostrarle el registro a Iris."],
  rewards=["flag:foto_imposible"])

D("iris_foto_ofrece",
  L("iris", "entusiasmada", "¡Tengo un reto para ti! En el bosque vive el Dragoncillo. Nadie lo ha fotografiado."),
  L("iris", "pensativa", "Dicen que solo aparece cuando todo está quieto. Ni corrientes, ni buceadores nerviosos."),
  CH(None, None, "...", [("Acepto el reto.", {"goto": "si"}), ("Suena imposible.", {"end": True})]),
  LABEL("si"),
  DO("quest:start:s_foto"),
  L("iris", "feliz", "¡Sabía que dirías que sí! Busca en la pradera de algas del sur. Y no te muevas. Nada. Ni un poquito."))
D("iris_foto_activa",
  IF("known:dragoncillo", "ok"),
  L("iris", "normal", "Paciencia. Quédate quieto en la pradera sur del bosque y deja que él venga a ti."), END(),
  LABEL("ok"),
  L("iris", "sorprendida", "¿Lo... lo registraste? ¡Déjame ver!"),
  L("iris", "feliz", "¡Es perfecto! Mira las aletas, parecen hojas de alga. Esto va directo a la ABYSSDEX con una entrada especial."),
  DO("quest:done:s_foto", "lore:foto_imposible"))

# ---------------------------------------------------------------- LA CAJA DE ELÍAS
Q("s_caja", "La caja de Elías", "side",
  "Elías dejó una caja de registros personales en los dormitorios de la estación olvidada.",
  [("Buscar la caja de Elías en los dormitorios de la estación olvidada.", "item:caja_elias"),
   "Llevarle la caja a Elías, en el archivo de Pelagia."],
  rewards=["flag:caja_elias_leida"])

D("s_caja_ofrece",
  L("elias", "pensativo", "Tengo que pedirte algo, y no es fácil. En los dormitorios de la estación dejé una caja con mis registros."),
  L("elias", "triste", "Nunca volví a buscarla. Creo que tenía miedo de lo que había escrito."),
  CH(None, None, "...", [("Te la traeré.", {"goto": "si"}), ("Ahora no.", {"end": True})]),
  LABEL("si"),
  DO("quest:start:s_caja"),
  L("elias", "normal", "Gracias. Es una caja metálica con mis iniciales. Estaba junto a mi litera, en el ala oeste."))
D("s_caja_encontrar",
  N("La caja metálica de Elías. Las iniciales «E. V.» siguen grabadas en la tapa."),
  DO("item_get:caja_elias", "refresh"))
D("s_caja_entrega",
  DO("take:caja_elias", "flag:caja_elias_entregada"),
  L("elias", "serio", "Es ella. No pensé que volvería a verla."),
  N("Elías abre la caja. Dentro hay una nota doblada en cuatro. La lee en silencio y te la entrega."),
  DO("give:doc_elias", "lore:doc_elias", "quest:done:s_caja"),
  L("elias", "sereno", "Gracias por traerla. Y por escucharme. Llevar esto encima tantos años pesaba más que la caja."))

# ---------------------------------------------------------------- LUCES PARA TODOS
Q("s_luces", "Luces para todos", "side",
  "Mara quiere instalar balizas en la ruta oscura del bosque, entre el refugio y las cuevas.",
  [("Fabricar tres balizas portátiles e instalarlas en los postes de la ruta oscura del bosque.",
    "flag:luz_l & flag:luz_n & flag:luz_o"),
   "Contarle a Mara que la ruta está iluminada."],
  rewards=["flag:atajo_bosque"])

D("s_luces_ofrece",
  L("mara", "pensativa", "Hay una ruta al este del bosque que lleva a las cuevas. Es más corta, pero es oscura y peligrosa."),
  L("mara", "seria", "Quiero poner balizas pequeñas en los postes viejos. Nadie más debería perderse ahí."),
  CH(None, None, "...", [("Te ayudo.", {"goto": "si"}), ("Ahora no puedo.", {"end": True})]),
  LABEL("si"),
  DO("quest:start:s_luces", "recipe:baliza_portatil", "jingle:item", "toast:Receta aprendida: Baliza portátil"),
  L("mara", "feliz", "Con un cristal y un poco de chatarra se arma una. Hacen falta tres, una para cada poste."))
D("s_luces_activa",
  L("mara", "normal", "Tres postes en la ruta oscura, al este del claro grande. Cuando estén encendidos, la roca del fondo se puede mover."))
D("s_luces_falta",
  N("El poste está vacío. Hace falta una *baliza portátil*."))
D("s_luces_poste_ok", N("La baliza ilumina el camino con una luz verde y tranquila."))
for k in ("l", "n", "o"):
    D(f"s_luces_poner_{k}",
      DO("take:baliza_portatil", f"flag:luz_{k}", "refresh", "sfx:equip"),
      N("Colocas la baliza en el poste. Una luz verde se enciende sobre la ruta."),
      IF("flag:luz_l & flag:luz_n & flag:luz_o", "todas"), END(),
      LABEL("todas"),
      DO("wait:0.4", "sfx:rumble", "shake:2:0.8", "open_tile:46:17"),
      N("Las tres luces laten juntas. Al fondo de la ruta, la roca que bloqueaba el pasaje se desplaza."),
      R("mara", "feliz", "¡Las veo desde el refugio! Gracias. Ahora el camino a las cuevas es de todos."))
D("s_luces_entrega",
  L("mara", "feliz", "La ruta está iluminada. Los del refugio ya la llaman «el paso de las luces»."),
  DO("quest:done:s_luces"))
