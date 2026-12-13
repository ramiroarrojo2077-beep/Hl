"""Conversaciones que vuelven (F7): temas por personaje que se desbloquean con el progreso,
las elecciones del jugador y el final. Lo comparten la capa de mapas (endings.py, que inserta
cada tema en la lista de charla del NPC) y la de historia (story_bonds.py, que escribe el texto).

Cada tema se ve una sola vez (bandera = id). "before" es el diálogo de la lista del NPC delante
del cual se inserta, para no tapar los avisos de la historia principal.
"""
NO_END = "!ending:A & !ending:B & !ending:C"

TOPICS = [
    # ---------------------------------------------------------------- Nara
    dict(id="nara_t1", char="nara", before="nara_eco",
         cond="flag:c2_inicio & !flag:c3_llegada & !flag:nara_t1"),
    dict(id="nara_t2", char="nara", before="nara_eco",
         cond="flag:c4_completo & !flag:eco_contacto & !flag:nara_t2"),
    dict(id="nara_t3", char="nara", before="nara_final",
         cond=f"flag:c6_completo & {NO_END} & !flag:nara_t3"),
    dict(id="nara_tf", char="nara", before="nara_final",
         cond="ending:A & !flag:nara_tf | ending:B & !flag:nara_tf | ending:C & !flag:nara_tf"),
    # ---------------------------------------------------------------- Tomi
    dict(id="tomi_t1", char="tomi", before="tomi_c1",
         cond="quest:c2_bosque:done & !flag:c4_completo & !quest:c3_estacion:active & !flag:tomi_t1"),
    dict(id="tomi_t2", char="tomi", before="tomi_c1",
         cond="item:botas_anclaje & !flag:c6_completo & !quest:c5_borde:active & !flag:tomi_t2"),
    dict(id="tomi_tf", char="tomi", before="tomi_final",
         cond="ending:A & !flag:tomi_tf | ending:B & !flag:tomi_tf | ending:C & !flag:tomi_tf"),
    # ---------------------------------------------------------------- Iris
    dict(id="iris_t1", char="iris", before="iris_diez",
         cond="species>=5 & !flag:c3_llegada & !flag:iris_t1"),
    dict(id="iris_t2", char="iris", before="iris_diez",
         cond="species>=20 & !flag:iris_t2"),
    dict(id="iris_t3", char="iris", before="iris_diez",
         cond="visited:fosa & !known:dragon & !flag:iris_t3"),
    dict(id="iris_tf", char="iris", before="iris_final",
         cond="ending:A & !flag:iris_tf | ending:B & !flag:iris_tf | ending:C & !flag:iris_tf"),
    # ---------------------------------------------------------------- Elías
    dict(id="elias_t1", char="elias", before="elias_despues",
         cond="flag:c3_registro & !flag:c6_completo & !flag:elias_t1"),
    dict(id="elias_t2", char="elias", before="elias_despues",
         cond="flag:bitacoras_entregadas & !flag:elias_t2"),
    dict(id="elias_tf", char="elias", before="elias_despues",
         cond="ending:A & !flag:elias_tf | ending:B & !flag:elias_tf | ending:C & !flag:elias_tf"),
    # ---------------------------------------------------------------- Mara
    dict(id="mara_t1", char="mara", before="mara_refugio",
         cond="quest:c2_bosque:done & !flag:mara_t1"),
    dict(id="mara_t2", char="mara", before="mara_refugio",
         cond="flag:c4_completo & !flag:mara_t2"),
    dict(id="mara_tf", char="mara", before="mara_final",
         cond="ending:A & !flag:mara_tf | ending:B & !flag:mara_tf | ending:C & !flag:mara_tf"),
    # ---------------------------------------------------------------- Orin
    dict(id="orin_t1", char="orin", before="orin_senal",
         cond="flag:c1_completo & !flag:c4_completo & !flag:orin_t1"),
    dict(id="orin_t2", char="orin", before="orin_senal",
         cond="flag:eco_contacto & flag:sonar_res_dado & !flag:orin_t2"),
    dict(id="orin_tf", char="orin", before="orin_senal",
         cond="ending:A & flag:sonar_res_dado & !flag:orin_tf | ending:B & flag:sonar_res_dado & !flag:orin_tf"
              " | ending:C & flag:sonar_res_dado & !flag:orin_tf"),
    # ---------------------------------------------------------------- Sena
    dict(id="sena_t1", char="sena", before="sena_final",
         cond="flag:c4_completo & !flag:sena_t1"),
    dict(id="sena_tf", char="sena", before="sena_final",
         cond="ending:A & !flag:sena_tf | ending:B & !flag:sena_tf | ending:C & !flag:sena_tf"),
    # ---------------------------------------------------------------- ECO (terminal del Borde)
    dict(id="eco_t1", char="eco", before="eco_final",
         cond=f"flag:eco_contacto & !quest:c6_memoria:active & {NO_END} & !flag:eco_t1"),
]
