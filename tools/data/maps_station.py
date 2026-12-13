"""Estación Pelagia (interior) y Refugio del bosque."""
from mapdef import M

# ----------------------------------------------------------------- ESTACIÓN PELAGIA
# Salas: comunicaciones (Orin) · sala central (Nara, sonar, mapa) · laboratorio (Iris)
#        taller (Tomi) · dormitorio · muelle interior con esclusa · archivo (Elías)
PELAGIA = [
    "##############################",
    "#33.R.3##2..S.....Q.2##C.H.66#",
    "#......##............##......#",
    "#..O...##.lM...N.I...##...i..#",
    "#......##.......Z....##......#",
    "#7.....##2...J......2##4....5#",
    "###.#####............####.####",
    "#.............P..............#",
    "#............................#",
    "###.##########DD#########.####",
    "#W..555##1..........1##hh.c.h#",
    "#.kft.e##....T.......##......#",
    "#....K.##............##..L...#",
    "#4....1##....j.......##......#",
    "###.#####XXXXXEEXXXXX##......#",
    "#.....2##XUXXXXXXXXXX##......#",
    "#B....7##XXXXXXXXXXXX##1...4.#",
    "#......##XXXXXXXXXXXX##......#",
    "##############################",
]

TOMI_TALK = [
    {"if": "!flag:pro_reunion", "d": "tomi_espera_nara"},
    {"if": "!flag:pro_salida", "d": "tomi_antes_salida"},
    {"if": "!flag:pro_regreso", "d": "tomi_antes_salida"},
    {"if": "ending:A | ending:B | ending:C", "d": "tomi_final"},
    {"if": "quest:c1_balizas:active", "d": "tomi_c1"},
    {"if": "flag:puerta_coral_vista & !flag:c3_inicio", "d": "tomi_puerta"},
    {"if": "quest:c3_estacion:active", "d": "tomi_c3"},
    {"if": "quest:c4_ciudad:active", "d": "tomi_c4"},
    {"if": "quest:c5_borde:active | quest:c6_memoria:active", "d": "tomi_c5"},
    {"d": "tomi_generico"},
]
IRIS_TALK = [
    {"if": "!flag:pro_reunion", "d": "iris_reunion_espera"},
    {"if": "ending:A | ending:B | ending:C", "d": "iris_final"},
    {"if": "quest:s_foto:none & flag:c1_completo", "d": "iris_foto_ofrece"},
    {"if": "quest:s_foto:active", "d": "iris_foto_activa"},
    {"if": "species>=10 & !flag:iris_diez", "d": "iris_diez"},
    {"if": "species>=1", "d": "iris_progreso"},
    {"d": "iris_vacia"},
]
NARA_TALK = [
    {"if": "!flag:pro_reunion", "d": "pro_reunion"},
    {"if": "!flag:equipo_listo", "d": "nara_prepara"},
    {"if": "!flag:pro_regreso", "d": "nara_sal"},
    {"if": "flag:pro_regreso & !flag:c1_inicio", "d": "c1_inicio"},
    {"if": "quest:c6_memoria:active & var:nodos>=3", "d": "c6_confesion"},
    {"if": "quest:c1_balizas:active & step:c1_balizas>=2", "d": "c1_entrega"},
    {"if": "quest:c1_balizas:active", "d": "nara_c1"},
    {"if": "ending:A | ending:B | ending:C", "d": "nara_final"},
    {"if": "flag:eco_contacto", "d": "nara_eco"},
    {"if": "flag:c1_completo & !flag:c2_inicio", "d": "c2_inicio"},
    {"if": "quest:c2_bosque:active", "d": "nara_c2"},
    {"d": "nara_generico"},
]
ELIAS_TALK = [
    {"if": "quest:s_bitacoras:active & var:bitacoras>=8", "d": "s_bitacoras_entrega"},
    {"if": "quest:c2_bosque:active & step:c2_bosque>=5", "d": "c2_elias_explica"},
    {"if": "quest:s_caja:active & item:caja_elias", "d": "s_caja_entrega"},
    {"if": "flag:c3_registro & quest:s_caja:none", "d": "s_caja_ofrece"},
    {"if": "flag:c3_llegada", "d": "elias_despues"},
    {"d": "elias_antes"},
]
ORIN_TALK = [
    {"if": "!flag:pro_regreso", "d": "orin_inicio"},
    {"if": "flag:sonar_res_dado | !flag:c4_completo", "d": "orin_senal"},
    {"d": "orin_sonar_res"},
]

