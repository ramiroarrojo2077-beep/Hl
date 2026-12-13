"""Regiones del mapa del océano, comercio y archivos de historia."""

WORLD = {
    "regions": {
        "pelagia": {"name": "Estación Pelagia", "short": "Pelagia", "color": "#e8b84a", "x": 120, "y": 14, "depth": "0 m",
                    "maps": ["pelagia"], "links": ["luma"]},
        "luma": {"name": "Arrecife de Luma", "short": "Luma", "color": "#f07888", "x": 120, "y": 34, "depth": "3-15 m",
                 "maps": ["luma"], "links": ["bosque"]},
        "bosque": {"name": "Bosque sumergido", "short": "Bosque", "color": "#58b858", "x": 178, "y": 44, "depth": "15-35 m",
                   "maps": ["bosque", "refugio"], "links": ["luma", "cuevas"]},
        "olvidada": {"name": "Estación olvidada", "short": "Est. olvidada", "color": "#8a98a8", "x": 70, "y": 52, "depth": "40 m",
                     "maps": ["olvidada"], "links": ["luma", "cuevas"]},
        "cuevas": {"name": "Cuevas de cristal", "short": "Cuevas", "color": "#7a68d8", "x": 44, "y": 74, "depth": "40-70 m",
                   "maps": ["cuevas"], "links": ["olvidada", "ciudad", "bosque"]},
        "ciudad": {"name": "Ciudad de las corrientes", "short": "Ciudad", "color": "#48c8c0", "x": 104, "y": 82, "depth": "60-90 m",
                   "maps": ["ciudad"], "links": ["cuevas", "borde", "bosque"]},
        "borde": {"name": "El borde azul", "short": "Borde azul", "color": "#3a78e8", "x": 160, "y": 92, "depth": "200 m",
                  "maps": ["borde"], "links": ["ciudad", "volcan", "fosa"]},
        "volcan": {"name": "Respiraderos volcánicos", "short": "Volcanes", "color": "#f07838", "x": 210, "y": 104, "depth": "800 m",
                   "maps": ["volcan"], "links": ["borde"]},
        "fosa": {"name": "La fosa", "short": "Fosa", "color": "#6848b8", "x": 140, "y": 112, "depth": "2000 m",
                 "maps": ["fosa", "nucleo"], "links": ["borde"]},
    },
    "watch": [],
}

SHOPS = {
    "ciudad": {"name": "Trueque de Cora", "offers": [
        {"item": "capsula_o2", "n": 2, "cost": {"concha": 3}},
        {"item": "racion", "n": 2, "cost": {"fibra_alga": 2}},
        {"item": "botiquin", "cost": {"perla": 1}},
        {"item": "aleacion", "cost": {"chatarra": 3, "mineral": 1}},
        {"item": "circuito", "cost": {"cristal": 2, "chatarra": 1}},
        {"item": "biogel", "n": 2, "cost": {"perla": 1}},
        {"item": "aletas_turbo", "cost": {"perla": 4, "aleacion": 2}, "once": True, "if": "flag:conducto_reparado"},
        {"item": "tanque_reforzado", "cost": {"perla": 3, "aleacion": 2, "circuito": 1}, "once": True, "if": "flag:conducto_reparado"},
    ]},
}

LORE = {
    "foto_imposible": {"title": "ABYSSDEX: entrada especial", "text":
        "DRAGONCILLO — Fotografía imposible.\n\n"
        "Primer registro fotográfico confirmado. El ejemplar apareció cuando el observador permaneció inmóvil "
        "durante varios minutos en la pradera sur del bosque sumergido.\n\n"
        "Nota de Iris: «Sus aletas imitan hojas de alga. No se esconde de nosotros: se esconde del movimiento. "
        "Quizá el océano entero funcione así: hay cosas que solo aparecen cuando dejamos de correr.»"},
    "doc_corazon": {"title": "Registro: Corazón de la Marea", "text":
        "PROYECTO CORAZÓN DE LA MAREA — Nota de diseño, fase 1.\n\n"
        "Objetivo: conectar los hábitats del sector mediante una red de estaciones capaz de distribuir corrientes "
        "y alertar sobre cambios ambientales.\n\n"
        "El núcleo recibe datos de cada hábitat y ajusta los conductos para mantener el equilibrio. "
        "Las balizas del arrecife sincronizan la red con un pulso triple.\n\n"
        "Emblema del proyecto: un círculo con tres marcas. «Tres hábitats, un solo latido.»\n\n"
        "Supervisión: equipo de ingeniería de la estación de investigación profunda."},
    "doc_protocolo": {"title": "Protocolo de aislamiento", "text":
        "[REGISTRO DE AUDIO TRANSCRITO]\n\n"
        "...los datos de los hábitats no coinciden. El sistema reporta valores contradictorios desde hace once días.\n\n"
        "Se aprueba la medida de emergencia. El núcleo quedará aislado de la red hasta que el ecosistema sea estable.\n\n"
        "*PROTOCOLO DE AISLAMIENTO — EJECUCIÓN AUTOMÁTICA*\n\n"
        "Condición de apertura: ecosistema estable.\n"
        "Condición de revisión: [CAMPO VACÍO]\n\n"
        "Firmas del equipo de ingeniería: 4 de 4. Entre ellas, E. Voss."},
    "doc_elias": {"title": "Nota personal de Elías", "text":
        "Si alguien encuentra esta caja, probablemente ya me fui de esta estación.\n\n"
        "Firmé el protocolo porque tenía miedo. Los datos no tenían sentido y nadie sabía qué hacer. "
        "Aislar el núcleo parecía lo prudente: una pausa, unos días, mientras entendíamos.\n\n"
        "Nadie escribió cuándo debía terminar la pausa. Yo tampoco lo pregunté.\n\n"
        "Me dije que cerrar la puerta era cuidar. Ahora sé que también era huir.\n\n"
        "Si vuelvo algún día, quiero hacerlo para abrirla bien.\n\n— E. V."},
    "doc_ciudad": {"title": "Crónica de la ciudad", "text":
        "Nuestros abuelos llegaron a estas ruinas cuando las corrientes todavía cantaban por los conductos.\n\n"
        "Un día los conductos se callaron. Los jardines se marchitaron y las luces se apagaron una por una.\n\n"
        "Los investigadores de arriba dijeron que volverían con una solución. No volvieron.\n\n"
        "Desde entonces, la ciudad cuida sus propios caminos."},
    "doc_eco": {"title": "Registros de ECO", "text":
        "REGISTRO UNO: el sistema fue creado para distribuir corrientes y alertar sobre cambios ambientales.\n\n"
        "REGISTRO DOS: los datos de los hábitats no coincidieron. El sistema priorizó la seguridad del núcleo.\n\n"
        "REGISTRO TRES: la orden de aislamiento no incluyó una condición de revisión.\n\n"
        "NUEVA INFORMACIÓN RECIBIDA. SOLICITANDO DECISIÓN DE RESTAURACIÓN."},
}

# copia de las bitácoras de la red (F5)
from story_explore import BITACORAS  # noqa: E402
LORE["doc_bitacoras"] = {"title": "Bitácoras de la red", "text": "\n\n".join(
    f"{n}. {lugar.upper()}\n{texto}" for n, (lugar, texto) in BITACORAS.items())}
