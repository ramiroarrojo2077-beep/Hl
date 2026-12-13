"""Zonas profundas: el Borde azul (cap. 5), Respiraderos volcánicos, la Fosa y el Núcleo (cap. 6 y final)."""
from mapdef import M
from canvas import Canvas

# ================================================================ EL BORDE AZUL
b = Canvas(54, 36, seed=606)
b.path([(1, 6), (10, 6)], 2)                   # desde el túnel de la ciudad
b.blob(14, 8, 6, 4)
b.path([(14, 12), (14, 18)], 3)
b.blob(18, 21, 9, 5)                           # llanura de nieve marina
b.path([(26, 20), (36, 20)], 2)
b.blob(39, 19, 5, 4)                           # terminal de ECO
b.path([(20, 26), (20, 32), (30, 32)], 2)      # bajada hacia la fosa
b.blob(33, 31, 4, 2)
b.path([(43, 18), (51, 18)], 2)                # hacia los respiraderos
b.path([(8, 22), (3, 22), (3, 28)], 2)         # cámara del nodo (tras la puerta sónica)
b.blob(5, 30, 3, 2)
b.texture(0.14, 0.05)
b.scatter("1", 5, spacious=True)
b.scatter("2", 4, spacious=True)
b.scatter("4", 4, spacious=True)
b.scatter("6", 3, spacious=True)
b.scatter("0", 3, (10, 5, 34, 26), spacious=True)
b.put(0, 6, "W"); b.put(0, 7, "W")
b.put(1, 6, "A")
b.put(40, 17, "T")                             # terminal de ECO
b.put(38, 19, "j")                             # Tomi
b.put(4, 23, "="); b.put(3, 23, "=")           # puerta sónica
b.put(5, 30, "N")                              # nodo de memoria 2
b.put(53, 18, "V"); b.put(53, 19, "V")         # a los respiraderos
b.put(52, 18, "B")
b.put(36, 33, "F"); b.put(37, 33, ".")         # bajada a la fosa
b.put(36, 32, "C")
b.put(12, 6, "P")
b.put(24, 22, "x"); b.put(44, 21, "y")
b.put(17, 19, "r"); b.put(33, 30, "r"); b.put(8, 9, "o"); b.put(40, 21, "o")
b.put(23, 24, "z")
BORDE = b.rows()

M("borde", BORDE,
  name="El Borde Azul", short="Borde azul", region="borde", tileset="borde",
  underwater=True, depth=200, o2=1.6, pressure=1, music="borde", ambient=0.4, tint=[0.8, 0.9, 1.15], snow=True,
  pois=[{"name": "Terminal de ECO", "at": "T"}, {"name": "Cámara sellada", "at": "N"},
        {"name": "Hacia los respiraderos", "at": "V"}, {"name": "Descenso a la fosa", "at": "F"}],
  spawns=[{"s": "hacha", "n": 3}, {"s": "calamar", "n": 2}, {"s": "pepino", "n": 2}, {"s": "dumbo", "n": 1},
          {"s": "isopodo", "n": 1}, {"s": "peine", "n": 2}, {"s": "ballena", "n": 1, "chance": 0.5},
          {"s": "marelux", "n": 1, "if": "ending:A | ending:B"}],
  on_enter=[{"if": "quest:c5_borde:active & !flag:c5_llegada", "once": "c5_llegada", "d": "c5_llegada"}],
  markers={
      "W": {"kind": "warp", "to": "ciudad", "at": "Z", "dx": -1, "dir": "left"},
      "A": {"kind": "spawn"},
      "T": {"kind": "prop", "sprite": "terminal", "talk": [
          {"if": "quest:c5_borde:active & !flag:eco_contacto", "d": "c5_eco"},
          {"if": "quest:c6_memoria:active", "d": "eco_memoria"},
          {"if": "ending:A | ending:B | ending:C", "d": "eco_final"},
          {"d": "eco_terminal"}]},
      "j": {"kind": "npc", "char": "tomi", "face": "right", "cond": "quest:c5_borde:active & !flag:eco_contacto",
            "talk": [{"d": "c5_tomi_terminal"}]},
      "N": {"kind": "prop", "sprite": "memory_node_off", "id": "nodo_2",
            "sprite_if": [{"if": "flag:nodo_2", "sprite": "memory_node"}],
            "talk": [{"if": "flag:nodo_2", "d": "nodo_ya"},
                     {"if": "quest:c6_memoria:active", "d": "c6_nodo_2"},
                     {"d": "nodo_inactivo"}]},
      "V": {"kind": "warp", "to": "volcan", "at": "A", "dx": 1, "dir": "right"},
      "B": {"kind": "spawn"},
      "F": {"kind": "warp", "to": "fosa", "at": "A", "dy": 1, "dir": "down", "style": "dive"},
      "C": {"kind": "spawn"},
      "P": {"kind": "prop", "sprite": "sign", "d": "borde_cartel"},
      "x": {"kind": "chest", "item": "aleacion", "n": 2},
      "y": {"kind": "chest", "item": "capsula_o2", "n": 3},
      "r": {"kind": "item", "sprite": "res_biogel", "item": "biogel", "n": 1, "respawn": 300},
      "o": {"kind": "item", "sprite": "res_ore", "item": "mineral", "n": 2, "respawn": 300},
      "z": {"kind": "hidden", "item": "perla", "n": 3, "id": "borde_oculto", "quiet": False},
  })