M("pelagia", PELAGIA,
  name="Estación Pelagia", short="Pelagia", region="pelagia", tileset="pelagia", detail=False,
  underwater=False, depth=0, music="pelagia", ambient=1.0, tint=[1, 1, 1],
  music_if=[{"if": "flag:pro_senal & !flag:pro_regreso", "m": "tension"}],
  pois=[{"name": "Sala de sonar", "at": "S"}, {"name": "Laboratorio", "at": "C"}, {"name": "Esclusa", "at": "E"}],
  on_enter=[
      {"if": "flag:pro_senal & !flag:pro_regreso", "once": "pro_regreso", "d": "pro_regreso"},
      {"if": "flag:c1_puerta & !flag:c1_completo", "d": ""},
  ],
  markers={
      "R": {"kind": "prop", "sprite": "radio", "d": "pel_radio"},
      "O": {"kind": "npc", "char": "orin", "face": "down", "talk": ORIN_TALK},
      "S": {"kind": "prop", "sprite": "sonar_console", "talk": [
          {"if": "flag:pro_regreso", "d": "pel_sonar_simbolo"}, {"d": "pel_sonar"}]},
      "Q": {"kind": "prop", "sprite": "aquarium", "d": "pel_acuario"},
      "M": {"kind": "prop", "sprite": "table", "d": "pel_mesa"},
      "N": {"kind": "npc", "char": "nara", "face": "down", "talk": NARA_TALK},
      "I": {"kind": "npc", "char": "iris", "face": "down", "cond": "!flag:pro_reunion | flag:pro_regreso & !flag:c1_inicio | var:nodos>=3 & !flag:c6_completo", "talk": IRIS_TALK},
      "i": {"kind": "npc", "char": "iris", "face": "down", "cond": "flag:pro_reunion & !flag:pro_regreso | flag:c1_inicio", "talk": IRIS_TALK, "wander": 1},
      "J": {"kind": "npc", "char": "tomi", "face": "up", "cond": "flag:pro_llegada & !flag:pro_reunion | flag:pro_regreso & !flag:c1_inicio | var:nodos>=3 & !flag:c6_completo", "talk": TOMI_TALK},
      "l": {"kind": "npc", "char": "elias", "face": "right", "cond": "var:nodos>=3 & !flag:c6_completo", "talk": ELIAS_TALK},
      "T": {"kind": "npc", "char": "tomi", "face": "down", "cond": "!flag:pro_llegada", "talk": TOMI_TALK},
      "j": {"kind": "npc", "char": "tomi", "face": "down", "cond": "flag:pro_reunion & !flag:pro_salida", "talk": [
          {"if": "flag:equipo_listo", "d": "pro_salida"}, {"d": "tomi_falta_equipo"}]},
      "K": {"kind": "npc", "char": "tomi", "face": "down", "cond": "flag:c1_inicio", "talk": TOMI_TALK, "wander": 1},
      "L": {"kind": "npc", "char": "elias", "face": "down", "talk": ELIAS_TALK},
      "C": {"kind": "prop", "sprite": "computer", "d": "pel_compu_iris"},
      "Z": {"kind": "prop", "sprite": "singing_shell", "cond": "flag:deco_concha", "solid": True, "d": "pel_concha"},
      "c": {"kind": "prop", "sprite": "computer", "d": "pel_compu_archivo"},
      "H": {"kind": "prop", "sprite": "shelf", "d": "pel_estante_lab"},
      "h": {"kind": "prop", "sprite": "shelf", "d": "pel_estante_archivo"},
      "W": {"kind": "prop", "sprite": "workbench", "d": "pel_banco"},
      "P": {"kind": "prop", "sprite": "plaque", "d": "pel_placa"},
      "D": {"kind": "prop", "sprite": "door", "solid": False, "frame": 0, "d": ""},
      "k": {"kind": "item", "item": "traje_basico", "quiet": False, "id": "pel_traje", "cond": "flag:pro_reunion"},
      "t": {"kind": "item", "item": "tanque_basico", "quiet": False, "id": "pel_tanque", "cond": "flag:pro_reunion"},
      "f": {"kind": "item", "item": "aletas_basicas", "quiet": False, "id": "pel_aletas", "cond": "flag:pro_reunion"},
      "e": {"kind": "item", "item": "camara", "quiet": False, "id": "pel_camara", "cond": "flag:pro_reunion"},
      "E": {"kind": "warp", "to": "luma", "at": "E", "dy": 1, "dir": "down", "floor": "0", "style": "dive",
            "d_if": [{"if": "!flag:pro_reunion", "d": "pel_esclusa_aun_no"},
                     {"if": "!flag:pro_salida", "d": "pel_esclusa_tomi"}]},
      "B": {"kind": "prop", "sprite": "bed", "block": [[0, -1]], "d": "pel_cama"},
      "U": {"kind": "prop", "sprite": "sub", "floor": "X", "d": "pel_sub", "block": [[0, -1], [1, -1], [2, -1]]},
  })

