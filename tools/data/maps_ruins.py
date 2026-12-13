"""Estación olvidada (cap. 3), Cuevas de cristal (tránsito, oscuras) y Ciudad de las corrientes (cap. 4)."""
from mapdef import M
from canvas import Canvas

# ================================================================ ESTACIÓN OLVIDADA
o = Canvas(40, 28, seed=303)
o.rect(8, 18, 12, 6)          # sala de llegada (bajo la compuerta del jardín de coral)
o.rect(11, 24, 2, 3)          # pasaje de salida hacia Luma
o.rect(13, 14, 1, 4)          # pasillo de la compuerta oxidada
o.rect(3, 11, 34, 3)          # pasillo central
o.rect(14, 3, 12, 7)          # sala de control
o.rect(19, 10, 2, 1)
o.rect(3, 3, 8, 6)            # dormitorios
o.rect(6, 9, 2, 2)
o.rect(29, 3, 8, 6)           # depósito
o.rect(32, 9, 2, 2)
o.rect(30, 14, 7, 9)          # ala este inundada
o.rect(36, 19, 4, 2)          # salida hacia las cuevas
o.rect(3, 14, 5, 8)           # ala oeste
o.texture(0.1, 0.05)
o.scatter("1", 3, (8, 18, 12, 6), spacious=True)
o.scatter("2", 2, (3, 11, 34, 3), spacious=True)
o.scatter("4", 3, (3, 14, 5, 8), spacious=True)
o.scatter("6", 3, (30, 14, 7, 9), spacious=True)
o.scatter("5", 2, (29, 3, 8, 6), spacious=True)
o.put(10, 19, "0"); o.put(34, 16, "0")
o.put(12, 25, "A")                         # llegada (desde Luma)
o.put(11, 26, "L"); o.put(12, 26, "L")     # salida a Luma
o.put(13, 15, "H")                         # compuerta oxidada
o.put(13, 19, "e"); o.put(15, 19, "n"); o.put(11, 20, "j"); o.put(16, 21, "i")   # equipo (escena)
o.put(19, 4, "T")                          # terminal con el registro de audio
o.put(16, 4, "t"); o.put(23, 4, "t"); o.put(25, 6, "t")
o.put(21, 3, "#"); o.put(17, 3, "#")
o.put(14, 8, "7"); o.put(25, 8, "8")
o.put(20, 3, "M")                          # emblema
o.put(4, 3, "b"); o.put(9, 3, "b")         # literas
o.put(4, 6, "c")                           # caja de Elías
o.put(30, 4, "x"); o.put(35, 7, "y")       # cofres
o.put(36, 4, "r"); o.put(31, 7, "r")       # cristales
o.put(33, 4, "W"); o.put(34, 4, ".")       # banco de trabajo
o.put(5, 20, "p"); o.put(33, 21, "p")      # chatarra
o.put(6, 15, "z")                          # oculto
o.put(39, 19, "K"); o.put(39, 20, "K")     # pasaje a las cuevas
o.put(34, 15, "P")                         # cartel
OLVIDADA = o.rows()

