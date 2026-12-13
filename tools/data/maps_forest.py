"""Bosque sumergido (capítulo 2): refugio de las luces verdes, sendero de algas endurecidas,
puerta enterrada, vivero de Abel, ruta oscura de Mara (atajo a las cuevas)."""
from mapdef import M
from canvas import Canvas

c = Canvas(48, 32, seed=202)
# entrada oeste (desde Luma) y claro central
c.path([(1, 15), (8, 15)], 2)
c.blob(15, 16, 9, 6)
# refugio al noroeste
c.blob(10, 7, 6, 4)
c.path([(10, 10), (12, 12)], 3)
# sendero norte (bloqueado por tres matas de alga endurecida)
c.path([(16, 6), (24, 6), (24, 3), (34, 3), (34, 7), (40, 7)], 2)
c.blob(42, 7, 4, 3)           # claro de la puerta enterrada
# pradera sur (dragoncillo) y vivero de Abel
c.blob(13, 26, 8, 4)
c.path([(14, 21), (14, 24)], 3)
c.blob(31, 24, 7, 5)          # vivero
c.path([(22, 18), (28, 22)], 2)
# ruta oscura este (luces de Mara) hacia el atajo de las cuevas
c.path([(24, 15), (31, 15), (31, 13), (40, 13), (40, 17), (45, 17)], 2)
c.path([(45, 17), (46, 17)], 1)
c.texture(0.16, 0.05)
# praderas de algas
for (x, y, rx, ry) in [(13, 26, 6, 3), (20, 14, 3, 2), (9, 17, 2, 1), (35, 26, 3, 1), (42, 9, 2, 1)]:
    c.blob(x, y, rx, ry, '"', 0.3)
# obstáculos del bosque
c.scatter("1", 6, (2, 10, 26, 12), spacious=True)
c.scatter("2", 4, (2, 2, 46, 28), spacious=True)
c.scatter("3", 4, (20, 18, 20, 12), spacious=True)
c.scatter("5", 4, (2, 2, 46, 28), spacious=True)
c.scatter("6", 3, (2, 18, 40, 12), spacious=True)
c.scatter("0", 2, (5, 12, 20, 10), spacious=True)

# --- marcadores fijos
c.put(0, 15, "W")                 # warp a Luma
c.put(9, 4, "Q"); c.put(10, 4, ".")   # cápsula-refugio (32x32)
c.put(10, 5, "R")                 # puerta del refugio
c.rect(9, 5, 1, 1, "."); c.rect(11, 5, 1, 1, ".")
c.put(8, 7, "m")                  # Mara (encuentro)
for _x in range(6, 16):
    if c.get(_x, 10) in ".,:":
        c.put(_x, 10, "Y")         # disparadores del encuentro
c.put(13, 9, "S")                 # cartel
c.put(6, 6, "g"); c.put(14, 6, "g")   # farolas verdes
# tres matas endurecidas sobre el sendero norte
c.put(18, 6, "&"); c.put(18, 7, "2")
c.put(24, 4, "&"); c.put(25, 4, "2")
c.put(34, 5, "&"); c.put(35, 5, "2")
c.put(42, 5, "G")                 # puerta enterrada (32x32)
c.put(43, 5, ".")
c.put(40, 7, "d")                 # registro del proyecto
c.put(45, 8, "x")                # cofre
# vivero: tres válvulas
c.put(27, 22, "J"); c.put(33, 21, "u"); c.put(35, 27, "w")
# ruta oscura: tres postes para las balizas de Mara
c.put(28, 15, "l"); c.put(36, 13, "n"); c.put(41, 16, "o")
c.put(46, 17, "@"); c.put(47, 17, "C")
# recursos
c.scatter("k", 6, (2, 2, 44, 28), spacious=True)
c.scatter("b", 3, (25, 18, 18, 12), spacious=True)
c.scatter("s", 3, (2, 10, 26, 20), spacious=True)
c.scatter("p", 2, (30, 2, 16, 14), spacious=True)
c.put(20, 27, "z")                # perla escondida en la pradera
BOSQUE = c.rows()

LUZ = "flag:luz_l & flag:luz_n & flag:luz_o"


def poste(fl):
    return {"kind": "prop", "sprite": "lamppost_off", "id": "poste_" + fl,
            "sprite_if": [{"if": "flag:" + fl, "sprite": "lamppost"}],
            "talk": [{"if": "flag:" + fl, "d": "s_luces_poste_ok"},
                     {"if": "quest:s_luces:active & item:baliza_portatil", "d": "s_luces_poner_" + fl[-1]},
                     {"if": "quest:s_luces:active", "d": "s_luces_falta"},
                     {"d": "bosque_poste"}]}