# ----------------------------------------------------------------- REFUGIO DEL BOSQUE (interior)
REFUGIO = [
    "######################",
    "#22.W..##.....h.h.Q.2#",
    "#......##............#",
    "#..R...##..m.....p...#",
    "#.................a..#",
    "#B..4..##............#",
    "#......##7...1..4..7.#",
    "####.######.....######",
    "#2.........S.........#",
    "#.......g.......t..6.#",
    "#..j.................#",
    "#1..6...........2...4#",
    "##########DD##########",
]
MARA_TALK = [
    {"if": "quest:c2_bosque:active & step:c2_bosque<=1", "d": "c2_mara_refugio"},
    {"if": "quest:c2_bosque:active & step:c2_bosque==4", "d": "c2_mara_fragmento"},
    {"if": "quest:c2_bosque:active", "d": "mara_sendero"},
    {"if": "quest:s_luces:none & flag:c4_completo", "d": "s_luces_ofrece"},
    {"if": "quest:s_luces:active & step:s_luces>=1", "d": "s_luces_entrega"},
    {"if": "quest:s_luces:active", "d": "s_luces_activa"},
    {"if": "ending:A | ending:B | ending:C", "d": "mara_final"},
    {"d": "mara_refugio"},
]
M("refugio", REFUGIO,
  name="Refugio de las Luces Verdes", short="Refugio", region="bosque", tileset="pelagia", detail=False,
  underwater=False, depth=22, music="refugio", ambient=1.0, tint=[0.95, 1.05, 0.95],
  pois=[{"name": "Refugio", "at": "S"}],
  markers={
      "W": {"kind": "prop", "sprite": "workbench", "d": "ref_banco"},
      "h": {"kind": "prop", "sprite": "shelf", "d": "ref_estante"},
      "Q": {"kind": "prop", "sprite": "aquarium", "d": "ref_acuario"},
      "R": {"kind": "prop", "sprite": "radio", "d": "ref_radio"},
      "m": {"kind": "npc", "char": "mara", "face": "down", "talk": MARA_TALK,
            "cond": "!quest:c4_ciudad:active | flag:c4_completo"},
      "p": {"kind": "npc", "char": "peri", "face": "down", "wander": 2, "talk": [
          {"if": "quest:s_concha:none", "d": "s_concha_ofrece"},
          {"if": "quest:s_concha:active & item:concha_cantora", "d": "s_concha_entrega"},
          {"if": "quest:s_concha:active", "d": "s_concha_activa"},
          {"d": "peri_gracias"}]},
      "a": {"kind": "npc", "char": "abel", "face": "left", "talk": [
          {"if": "quest:s_jardin:none", "d": "s_jardin_ofrece"},
          {"if": "quest:s_jardin:active & var:valvulas>=3", "d": "s_jardin_entrega"},
          {"if": "quest:s_jardin:active", "d": "s_jardin_activa"},
          {"d": "abel_gracias"}]},
      "t": {"kind": "npc", "char": "tecnico", "face": "down", "wander": 1, "talk": [{"d": "ruy_refugio"}]},
      "g": {"kind": "prop", "sprite": "seed_box", "cond": "quest:s_jardin:done", "d": "ref_semillero"},
      "S": {"kind": "prop", "sprite": "sign", "d": "ref_cartel"},
      "j": {"kind": "npc", "char": "vecino2", "face": "right", "wander": 1, "talk": [{"d": "ref_vecina"}]},
      "B": {"kind": "prop", "sprite": "bed", "block": [[0, -1]], "d": "ref_cama"},
      "D": {"kind": "warp", "to": "bosque", "at": "R", "dy": 1, "dir": "down", "style": "door"},
  })