# ================================================================ RESPIRADEROS VOLCÁNICOS
v = Canvas(46, 32, seed=707)
v.path([(1, 16), (8, 16)], 2)
v.blob(13, 16, 6, 6)
v.path([(18, 16), (26, 16)], 2)
v.blob(30, 14, 7, 6)
v.path([(30, 20), (30, 27), (38, 27)], 2)
v.blob(40, 26, 4, 3)                           # cámara del nodo 1
v.path([(13, 10), (13, 4), (24, 4)], 2)
v.blob(27, 5, 4, 2)
v.texture(0.12, 0.06)
for (x, y, rx, ry) in [(31, 13, 2, 2), (11, 18, 2, 1), (26, 5, 1, 1), (38, 24, 1, 1)]:
    v.blob(x, y, rx, ry, "~", 0.1)
v.scatter("1", 6, spacious=True)
v.scatter("2", 4, spacious=True)
v.scatter("7", 4, spacious=True)
v.scatter("0", 4, spacious=True)
v.put(0, 16, "W"); v.put(0, 17, "W")
v.put(1, 16, "A")
v.put(41, 26, "N")
v.put(10, 13, "P")
v.put(28, 5, "x"); v.put(35, 16, "y")
for (x, y) in [(15, 14), (33, 18), (22, 4), (36, 27), (9, 19)]:
    v.put(x, y, "s")
for (x, y) in [(16, 19), (27, 12), (40, 28), (18, 4)]:
    v.put(x, y, "b")
v.put(31, 21, "z")
VOLCAN = v.rows()

M("volcan", VOLCAN,
  name="Respiraderos volcánicos", short="Volcanes", region="volcan", tileset="volcan",
  underwater=True, depth=800, o2=1.7, pressure=1, temp="hot", music="volcan", ambient=0.5, tint=[1.15, 0.9, 0.8], snow=False,
  pois=[{"name": "Cámara del nodo", "at": "N"}],
  spawns=[{"s": "gusano", "n": 3}, {"s": "yeti", "n": 2}, {"s": "brasa", "n": 3}, {"s": "caracol", "n": 1, "area": [34, 22, 10, 8]}],
  markers={
      "W": {"kind": "warp", "to": "borde", "at": "V", "dx": -1, "dir": "left"},
      "A": {"kind": "spawn"},
      "N": {"kind": "prop", "sprite": "memory_node_off", "id": "nodo_1",
            "sprite_if": [{"if": "flag:nodo_1", "sprite": "memory_node"}],
            "talk": [{"if": "flag:nodo_1", "d": "nodo_ya"},
                     {"if": "quest:c6_memoria:active", "d": "c6_nodo_1"},
                     {"d": "nodo_inactivo"}]},
      "P": {"kind": "prop", "sprite": "sign", "d": "volcan_cartel"},
      "x": {"kind": "chest", "item": "obsidiana", "n": 2},
      "y": {"kind": "chest", "item": "azufre", "n": 2},
      "s": {"kind": "item", "sprite": "res_sulfur", "item": "azufre", "n": 1, "respawn": 300},
      "b": {"kind": "item", "sprite": "res_obsidian", "item": "obsidiana", "n": 1, "respawn": 300},
      "z": {"kind": "hidden", "item": "obsidiana", "n": 2, "id": "volcan_oculto", "quiet": False},
  })