EQUIPO_C3 = "quest:c3_estacion:active & !flag:c3_registro"
M("olvidada", OLVIDADA,
  name="Estación olvidada", short="Est. olvidada", region="olvidada", tileset="olvidada",
  underwater=True, depth=40, o2=1.2, music="olvidada", ambient=0.55, tint=[0.85, 0.92, 1.0], snow=True,
  pois=[{"name": "Sala de control", "at": "T"}, {"name": "Dormitorios", "at": "c"},
        {"name": "Depósito", "at": "x"}, {"name": "Pasaje a las cuevas", "at": "K"}],
  spawns=[{"s": "erizon", "n": 2}, {"s": "babosin", "n": 1}, {"s": "morenita", "n": 1, "area": [3, 14, 5, 8]},
          {"s": "medulina", "n": 2}],
  on_enter=[{"if": "quest:c3_estacion:active & !flag:c3_llegada", "once": "c3_llegada", "d": "c3_llegada"}],
  bosses=[{"id": "centinela_1", "kind": "mantenimiento", "area": [30, 14, 10, 9], "at": [33, 17],
           "if": "flag:c3_registro", "intro": "c3_centinela", "again": "c3_centinela_otra",
           "outro": "c3_centinela_fin", "reward": {"circuito": 2, "chatarra": 3}}],
  markers={
      "A": {"kind": "spawn"},
      "L": {"kind": "warp", "to": "luma", "at": "H", "dy": 1, "dir": "down", "style": "cave"},
      "H": {"kind": "prop", "sprite": "hatch", "frame": 0, "cond": "!flag:c3_compuerta", "d": "olv_compuerta"},
      "e": {"kind": "npc", "char": "elias", "face": "up", "cond": EQUIPO_C3, "talk": [{"d": "c3_elias_dentro"}]},
      "n": {"kind": "npc", "char": "nara", "face": "up", "cond": EQUIPO_C3, "talk": [{"d": "c3_nara_dentro"}]},
      "j": {"kind": "npc", "char": "tomi", "face": "up", "cond": EQUIPO_C3, "talk": [{"d": "c3_tomi_dentro"}]},
      "i": {"kind": "npc", "char": "iris", "face": "left", "cond": EQUIPO_C3, "talk": [{"d": "c3_iris_dentro"}]},
      "T": {"kind": "prop", "sprite": "terminal", "talk": [
          {"if": "quest:c3_estacion:active & !flag:c3_registro", "d": "c3_registro"},
          {"d": "olv_terminal"}]},
      "t": {"kind": "prop", "sprite": "terminal_off", "d": "olv_terminal_off"},
      "M": {"kind": "prop", "sprite": "emblem", "d": "olv_emblema"},
      "b": {"kind": "prop", "sprite": "bed", "block": [[0, -1]], "d": "olv_litera"},
      "c": {"kind": "prop", "sprite": "box", "id": "caja_elias_prop", "cond": "!item:caja_elias & !flag:caja_elias_entregada",
            "talk": [{"if": "quest:s_caja:active", "d": "s_caja_encontrar"}, {"d": "olv_caja"}]},
      "x": {"kind": "chest", "item": "circuito", "n": 2},
      "y": {"kind": "chest", "item": "capsula_o2", "n": 2},
      "r": {"kind": "item", "sprite": "res_crystal", "item": "cristal", "n": 2, "respawn": 500},
      "p": {"kind": "item", "sprite": "res_scrap", "item": "chatarra", "n": 2, "respawn": 400},
      "z": {"kind": "hidden", "item": "circuito", "n": 1, "id": "olv_oculto", "quiet": False},
      "K": {"kind": "warp", "to": "cuevas", "at": "A", "dx": 1, "dir": "right", "style": "cave",
            "req": "flag:c3_registro & flag:centinela_1", "fail": "olv_pasaje_cerrado"},
      "P": {"kind": "prop", "sprite": "sign", "d": "olv_cartel"},
      "W": {"kind": "prop", "sprite": "workbench", "d": "olv_banco"},
  })

