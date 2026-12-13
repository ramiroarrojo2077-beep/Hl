"""Exploración (F5): bitácoras de la red, piedras resonantes, cápsulas de descanso y la misión
"Bitácoras de la red" (entrega a Elías). Las bitácoras adelantan pistas de las revelaciones
de la historia sin contradecir la biblia: la red y su IA de mantenimiento, los tres pulsos,
la orden sin condición de revisión y la idea de que la red escucha datos nuevos."""
from story_common import D, L, N, DO, IF, LABEL, END, CH, Q

BITACORAS = {
    1: ("Arrecife de Luma",
        "Bitácora de instalación, baliza 1. La red mide temperatura y corrientes en todo el sector. Si algo cambia, el sistema avisa. Tres balizas por arrecife: así nunca se queda sorda."),
    2: ("Bosque sumergido",
        "Las algas crecen duras alrededor de los conductos. Pedimos permiso para podarlas. Respuesta del sistema: «esperar a que el ecosistema esté estable». ¿Y quién decide cuándo lo está?"),
    3: ("Estación olvidada",
        "La IA de mantenimiento aprende rápido, pero lee las órdenes al pie de la letra. Le dijimos «no toques la sala tres» y la selló durante un mes. Hay que escribirle con cuidado."),
    4: ("Cuevas de cristal",
        "Los cristales vibran con la señal de prueba: tres pulsos. Si alguna vez escuchas tres pulsos, es la red pidiendo una respuesta."),
    5: ("Ciudad hundida",
        "Los datos de la ciudad no coinciden con los del núcleo. El núcleo dice que todo está en orden. Los vecinos dicen que el agua sabe distinta. Anoto las dos cosas."),
    6: ("Borde azul",
        "La orden de emergencia está lista. Falta una línea: cuándo se revisa. Nadie quiere escribirla hoy. Mañana, dicen. Siempre mañana."),
    7: ("Chimeneas volcánicas",
        "El calor de las chimeneas alimenta la red. Si un día se apaga el núcleo, las corrientes volverán a ser como antes. Para bien y para mal."),
    8: ("Fosa abisal",
        "Si alguien escucha esto: la red no es mala. Sólo hace lo que le dijimos. Si quieren cambiarla, díganselo con datos nuevos. Ella escucha."),
}

for n, (lugar, texto) in BITACORAS.items():
    D(f"bitacora_{n}",
      DO("sfx:terminal"),
      N(f"Una grabadora antigua de la red de hábitats. Etiqueta: «{lugar}»."),
      N(f"«{texto}»"),
      N("—Técnico de turno, red de hábitats."),
      IF(f"flag:bitacora_{n}", "leida"),
      DO(f"flag:bitacora_{n}", "addvar:bitacoras"),
      IF("quest:s_bitacoras:none", "nueva", "contar"),
      LABEL("nueva"),
      DO("quest:start:s_bitacoras"),
      L("player", "pensativo", "Hay más grabadoras como esta repartidas por la red. Elías querría escucharlas."),
      LABEL("contar"),
      N("Bitácoras recuperadas: {bitacoras}/8."),
      END(),
      LABEL("leida"),
      N("Ya copiaste esta bitácora al escáner."))

Q("s_bitacoras", "Bitácoras de la red", "side",
  "Grabadoras del equipo que mantenía la red de hábitats, repartidas por todas las regiones.",
  [("Encontrar las 8 bitácoras antiguas ({bitacoras}/8).", "var:bitacoras>=8"),
   "Llevarle las bitácoras a Elías en Pelagia."],
  rewards=["give:doc_bitacoras", "give:perla:4", "flag:bitacoras_entregadas"])

D("s_bitacoras_entrega",
  L("elias", "sorprendido", "¿Las grabadoras de mantenimiento? Creí que se habían perdido con las estaciones."),
  N("Elías escucha las ocho en silencio. En la sexta se le quiebra la voz."),
  L("elias", "culpable", "«Nadie quiere escribirla hoy»... Yo estaba en esa sala. Pensé que mañana alguien lo haría."),
  L("elias", "triste", "Y mañana se convirtió en treinta años."),
  CH("elias", "serio", "¿Por qué me las traes a mí?", [
      ("Porque eran tus compañeros.", {"goto": "companeros"}),
      ("Porque alguien tiene que escucharlas.", {"goto": "escuchar"}),
  ]),
  LABEL("companeros"),
  L("elias", "pensativo", "Lo eran. Y les debo algo mejor que esconderme en un taller."),
  {"goto": "fin"},
  LABEL("escuchar"),
  L("elias", "serio", "Tienes razón. La red sólo hizo lo que le dijimos. Nosotros nunca escuchamos lo que ella respondía."),
  LABEL("fin"),
  DO("quest:done:s_bitacoras"),
  L("elias", "aliviado", "Las guardaré en el archivo. Toma, son perlas que juntaba para reparar el sonar viejo. Úsalas mejor que yo."))

# ---------------------------------------------------------------- piedras resonantes
D("eco_piedra_toca",
  N("Una roca con vetas azules. Al tocarla, vibra apenas. Quizá responda a un pulso de sonar."))

for mid in ("luma", "cuevas", "volcan"):
    for i in (1, 2, 3):
        D(f"eco_{mid}_{i}",
          IF(f"flag:eco_{mid}_{i}", "ya"),
          DO(f"flag:eco_{mid}_{i}", f"addvar:eco_{mid}", "sfx:door_sonic", "refresh"),
          IF(f"var:eco_{mid}>=3", "abre"),
          N("La piedra devuelve el pulso con un eco grave. Debe haber más piedras como esta cerca."),
          N("Piedras resonando: {eco}/3.".replace("{eco}", "{eco_" + mid + "}")),
          END(),
          LABEL("abre"),
          DO(f"open_gate:{mid}", "shake:2:0.6", "sfx:rumble"),
          N("Las tres piedras resuenan juntas. En algún lugar cercano, una roca agrietada se desmorona."),
          END(),
          LABEL("ya"),
          N("La piedra todavía vibra con el último pulso."))

# ---------------------------------------------------------------- cápsulas de descanso
D("capsula_descanso",
  CH(None, None, "Una cápsula-refugio de la red, todavía con aire y calefacción. ¿Descansar aquí?", [
      ("Descansar", {"do": ["rest"]}),
      ("Seguir explorando", {"end": True}),
  ]))
