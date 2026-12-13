"""CAPÍTULO 3 — La estación olvidada."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

Q("c3_estacion", "La estación olvidada", "main",
  "Elías reconoce el emblema. Detrás de la compuerta del jardín de coral hay una instalación abandonada.",
  [
      ("Reunirte con el equipo en la compuerta del jardín de coral (sureste de Luma).", "flag:c3_llegada"),
      ("Explorar la estación olvidada y encontrar sus registros.", "flag:c3_registro"),
      ("Desactivar la unidad de contención del ala este, frente al pasaje a las cuevas.", "flag:centinela_1"),
  ], rewards=["recipe:lampara", "recipe:tanque_reforzado"], chapter="Capítulo 3")

D("c3_llegada",
  DO("wait:0.4"),
  N("El pasaje desemboca en una sala inundada. Nara, Tomi, Iris y Elías llegaron antes en el submarino."),
  DO("face:nara:player"),
  L("nara", "seria", "Aquí estás. Elías dice que conoce la entrada."),
  DO("move:elias:UUU:0.3", "face:elias:up", "wait:0.4", "sfx:panel", "shake:1.5:0.6", "wait:0.3", "sfx:door",
     "flag:c3_compuerta", "refresh"),
  N("Elías abre una compuerta oxidada. Al otro lado, el interior conserva terminales apagadas."),
  DO("move:elias:DDR:0.3", "face:elias:player"),
  L("elias", "nostálgico", "Trabajé aquí hace muchos años. Éramos un equipo pequeño y creíamos que podíamos resolver cualquier problema."),
  L("tomi", "curioso", "¿Qué pasó?"),
  L("elias", "serio", "Construimos una red para conectar hábitats y estabilizar las corrientes. La llamamos Corazón de la Marea."),
  L("iris", "sorprendida", "¿Una red capaz de influir en todo este sector del océano?"),
  L("elias", "culpable", "No queríamos controlarlo. Queríamos protegerlo. Pero el sistema empezó a recibir datos contradictorios."),
  L("nara", "dolida", "Y alguien ordenó aislarlo."),
  L("elias", "baja_la_mirada", "Yo firmé el protocolo. Pensé que sería temporal."),
  L("tomi", "serio", "¿Y nunca volviste?"),
  L("elias", "triste", "No. Me convencí de que cerrar la puerta era lo mismo que arreglar el problema."),
  DO("wait:0.5"),
  L("nara", "seria", "Entonces vamos a abrirla bien esta vez. La sala de control debería guardar los registros."),
  L("iris", "normal", "Nosotros revisamos esta sala. Tú tienes el escáner: ve adelante."),
  DO("objective:Explorar la estación olvidada y encontrar sus registros."))

D("c3_elias_dentro",
  L("elias", "nostálgico", "La sala de control está al norte, pasando el pasillo central. Mi escritorio estaba al lado de la terminal grande."))
D("c3_nara_dentro",
  L("nara", "seria", "No toques nada que no entiendas. Y si lo entiendes, avísame antes."))
D("c3_tomi_dentro",
  L("tomi", "pensativo", "Estas tuberías tienen cuarenta años y siguen enteras. Ya no se fabrica así. Bueno, ya no se fabrica nada así."))
D("c3_iris_dentro",
  L("iris", "curiosa", "Hay criaturas viviendo dentro de la estación. Se adaptaron al lugar mejor que nosotros."))

D("c3_registro",
  DO("sfx:terminal", "flag:c3_registro"),
  N("La terminal se enciende con un zumbido. Una línea de texto parpadea: «1 REGISTRO DE AUDIO — TRANSCRITO»."),
  N("«...los datos de los hábitats no coinciden. Se aprueba la medida de emergencia...»"),
  DO("shake:1.0:0.5", "sfx:alarm"),
  N("*PROTOCOLO DE AISLAMIENTO — EJECUCIÓN AUTOMÁTICA*"),
  DO("item_get:doc_protocolo"),
  R("elias", "triste", "Esa es la orden. Mi firma está ahí, con las otras tres."),
  R("iris", "pensativa", "«Condición de revisión: campo vacío». Nadie escribió cómo terminar el aislamiento..."),
  R("nara", "seria", "Lee el registro completo cuando puedas. Está en tu bolsa, en la sección de archivos."),
  DO("wait:0.3", "shake:2.0:0.7", "sfx:rumble"),
  R("tomi", "sorprendido", "¿Sintieron eso? Algo se encendió en el ala este, justo frente al pasaje a las cuevas."),
  R("elias", "serio", "Una unidad de contención. Con el protocolo instalamos máquinas para custodiar los accesos mientras durara el aislamiento."),
  R("elias", "culpable", "Es sólo una máquina: no hay nadie dentro. Pero no va a dejar pasar a nadie mientras la orden siga activa."),
  R("tomi", "serio", "Entonces hay que apagarla. Traje en el submarino un arpón de servicio: el equipo antiguo lo usaba para soltar amarras y desconectar equipos."),
  R("iris", "normal", "Voy a llevártelo. Espérame ahí."),
  DO("wait:0.6", "sfx:swim"),
  N("Iris llega nadando por el pasillo central y te entrega un arpón con un carrete de cable."),
  DO("item_get:arpon"),
  R("tomi", "animado", "Botón *ARPÓN*: dispara hacia donde miras y el cable lo trae de vuelta. Apunta a la lente de la máquina."),
  L("iris", "seria", "Y si te cruzas con algún animal, tranquilidad: el arpón sólo los asusta. No es para ellos."),
  R("tomi", "animado", "Y mira esto: el depósito tiene cristales y circuitos. Con eso te armo los planos de una *lámpara de profundidad*."),
  DO("recipe:lampara", "recipe:tanque_reforzado", "jingle:item",
     "toast:Recetas: Lámpara de profundidad, Tanque reforzado"),
  R("tomi", "normal", "Y de paso, un tanque reforzado. Lo vas a necesitar: más allá de esta estación todo es más profundo."),
  R("elias", "serio", "El registro menciona un nodo de distribución. Estaba en una ciudad construida sobre los conductos, al otro lado de las cuevas del este."),
  R("mara", "pensativa", "¿La ciudad de las corrientes? Conozco a su gente. Desconfían de Pelagia... Te esperaré allí."),
  R("nara", "normal", "Volvemos a la estación con el submarino. Apaga esa unidad y sigue hacia las cuevas. Son oscuras: no entres sin luz."),
  R("tomi", "feliz", "¡Espera! Te dejo una radiobaliza. Si la activas, el minisubmarino va a buscarte y te trae a Pelagia."),
  DO("item_get:radiobaliza"),
  R("tomi", "normal", "Y desde el muelle de la estación puedo llevarte a cualquier lugar que ya conozcas. Es un submarino pequeño, no un milagro."),
  DO("refresh", "objective:Desactivar la unidad de contención del ala este, frente al pasaje a las cuevas."))

# ---------------------------------------------------------------- centinela 1
D("c3_centinela",
  DO("sfx:alarm", "shake:2.0:0.6", "wait:0.3"),
  N("Una máquina se descuelga del techo del ala inundada. Sus propulsores levantan sedimento y su lente se enciende."),
  N("*UNIDAD DE CONTENCIÓN 2 — ACCESO RESTRINGIDO — PROTOCOLO DE AISLAMIENTO ACTIVO*"),
  N("ARPÓN dispara hacia donde miras. Apunta a la lente; las rocas y los muros frenan sus descargas."))
D("c3_centinela_otra",
  DO("sfx:alarm", "shake:1.5:0.4"),
  N("*UNIDAD DE CONTENCIÓN 2 — ACCESO RESTRINGIDO*"))
D("c3_centinela_fin",
  DO("flag:centinela_1", "wait:0.4"),
  N("La unidad se apaga con un chasquido y se hunde entre chispas. El pasaje a las cuevas queda libre."),
  R("tomi", "feliz", "¡Se apagó la señal de la máquina! Buen tiro."),
  R("tomi", "animado", "Con los circuitos que soltó te armo los planos de un *arpón eléctrico*: pega el doble y deja a las máquinas aturdidas."),
  DO("recipe:arpon_electrico", "jingle:item", "toast:Receta: Arpón eléctrico"),
  R("elias", "pensativo", "Había más unidades como esa, cerca de los nodos de la red. Si alguna sigue encendida, ya sabes qué esperar."),
  DO("quest:done:c3_estacion", "refresh"),
  IF("quest:c4_ciudad:started", "listo"),
  DO("chapter:CAPÍTULO 4|La ciudad de las corrientes", "quest:start:c4_ciudad"),
  LABEL("listo"))

D("olv_terminal",
  N("«RED CORAZÓN DE LA MAREA — ESTACIÓN DE CONTROL 2». El resto de la pantalla está en negro."))
D("olv_terminal_off", N("Una terminal apagada. La pantalla refleja tu linterna."))
D("olv_compuerta", N("Una compuerta oxidada. Está trabada desde el otro lado."))
D("olv_emblema",
  N("El emblema del proyecto: un círculo con tres marcas. Debajo, grabado: «Tres hábitats, un solo latido»."))
D("olv_litera", N("Literas vacías. Alguien dejó una taza en el estante, como si fuera a volver."))
D("olv_caja", N("Una caja metálica con una etiqueta borrosa: «E. V. — personal». Está cerrada."))
D("olv_cartel", N("«ALA ESTE — INUNDADA. USAR EQUIPO AUTÓNOMO.»"))
D("olv_banco", DO("craft"))
D("olv_pasaje_cerrado",
  IF("flag:c3_registro", "maquina"),
  N("Un pasaje oscuro hacia el este. Mejor revisar primero la sala de control."), END(),
  LABEL("maquina"),
  N("La unidad de contención flota frente al pasaje. Mientras siga encendida, no te dejará pasar."))

D("tomi_c3",
  L("tomi", "pensativo", "Una estación entera escondida bajo el arrecife... y yo cambiando filtros todo el año sin saberlo."))