# ================================================================ CUEVAS DE CRISTAL
c = Canvas(52, 34, seed=404)
c.path([(1, 16), (8, 16)], 2)                  # desde la estación olvidada
c.blob(12, 16, 5, 4)
c.path([(12, 12), (12, 5), (22, 5)], 2)
c.blob(24, 6, 5, 3)                            # gruta norte
c.path([(1, 5), (8, 5), (8, 7), (12, 7)], 2)   # atajo desde el bosque (oeste-norte)
c.path([(16, 17), (26, 17)], 2)
c.blob(28, 17, 6, 5)                           # sala de cristales
c.path([(28, 22), (28, 28), (16, 28)], 2)
c.blob(12, 28, 5, 3)                           # gruta de la concha cantora
c.path([(33, 15), (40, 15), (40, 9), (46, 9)], 2)
c.blob(44, 10, 4, 3)
c.path([(40, 16), (40, 24), (50, 24)], 2)      # salida a la ciudad
c.blob(44, 26, 4, 3)
c.texture(0.15, 0.06)
c.scatter("+", 10, spacious=True)
c.scatter("1", 6, spacious=True)
c.scatter("2", 4, spacious=True)
c.scatter("6", 4, spacious=True)
c.scatter("4", 3, spacious=True)
c.scatter("0", 3, spacious=True)
c.put(0, 16, "W"); c.put(0, 17, "W")           # a la estación olvidada
c.put(1, 16, "A")
c.put(0, 5, "V"); c.put(0, 6, "V")             # al bosque (atajo)
c.put(1, 5, "B")
c.put(51, 24, "Z"); c.put(51, 25, "Z")         # a la ciudad
c.put(11, 29, "q")                             # concha cantora
c.put(13, 27, "Q")
c.put(24, 4, "x"); c.put(46, 9, "y")
c.put(27, 16, "R"); c.put(30, 19, "R"); c.put(43, 26, "R"); c.put(22, 6, "R")
c.put(45, 11, "o"); c.put(15, 15, "o"); c.put(31, 15, "o")
c.put(26, 20, "z")
c.put(38, 15, "P")
CUEVAS = c.rows()

M("cuevas", CUEVAS,
  name="Cuevas de cristal", short="Cuevas", region="cuevas", tileset="cuevas",
  underwater=True, depth=60, o2=1.3, music="cuevas", ambient=0.2, dark=True, dark_color=[0.04, 0.02, 0.09], tint=[0.85, 0.85, 1.05], snow=True,
  pois=[{"name": "Sala de cristales", "at": "R"}, {"name": "Gruta de la concha", "at": "Q"},
        {"name": "Hacia la ciudad", "at": "Z"}],
  spawns=[{"s": "ciegolum", "n": 3}, {"s": "cristacangrejo", "n": 2}, {"s": "lumiluz", "n": 4},
          {"s": "morenita", "n": 1}, {"s": "rayaeco", "n": 1, "area": [22, 12, 14, 10]},
          {"s": "erizon", "n": 2}, {"s": "caracola", "n": 1, "area": [7, 25, 12, 6], "if": "quest:s_concha:done"}],
  on_enter=[{"if": "quest:c4_ciudad:active & !flag:c4_cuevas", "once": "c4_cuevas", "d": "c4_cuevas"}],
  watch=[{"if": "item:concha_cantora & !flag:concha_sonido", "once": "concha_sonido", "d": "s_concha_cueva"}],
  markers={
      "W": {"kind": "warp", "to": "olvidada", "at": "K", "dx": -1, "dir": "left", "style": "cave"},
      "A": {"kind": "spawn"},
      "V": {"kind": "warp", "to": "bosque", "at": "C", "dx": -2, "dir": "left", "style": "cave",
            "req": "flag:luz_l & flag:luz_n & flag:luz_o", "fail": "cuevas_atajo_cerrado"},
      "B": {"kind": "spawn"},
      "Z": {"kind": "warp", "to": "ciudad", "at": "A", "dx": 1, "dir": "right", "style": "cave"},
      "q": {"kind": "item", "item": "concha_cantora", "sprite": "singing_shell", "quiet": False, "id": "cuevas_concha",
            "cond": "quest:s_concha:active"},
      "Q": {"kind": "prop", "sprite": "sign", "d": "cuevas_grabado"},
      "x": {"kind": "chest", "item": "mineral", "n": 3},
      "y": {"kind": "chest", "item": "perla", "n": 2},
      "R": {"kind": "item", "sprite": "res_crystal", "item": "cristal", "n": 2, "respawn": 300},
      "o": {"kind": "item", "sprite": "res_ore", "item": "mineral", "n": 1, "respawn": 300},
      "z": {"kind": "hidden", "item": "cristal", "n": 3, "id": "cuevas_oculto", "quiet": False},
      "P": {"kind": "prop", "sprite": "sign", "d": "cuevas_cartel"},
  })