# ================================================================ LA FOSA
f = Canvas(44, 40, seed=808)
f.path([(20, 1), (20, 8)], 2)
f.blob(21, 11, 7, 4)
f.path([(14, 13), (8, 13), (8, 22)], 2)
f.blob(9, 25, 6, 4)                            # cámara del nodo 3 (arena del centinela abisal)
f.path([(26, 14), (34, 14), (34, 24)], 2)
f.blob(33, 27, 6, 4)
f.path([(30, 30), (22, 30), (22, 36)], 2)      # hacia el núcleo
f.blob(23, 33, 6, 3)                           # antesala del núcleo (arena del centinela del núcleo)
f.texture(0.12, 0.05)
f.scatter("1", 6, spacious=True)
f.scatter("3", 5, spacious=True)
f.scatter("4", 3, spacious=True)
f.scatter("0", 3, spacious=True)
f.scatter("+", 5, spacious=True)
f.put(20, 0, "W"); f.put(21, 0, "W")
f.put(20, 1, "A")
f.put(8, 27, "N")
f.put(22, 37, "Z"); f.put(23, 37, "Z")
f.put(22, 36, "B")
f.put(18, 9, "P")
f.put(37, 28, "x"); f.put(6, 23, "y")
for (x, y) in [(25, 12), (35, 18), (12, 26), (30, 28)]:
    f.put(x, y, "r")
f.put(36, 26, "z")
FOSA = f.rows()

M("fosa", FOSA,
  name="La Fosa", short="Fosa", region="fosa", tileset="fosa",
  underwater=True, depth=2000, o2=2.0, pressure=2, dark=True, music="fosa", ambient=0.16, dark_color=[0.01, 0.03, 0.09], tint=[0.85, 0.85, 1.2], snow=True,
  pois=[{"name": "Cámara del nodo", "at": "N"}, {"name": "Puerta del núcleo", "at": "Z"}],
  spawns=[{"s": "rape", "n": 2}, {"s": "dragon", "n": 2}, {"s": "corona", "n": 3}, {"s": "lumiluz", "n": 4},
          {"s": "hacha", "n": 2}, {"s": "isopodo", "n": 2}, {"s": "dumbo", "n": 1}, {"s": "pepino", "n": 1}],
  bosses=[{"id": "centinela_2", "kind": "abisal", "area": [3, 21, 13, 9], "at": [10, 24],
           "if": "quest:c6_memoria:active & !flag:nodo_3", "intro": "fosa_centinela", "again": "fosa_centinela_otra",
           "outro": "fosa_centinela_fin", "reward": {"biogel": 2, "circuito": 2}},
          {"id": "centinela_3", "kind": "nucleo", "area": [16, 29, 15, 9], "at": [23, 32],
           "if": "quest:final:active", "intro": "final_centinela", "again": "final_centinela_otra",
           "outro": "final_centinela_fin", "reward": {"aleacion": 2, "perla": 2}}],
  markers={
      "W": {"kind": "warp", "to": "borde", "at": "F", "dy": -1, "dir": "up"},
      "A": {"kind": "spawn"},
      "N": {"kind": "prop", "sprite": "memory_node_off", "id": "nodo_3",
            "sprite_if": [{"if": "flag:nodo_3", "sprite": "memory_node"}],
            "talk": [{"if": "flag:nodo_3", "d": "nodo_ya"},
                     {"if": "quest:c6_memoria:active & !flag:centinela_2", "d": "fosa_nodo_protegido"},
                     {"if": "quest:c6_memoria:active", "d": "c6_nodo_3"},
                     {"d": "nodo_inactivo"}]},
      "Z": {"kind": "warp", "to": "nucleo", "at": "A", "dy": 1, "dir": "down", "style": "dive",
            "req": "flag:c6_completo & flag:centinela_3 | flag:c6_completo & !quest:final:active",
            "fail": "fosa_nucleo_cerrado"},
      "B": {"kind": "spawn"},
      "P": {"kind": "prop", "sprite": "sign", "d": "fosa_cartel"},
      "x": {"kind": "chest", "item": "biogel", "n": 3},
      "y": {"kind": "chest", "item": "capsula_o2", "n": 3},
      "r": {"kind": "item", "sprite": "res_biogel", "item": "biogel", "n": 1, "respawn": 300},
      "z": {"kind": "hidden", "item": "perla", "n": 3, "id": "fosa_oculto", "quiet": False},
  })