def valvula(n):
    return {"kind": "prop", "sprite": "valve", "id": "valvula_" + n, "frame": 0,
            "frame_if": [{"if": "flag:valvula_" + n, "frame": 1}],
            "talk": [{"if": "flag:valvula_" + n, "d": "s_jardin_valvula_ok"},
                     {"if": "quest:s_jardin:active & item:llave_valvula", "d": "s_jardin_valvula_" + n},
                     {"d": "bosque_valvula"}]}


M("bosque", BOSQUE,
  name="Bosque Sumergido", short="Bosque", region="bosque", tileset="bosque",
  underwater=True, depth=24, o2=1.15, music="bosque", ambient=0.82, tint=[0.86, 1.0, 0.9],
  caustics=True, caustics_strength=0.1, rays=0.07, snow=True,
  pois=[{"name": "Refugio de las Luces Verdes", "at": "R"}, {"name": "Puerta enterrada", "at": "G"},
        {"name": "Vivero de Abel", "at": "J"}, {"name": "Ruta de las luces", "at": "l"}],
  spawns=[
      {"s": "musgoral", "n": 3}, {"s": "pulpin", "n": 2}, {"s": "erizon", "n": 2},
      {"s": "babosin", "n": 2}, {"s": "cabrilla", "n": 2, "area": [28, 18, 14, 12]},
      {"s": "pinzarena", "n": 2}, {"s": "medulina", "n": 2},
      {"s": "dragoncillo", "n": 1, "area": [6, 23, 15, 6]},
  ],
  watch=[
      {"if": "quest:c2_bosque:active & step:c2_bosque>=2 & var:algas_cortadas>=3 & !flag:c2_sendero_libre",
       "once": "c2_sendero_libre", "d": "c2_sendero_libre"},
  ],
  on_enter=[
      {"if": "quest:c2_bosque:active & !flag:c2_bosque_llegada", "once": "c2_bosque_llegada", "d": "c2_bosque_llegada"},
  ],
  markers={
      "W": {"kind": "warp", "to": "luma", "at": "F", "dx": -1, "dir": "left"},
      "R": {"kind": "warp", "to": "refugio", "at": "D", "dy": -1, "dir": "up", "style": "door",
            "d_if": [{"if": "quest:c2_bosque:active & !flag:c2_mara", "d": "c2_refugio_cerrado"}]},
      "Q": {"kind": "prop", "sprite": "shelter_pod", "d": "bosque_refugio"},
      "m": {"kind": "npc", "char": "mara", "face": "right", "cond": "!flag:c2_mara", "talk": [{"d": "c2_mara"}]},
      "Y": {"kind": "trigger", "cond": "quest:c2_bosque:active & !flag:c2_mara", "d": "c2_mara"},
      "S": {"kind": "prop", "sprite": "sign", "d": "bosque_cartel"},
      "g": {"kind": "prop", "sprite": "lamppost", "d": "bosque_farola"},
      "G": {"kind": "prop", "sprite": "ruin_gate", "frame": 0, "d": "bosque_puerta_enterrada"},
      "d": {"kind": "item", "item": "doc_corazon", "quiet": False, "id": "bosque_doc_corazon", "cond": "quest:c2_bosque:active | quest:c2_bosque:done"},
      "x": {"kind": "chest", "item": "biogel", "n": 3},
      "J": valvula("1"), "u": valvula("2"), "w": valvula("3"),
      "l": poste("luz_l"), "n": poste("luz_n"), "o": poste("luz_o"),
      "C": {"kind": "warp", "to": "cuevas", "at": "B", "dx": 1, "dir": "right", "style": "cave",
            "req": LUZ, "fail": "bosque_atajo_cerrado"},
      "k": {"kind": "item", "sprite": "res_kelp", "item": "fibra_alga", "n": 2, "respawn": 200},
      "b": {"kind": "item", "sprite": "res_biogel", "item": "biogel", "n": 1, "respawn": 300},
      "s": {"kind": "item", "sprite": "res_shells", "item": "concha", "n": 2, "respawn": 240},
      "p": {"kind": "item", "sprite": "res_scrap", "item": "chatarra", "n": 1, "respawn": 400},
      "z": {"kind": "hidden", "item": "perla", "n": 2, "id": "bosque_perla", "quiet": False},
  })