# ================================================================ CIUDAD DE LAS CORRIENTES
k = Canvas(54, 38, seed=505)
k.path([(1, 20), (8, 20)], 2)                  # desde las cuevas
k.rect(9, 12, 26, 18)                          # plaza principal
k.rect(15, 4, 14, 7)                           # casa de Sena / jardines altos
k.rect(20, 11, 4, 1)
k.rect(35, 15, 6, 2)                           # conducto (pasaje)
k.rect(41, 10, 10, 12)                         # sala del conducto
k.rect(13, 30, 18, 6)                          # jardines bajos (sin corriente hasta la reparación)
k.rect(20, 29, 3, 1)
k.rect(41, 22, 3, 12)                          # túnel de corriente hacia el borde
k.rect(41, 33, 12, 2)
k.texture(0.03, 0.0)
# pavimento ordenado: avenidas en cruz desde la fuente y anillo de la plaza
for x in range(9, 35):
    if k.get(x, 20) == ".":
        k.put(x, 20, ":")
for y in range(4, 36):
    if k.get(21, y) == ".":
        k.put(21, y, ":")
for x in range(17, 26):
    for y in (16, 24):
        if k.get(x, y) == ".":
            k.put(x, y, ",")
for y in range(16, 25):
    for x in (17, 25):
        if k.get(x, y) == ".":
            k.put(x, y, ",")
for (x, y) in [(10, 13), (33, 13), (10, 28), (33, 28)]:
    k.put(x, y, "1")
k.scatter("2", 4, (9, 12, 26, 18), spacious=True)
k.scatter("3", 3, (9, 12, 26, 18), spacious=True)
k.scatter("8", 3, (13, 30, 18, 6), spacious=True)
k.scatter("4", 3, (15, 4, 14, 7), spacious=True)
k.blob(22, 33, 6, 2, '"', 0.2)
k.blob(18, 7, 2, 1, '"', 0.2)
# corriente: empuja hacia arriba (de vuelta a la ciudad) sin botas de anclaje
for y in range(23, 33):
    k.rect(41, y, 3, 1, "^")
k.put(0, 20, "W"); k.put(0, 21, "W")
k.put(1, 20, "A")
k.put(53, 33, "Z"); k.put(53, 34, "Z")         # al borde azul
k.put(46, 11, "U"); k.put(47, 11, ".")         # conducto (32x16)
k.put(45, 13, "s")                             # Sena (guardiana) junto al conducto
k.put(38, 15, "m")                             # Mara presenta al jugador
k.put(36, 16, "Y"); k.put(36, 15, "Y")         # disparador del encuentro
k.put(22, 6, "S")                              # Sena (después)
k.put(25, 5, "B")                              # banco de trabajo
k.put(12, 16, "c")                             # Cora (trueque)
k.put(28, 22, "i"); k.put(17, 18, "u")         # vecinos
k.put(15, 14, "l"); k.put(28, 14, "l"); k.put(15, 26, "l"); k.put(28, 26, "l"); k.put(45, 19, "l")
k.put(21, 20, "F")                             # fuente/mural
k.put(20, 29, "@"); k.put(21, 29, "@"); k.put(22, 29, "@")   # escombros hacia los jardines bajos
k.put(14, 34, "x"); k.put(50, 12, "y")
k.put(29, 33, "g")                             # placa del jardín
k.put(10, 21, "P")
k.put(17, 5, "h"); k.put(26, 9, "o"); k.put(14, 32, "o"); k.put(49, 20, "p")
CIUDAD = k.rows()