# ================================================================ EL NÚCLEO (Corazón de la Marea)
n = Canvas(32, 26, seed=909)
n.rect(13, 1, 6, 4)                            # entrada
n.rect(4, 5, 24, 18)                           # gran sala de máquinas
n.texture(0.08, 0.1)
# tres rutas de luz hacia tres consolas
for y in range(14, 21):
    n.put(15, y, ":"); n.put(16, y, ":")
for x in range(8, 15):
    n.put(x, 12, ":")
for x in range(18, 25):
    n.put(x, 12, ":")
for (x, y) in [(5, 6), (26, 6), (5, 21), (26, 21), (10, 7), (21, 7)]:
    n.put(x, y, "+")
for (x, y) in [(7, 9), (24, 9), (8, 18), (23, 18)]:
    n.put(x, y, "1")
n.put(15, 2, "A")
n.put(15, 0, "W"); n.put(16, 0, "W")
n.put(14, 10, "H")                             # el Corazón (48x48)
n.put(7, 12, "a")                              # consola A: restaurar la red
n.put(15, 21, "b")                             # consola B: red pequeña y segura
n.put(25, 12, "c")                             # consola C: apagar el sistema
n.put(12, 6, "N"); n.put(19, 6, "E"); n.put(11, 15, "I"); n.put(20, 15, "J"); n.put(16, 7, "M")
NUCLEO = n.rows()

EQUIPO_FIN = "quest:final:active & !flag:final_hecho"
M("nucleo", NUCLEO,
  name="Corazón de la Marea", short="Núcleo", region="fosa", tileset="nucleo",
  underwater=True, depth=3000, o2=0.6, pressure=2, music="nucleo", ambient=0.55, tint=[0.9, 1.0, 1.1], snow=False,
  pois=[{"name": "El Corazón", "at": "H"}],
  spawns=[{"s": "marelux", "n": 1, "if": "ending:A | ending:B | ending:C"}, {"s": "lumiluz", "n": 3}],
  on_enter=[{"if": "quest:final:active & !flag:final_llegada", "once": "final_llegada", "d": "final_llegada"}],
  markers={
      "W": {"kind": "warp", "to": "fosa", "at": "Z", "dy": -1, "dir": "up"},
      "A": {"kind": "spawn"},
      "H": {"kind": "prop", "sprite": "heart_core", "block": [[0, -1], [1, -1], [2, -1]], "talk": [
          {"if": "ending:A | ending:B | ending:C", "d": "nucleo_corazon_final"}, {"d": "nucleo_corazon"}]},
      "a": {"kind": "prop", "sprite": "core_console", "talk": [
          {"if": EQUIPO_FIN, "d": "final_consola_a"}, {"d": "nucleo_consola"}]},
      "b": {"kind": "prop", "sprite": "core_console", "talk": [
          {"if": EQUIPO_FIN, "d": "final_consola_b"}, {"d": "nucleo_consola"}]},
      "c": {"kind": "prop", "sprite": "core_console", "talk": [
          {"if": EQUIPO_FIN, "d": "final_consola_c"}, {"d": "nucleo_consola"}]},
      "N": {"kind": "npc", "char": "nara", "face": "down", "cond": EQUIPO_FIN, "talk": [{"d": "final_nara"}]},
      "E": {"kind": "npc", "char": "elias", "face": "down", "cond": EQUIPO_FIN, "talk": [{"d": "final_elias"}]},
      "I": {"kind": "npc", "char": "iris", "face": "right", "cond": EQUIPO_FIN, "talk": [{"d": "final_iris"}]},
      "J": {"kind": "npc", "char": "tomi", "face": "left", "cond": EQUIPO_FIN, "talk": [{"d": "final_tomi"}]},
      "M": {"kind": "npc", "char": "mara", "face": "down", "cond": EQUIPO_FIN, "talk": [{"d": "final_mara"}]},
  })
