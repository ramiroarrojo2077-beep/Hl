"""Consecuencias persistentes de los finales (F7). El mundo cambia según la decisión del núcleo
(ver endings.py para mapas, corrientes, especies y eventos); aquí están las misiones de posfinal
y los diálogos que las acompañan. Cada final tiene la suya, además de la de 30 especies:

  A  e_visitantes  fotografiar 3 especies viajeras que llegaron por las rutas restauradas (Iris)
  B  e_balizas     revisar las 4 balizas de supervisión de la red pequeña (Ruy, Borde azul)
  C  e_fenomenos   presenciar 4 fenómenos de las corrientes naturales (Orin)
"""
from story_common import D, L, N, DO, IF, LABEL, END, Q

BALIZAS = {"cuevas": "Cuevas de cristal", "borde": "Borde azul", "volcan": "Chimeneas volcánicas", "fosa": "Fosa abisal"}

Q("e_visitantes", "Especies viajeras", "side",
  "Las rutas restauradas llevan criaturas a regiones donde no vivían. Iris quiere saber cuáles.",
  [("Fotografiar 3 especies viajeras fuera de su región ({visitantes}/3).", "var:visitantes>=3"),
   "Contarle a Iris dónde las encontraste."],
  rewards=["give:perla:3", "give:botiquin:2", "flag:viajeras_informadas"], chapter="Epílogo")
Q("e_balizas", "Balizas de supervisión", "side",
  "La red pequeña depende de cuatro balizas de supervisión. Ruy necesita que alguien las revise.",
  [("Revisar las 4 balizas de supervisión ({balizas_sup}/4).", "var:balizas_sup>=4"),
   "Informar a Ruy en el Borde azul."],
  rewards=["give:perla:3", "give:circuito:2", "flag:red_supervisada"], chapter="Epílogo")
Q("e_fenomenos", "Corrientes naturales", "side",
  "Sin la red, las corrientes cambian solas. Orin quiere un registro de lo que pasa ahí abajo.",
  [("Presenciar 4 fenómenos de las corrientes naturales ({fenomenos}/4).", "var:fenomenos>=4"),
   "Llevarle el registro a Orin en Pelagia."],
  rewards=["give:perla:3", "give:capsula_o2:3", "flag:fenomenos_registrados"], chapter="Epílogo")

# ---------------------------------------------------------------- B: balizas y Ruy
for mid, lugar in BALIZAS.items():
    D(f"b_baliza_{mid}",
      IF(f"flag:baliza_sup_{mid}", "hecha"),
      DO("sfx:terminal"),
      N(f"Baliza de supervisión — {lugar}. Los sensores esperan una revisión manual."),
      DO(f"flag:baliza_sup_{mid}", "addvar:balizas_sup", "sfx:node", "flash"),
      IF("quest:e_balizas:none", "nueva", "contar"),
      LABEL("nueva"),
      DO("quest:start:e_balizas"),
      LABEL("contar"),
      N("La luz pasa a verde. Balizas revisadas: {balizas_sup}/4."),
      END(),
      LABEL("hecha"),
      N("La baliza transmite en verde. Todo en orden."))

D("ruy_borde",
  IF("quest:e_balizas:done", "despues"),
  IF("quest:e_balizas:active & var:balizas_sup>=4", "entrega"),
  IF("quest:e_balizas:active", "activa"),
  L("tecnico", "normal", "Me mudé aquí para coordinar la supervisión. Cuatro balizas: cuevas, borde, chimeneas y fosa."),
  L("tecnico", "pensativo", "Una red pequeña sólo es segura si alguien la mira. ¿Me das una mano?"),
  DO("quest:start:e_balizas"),
  END(),
  LABEL("activa"),
  L("tecnico", "normal", "Revisadas: {balizas_sup} de 4. Tócalas y espera la luz verde."),
  END(),
  LABEL("entrega"),
  L("tecnico", "feliz", "¡Las cuatro en verde! Por primera vez la red avisa antes de que algo se rompa."),
  DO("quest:done:e_balizas"),
  END(),
  LABEL("despues"),
  L("tecnico", "feliz", "Las balizas informan cada ciclo. Si alguna se apaga, ya sabes a quién llamar."))

# ---------------------------------------------------------------- A: viajeras e Iris
D("e_visitantes_entrega",
  L("iris", "feliz", "¡Tres especies viajeras! Y cada una apareció justo donde una ruta restaurada toca su región."),
  L("iris", "pensativo", "La red no sólo mueve agua. Mueve vida. Habrá que vigilarla con cuidado."),
  DO("quest:done:e_visitantes"))

# ---------------------------------------------------------------- C: fenómenos y Orin
D("e_fenomenos_entrega",
  L("orin", "pensativo", "Cuatro fenómenos. Ninguno se repite igual. Eso es lo que hace el agua cuando nadie la ordena."),
  L("orin", "feliz", "Lo voy a escuchar durante meses. Gracias."),
  DO("quest:done:e_fenomenos"))