LUZ_CIUDAD = [{"if": "flag:conducto_reparado", "sprite": "lamppost"}]
M("ciudad", CIUDAD,
  name="Ciudad de las corrientes", short="Ciudad", region="ciudad", tileset="ciudad",
  underwater=True, depth=80, o2=1.35, music="ciudad", ambient=0.62, tint=[0.9, 1.0, 1.05], caustics=True,
  caustics_strength=0.06, snow=True,
  pois=[{"name": "Plaza", "at": "F"}, {"name": "Conducto dañado", "at": "U"}, {"name": "Trueque de Cora", "at": "c"},
        {"name": "Casa de Sena", "at": "S"}, {"name": "Jardines bajos", "at": "g"}, {"name": "Túnel de corriente", "at": "Z"}],
  spawns=[{"s": "camaron", "n": 2}, {"s": "guardian", "n": 1}, {"s": "ermitano", "n": 2}, {"s": "peine", "n": 2},
          {"s": "rayaluz", "n": 4}, {"s": "pulpin", "n": 1}, {"s": "morenita", "n": 1},
          {"s": "mantaruina", "n": 1, "if": "flag:conducto_reparado"}],
  on_enter=[{"if": "quest:c4_ciudad:active & !flag:c4_llegada", "once": "c4_llegada", "d": "c4_llegada"}],
  markers={
      "W": {"kind": "warp", "to": "cuevas", "at": "Z", "dx": -1, "dir": "left", "style": "cave"},
      "A": {"kind": "spawn"},
      "Z": {"kind": "warp", "to": "borde", "at": "A", "dx": 1, "dir": "right",
            "req": "flag:c4_completo", "fail": "ciudad_tunel_cerrado"},
      "U": {"kind": "prop", "sprite": "conduit", "frame": 0, "frame_if": [{"if": "flag:conducto_reparado", "frame": 1}],
            "talk": [{"if": "flag:conducto_reparado", "d": "ciudad_conducto_ok"},
                     {"if": "flag:c4_sena & item:pieza_conducto", "d": "c4_reparar"},
                     {"if": "flag:c4_sena", "d": "c4_conducto_falta"},
                     {"d": "ciudad_conducto"}]},
      "s": {"kind": "npc", "char": "sena", "face": "left", "cond": "!flag:conducto_reparado",
            "talk": [{"if": "!flag:c4_sena", "d": "c4_sena"}, {"d": "sena_conducto"}]},
      "m": {"kind": "npc", "char": "mara", "face": "right", "cond": "quest:c4_ciudad:active & !flag:c4_completo",
            "talk": [{"if": "!flag:c4_sena", "d": "c4_sena"}, {"d": "mara_ciudad"}]},
      "Y": {"kind": "trigger", "cond": "quest:c4_ciudad:active & !flag:c4_sena", "d": "c4_sena"},
      "S": {"kind": "npc", "char": "sena", "face": "down", "cond": "flag:conducto_reparado", "talk": [
          {"if": "!flag:c4_completo", "d": "c4_sena_gracias"},
          {"if": "ending:A | ending:B | ending:C", "d": "sena_final"},
          {"d": "sena_generico"}]},
      "B": {"kind": "prop", "sprite": "workbench", "d": "ciudad_banco"},
      "c": {"kind": "npc", "char": "cora", "face": "down", "talk": [
          {"if": "flag:c4_sena", "d": "cora_trueque"}, {"d": "cora_desconfia"}]},
      "i": {"kind": "npc", "char": "vecino1", "face": "down", "wander": 2, "talk": [{"d": "ciudad_vecino"}]},
      "u": {"kind": "npc", "char": "vecino2", "face": "right", "wander": 1, "talk": [{"d": "ciudad_vecina"}]},
      "l": {"kind": "prop", "sprite": "lamppost_off", "sprite_if": LUZ_CIUDAD, "d": "ciudad_farol"},
      "F": {"kind": "prop", "sprite": "mural", "d": "ciudad_mural"},
      "x": {"kind": "chest", "item": "aleacion", "n": 2},
      "y": {"kind": "chest", "item": "circuito", "n": 1},
      "g": {"kind": "prop", "sprite": "plaque", "d": "ciudad_jardin"},
      "P": {"kind": "prop", "sprite": "sign", "d": "ciudad_cartel"},
      "h": {"kind": "prop", "sprite": "shelf", "d": "ciudad_estante"},
      "o": {"kind": "item", "sprite": "res_ore", "item": "mineral", "n": 1, "respawn": 300},
      "p": {"kind": "item", "sprite": "res_scrap", "item": "chatarra", "n": 2, "respawn": 300},
  })
