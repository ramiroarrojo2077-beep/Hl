"""Objetos de THE DEEP: datos (data/items.json, data/recipes.json) e iconos 16x16 (assets/sprites/items.png)."""
import json
import math
import os

from px import Canvas, hexc, shade, hue_shift_dark, ROOT

OUT = hexc("#141420")

# id: (nombre, categoría, descripción, extras)
ITEMS = {
    # materiales
    "concha": ("Concha", "material", "Concha vacía del arrecife. Su nácar sirve para sellar equipos.", {}),
    "fibra_alga": ("Fibra de alga", "material", "Fibras resistentes de alga gigante. Se trenzan para hacer cuerdas y juntas.", {}),
    "chatarra": ("Chatarra", "material", "Restos metálicos de equipos antiguos. Tomi dice que todo sirve para algo.", {}),
    "cristal": ("Cristal lumínico", "material", "Cristal que guarda luz de las cuevas. Alimenta lámparas y sensores.", {}),
    "mineral": ("Mineral de hierro", "material", "Roca con vetas de hierro. Base de los tanques y trajes reforzados.", {}),
    "perla": ("Perla", "material", "Perla brillante. Muy valorada en la ciudad de las corrientes.", {}),
    "biogel": ("Biogel", "material", "Gel luminoso de origen biológico. Tiene propiedades curativas.", {}),
    "obsidiana": ("Obsidiana", "material", "Vidrio volcánico. Aísla del calor y de la presión.", {}),
    "azufre": ("Azufre", "material", "Cristales amarillos de las fuentes termales.", {}),
    "circuito": ("Circuito antiguo", "material", "Placa de la red de estaciones. Todavía conduce energía.", {}),
    "aleacion": ("Aleación antigua", "material", "Metal ligero y resistente de las ruinas. Nadie sabe cómo se fabricó.", {}),
    # consumibles
    "capsula_o2": ("Cápsula de O2", "consumible", "Recupera 50 de oxígeno al instante.", {"use": {"o2": 50}}),
    "racion": ("Ración de algas", "consumible", "Recupera 40 de energía. Sabe mejor de lo que parece.", {"use": {"energy": 40}}),
    "sopa": ("Sopa marina", "consumible", "Receta de Mara. Recupera 80 de energía y 20 de salud.", {"use": {"energy": 80, "health": 20}}),
    "botiquin": ("Botiquín", "consumible", "Recupera 50 de salud.", {"use": {"health": 50}}),
    # herramientas (objetos clave)
    "camara": ("Cámara-escáner", "herramienta", "Fotografía y registra criaturas en la ABYSSDEX. Acércate y pulsa A.", {"key": True}),
    "sonar": ("Módulo de sonar", "herramienta", "Emite un pulso que revela objetos ocultos y criaturas escondidas. Botón SONAR.", {"key": True}),
    "sonar_res": ("Sonar resonante", "herramienta", "Mejora del sonar: su pulso triple abre puertas sónicas y activa nodos de memoria.", {"key": True}),
    "radiobaliza": ("Radiobaliza", "herramienta", "Llama al minisubmarino de Pelagia. Úsala fuera de la estación para volver a casa.", {"key": True, "use": {"dialogue": "sub_llamar"}}),
    "cortador": ("Cortador de algas", "herramienta", "Corta las algas endurecidas que bloquean los senderos.", {"key": True}),
    "lampara": ("Lámpara de profundidad", "herramienta", "Ilumina las zonas oscuras. Permite entrar a cuevas y fosas. Se puede apagar desde la mochila: algunas especies sólo se acercan a oscuras.", {"key": True, "stats": {"light": 64}, "use": {"toggle": "lamp"}}),
    "botas_anclaje": ("Botas de anclaje", "herramienta", "Te mantienen firme: puedes caminar contra las corrientes.", {"key": True}),
    "modulo_termico": ("Módulo térmico", "herramienta", "Regula la temperatura del traje en aguas muy calientes o heladas.", {"key": True, "stats": {"thermal": 1}}),
    # equipo
    "tanque_basico": ("Tanque básico", "equipo", "Tanque de prácticas de Pelagia. Capacidad: 100.", {"slot": "tank", "stats": {"o2": 100}}),
    "tanque_reforzado": ("Tanque reforzado", "equipo", "Más oxígeno para expediciones largas. Capacidad: 160.", {"slot": "tank", "stats": {"o2": 160}}),
    "tanque_abisal": ("Tanque abisal", "equipo", "Tanque de alta presión. Capacidad: 240.", {"slot": "tank", "stats": {"o2": 240}}),
    "traje_basico": ("Traje básico", "equipo", "Traje de buceo estándar. Resiste hasta 40 m.", {"slot": "suit", "stats": {"pressure": 0}}),
    "traje_reforzado": ("Traje reforzado", "equipo", "Placas de aleación. Resiste la presión del Borde Azul.", {"slot": "suit", "stats": {"pressure": 1}}),
    "traje_abisal": ("Traje abisal", "equipo", "Traje de obsidiana y aleación. Resiste la presión de la fosa.", {"slot": "suit", "stats": {"pressure": 2}}),
    "aletas_basicas": ("Aletas básicas", "equipo", "Aletas de goma. Hacen su trabajo.", {"slot": "fins", "stats": {"speed": 0.0}}),
    "aletas_turbo": ("Aletas turbo", "equipo", "Aletas con canales de fibra. Nadas un 25% más rápido.", {"slot": "fins", "stats": {"speed": 0.25}}),
    # especiales de historia
    "modulo_baliza": ("Módulo de memoria", "especial", "Módulo de una baliza del arrecife. Guarda datos de sincronización.", {"stack": 3, "key": True}),
    "fragmento_emblema": ("Fragmento con emblema", "especial", "Metal con un círculo y tres marcas. Mara lo encontró junto a una puerta enterrada.", {"key": True}),
    "concha_cantora": ("Concha que canta", "especial", "Suena cuando pasa una corriente: tres notas, como la señal.", {"key": True}),
    "caja_elias": ("Caja de registros", "especial", "Caja personal de Elías, olvidada en la estación.", {"key": True}),
    "llave_valvula": ("Llave de válvula", "especial", "Herramienta del jardinero Abel para abrir las válvulas del vivero.", {"key": True}),
    "baliza_portatil": ("Baliza portátil", "especial", "Pequeña baliza luminosa para marcar rutas peligrosas.", {}),
    "pieza_conducto": ("Pieza de conducto", "especial", "Repuesto para el conducto dañado de la ciudad.", {"key": True}),
    "semillas_coral": ("Semillas de coral", "especial", "Regalo de Abel. Plantalas en Pelagia y crecerá un jardín.", {"key": True}),
    # archivos de historia
    "doc_corazon": ("Registro: Corazón de la Marea", "archivo", "Registro hallado en el bosque.", {"key": True, "read": "doc_corazon"}),
    "doc_protocolo": ("Protocolo de aislamiento", "archivo", "Archivo de la estación olvidada.", {"key": True, "read": "doc_protocolo"}),
    "doc_elias": ("Nota de Elías", "archivo", "Nota personal encontrada en su caja.", {"key": True, "read": "doc_elias"}),
    "doc_bitacoras": ("Bitácoras de la red", "archivo", "Copia de las ocho grabaciones del equipo de mantenimiento.", {"key": True, "read": "doc_bitacoras"}),
    "doc_ciudad": ("Crónica de la ciudad", "archivo", "Historia de la ciudad de las corrientes.", {"key": True, "read": "doc_ciudad"}),
    "doc_eco": ("Registros de ECO", "archivo", "Los tres registros de memoria recuperados.", {"key": True, "read": "doc_eco"}),
    # armas contra máquinas (al final para no mover los iconos anteriores)
    "arpon": ("Arpón de servicio", "herramienta", "Arpón del antiguo equipo de mantenimiento, con cable de retorno. Desactiva máquinas y alcanza objetos lejanos. Botón ARPÓN. A las criaturas no las lastima: sólo las asusta.", {"key": True}),
    "arpon_electrico": ("Arpón eléctrico", "herramienta", "Arpón con carga de cristal: hace el doble de daño a las máquinas y las aturde un instante. Botón ARPÓN.", {"key": True}),
}

RECIPES = {
    "capsula_o2": {"out": "capsula_o2", "n": 1, "in": {"concha": 2, "fibra_alga": 1}, "unlock": "default"},
    "racion": {"out": "racion", "n": 2, "in": {"fibra_alga": 3}, "unlock": "default"},
    "botiquin": {"out": "botiquin", "n": 1, "in": {"biogel": 2, "fibra_alga": 1}, "unlock": "story"},
    "sopa": {"out": "sopa", "n": 1, "in": {"fibra_alga": 2, "concha": 1, "perla": 1}, "unlock": "story"},
    "cortador": {"out": "cortador", "n": 1, "in": {"chatarra": 2, "fibra_alga": 3}, "unlock": "story"},
    "lampara": {"out": "lampara", "n": 1, "in": {"cristal": 3, "chatarra": 2, "circuito": 1}, "unlock": "story"},
    "tanque_reforzado": {"out": "tanque_reforzado", "n": 1, "in": {"chatarra": 3, "mineral": 2, "concha": 2}, "unlock": "story"},
    "traje_reforzado": {"out": "traje_reforzado", "n": 1, "in": {"aleacion": 2, "fibra_alga": 3, "mineral": 2}, "unlock": "story"},
    "modulo_termico": {"out": "modulo_termico", "n": 1, "in": {"mineral": 2, "circuito": 2, "cristal": 2}, "unlock": "story"},
    "tanque_abisal": {"out": "tanque_abisal", "n": 1, "in": {"aleacion": 2, "mineral": 3, "biogel": 2}, "unlock": "story"},
    "traje_abisal": {"out": "traje_abisal", "n": 1, "in": {"obsidiana": 3, "aleacion": 2, "azufre": 2}, "unlock": "story"},
    "sonar_res": {"out": "sonar_res", "n": 1, "in": {"cristal": 2, "circuito": 2, "perla": 1}, "unlock": "story"},
    "aletas_turbo": {"out": "aletas_turbo", "n": 1, "in": {"fibra_alga": 4, "chatarra": 2, "perla": 2}, "unlock": "story"},
    "baliza_portatil": {"out": "baliza_portatil", "n": 1, "in": {"chatarra": 1, "cristal": 1}, "unlock": "story"},
    "pieza_conducto": {"out": "pieza_conducto", "n": 1, "in": {"chatarra": 3, "aleacion": 1, "circuito": 1}, "unlock": "story"},
    "arpon_electrico": {"out": "arpon_electrico", "n": 1, "in": {"chatarra": 3, "circuito": 2, "cristal": 2}, "unlock": "story"},
}


def icon(iid):
    c = Canvas(16, 16)
    k = iid
    M, MD, ML = hexc("#8a98a8"), hexc("#5a6878"), hexc("#c8d4e0")
    B, BD = hexc("#e8b84a"), hexc("#9c6c24")
    if k == "concha":
        s = hexc("#f8c8a8")
        c.poly([(2, 12), (8, 3), (14, 12)], s)
        for x in range(3, 14, 2):
            c.line(8, 4, x, 12, shade(s, 0.78))
        c.hline(3, 13, 12, shade(s, 0.6))
        c.rect(6, 12, 4, 2, shade(s, 0.85))
    elif k == "fibra_alga":
        g = hexc("#58a848")
        for i in range(4):
            c.line(3 + i * 2, 14, 7 + i * 2, 2, g if i % 2 else shade(g, 1.25))
        c.rect(4, 7, 9, 2, hexc("#c8a868"))
    elif k == "chatarra":
        c.poly([(2, 12), (5, 4), (11, 6), (9, 13)], M)
        c.line(5, 4, 9, 13, ML)
        c.ellipse(12, 11, 2.5, 2.5, MD)
        c.set(12, 11, ML)
    elif k == "cristal":
        a = hexc("#78e8f8")
        c.poly([(5, 14), (4, 6), (8, 1), (12, 6), (11, 14)], a)
        c.line(8, 2, 8, 13, hexc("#e8ffff"))
        c.line(5, 7, 8, 13, shade(a, 0.75))
    elif k == "mineral":
        r = hexc("#6a6a7a")
        c.ellipse(8, 9, 6.5, 5, r)
        c.ellipse(7, 7, 3.5, 2, shade(r, 1.25))
        for (x, y) in [(5, 9), (9, 11), (11, 7)]:
            c.rect(x, y, 2, 1, hexc("#d88848"))
    elif k == "perla":
        c.ellipse(8, 9, 5, 5, hexc("#e8e8f8"))
        c.ellipse(7, 7, 2, 2, hexc("#ffffff"))
        c.ellipse(9, 11, 2, 1.5, hexc("#b8b8d8"))
    elif k == "biogel":
        g = hexc("#48f8c8")
        c.rect(5, 3, 6, 2, MD)
        c.rect(4, 5, 8, 9, hexc("#a8d8e8"))
        c.rect(5, 8, 6, 5, g)
        c.set(6, 9, hexc("#e8fff8"))
    elif k == "obsidiana":
        c.poly([(3, 14), (6, 4), (10, 2), (13, 14)], hexc("#2a2038"))
        c.line(7, 4, 10, 12, hexc("#8a78b8"))
    elif k == "azufre":
        y = hexc("#e8d838")
        c.poly([(3, 13), (5, 6), (8, 9), (10, 3), (13, 13)], y)
        c.line(10, 4, 11, 12, hexc("#fff8a0"))
    elif k == "circuito":
        c.rect(2, 3, 12, 10, hexc("#2a7a4a"))
        c.hline(3, 12, 6, B)
        c.vline(9, 4, 11, B)
        c.rect(5, 8, 3, 3, hexc("#202428"))
        c.set(11, 4, hexc("#f85858"))
    elif k == "aleacion":
        a = hexc("#a8c8c8")
        c.poly([(2, 10), (6, 5), (14, 5), (10, 10)], a)
        c.poly([(2, 10), (10, 10), (10, 13), (2, 13)], shade(a, 0.7))
        c.poly([(10, 10), (14, 5), (14, 8), (10, 13)], shade(a, 0.85))
        c.line(6, 6, 12, 6, hexc("#58e8d8"))
    elif k == "capsula_o2":
        c.rect(5, 2, 6, 12, hexc("#58b8f8"))
        c.rect(5, 2, 6, 3, ML)
        c.rect(6, 6, 2, 6, hexc("#b8e8ff"))
        c.ascii(["#.#", "###", "#.#"], {"#": hexc("#ffffff")}, 7, 8)
    elif k == "racion":
        c.rect(2, 6, 12, 7, hexc("#5a9a48"))
        c.rect(2, 6, 12, 2, hexc("#88c858"))
        c.rect(5, 8, 6, 3, hexc("#f8e8b0"))
    elif k == "sopa":
        c.ellipse(8, 10, 6, 4, hexc("#c87848"))
        c.ellipse(8, 8, 5, 2, hexc("#f8b858"))
        c.set(6, 8, hexc("#58a848"))
        c.set(10, 8, hexc("#f85858"))
        c.line(6, 5, 7, 2, hexc("#e8e8f0"))
        c.line(10, 5, 9, 2, hexc("#e8e8f0"))
    elif k == "botiquin":
        c.rect(2, 4, 12, 10, hexc("#f0f0f0"))
        c.rect(6, 2, 4, 3, MD)
        c.rect(7, 6, 2, 6, hexc("#e84848"))
        c.rect(5, 8, 6, 2, hexc("#e84848"))
    elif k == "camara":
        c.rect(2, 5, 12, 8, hexc("#3a4a5a"))
        c.rect(4, 3, 4, 2, hexc("#3a4a5a"))
        c.ellipse(8, 9, 3, 3, ML)
        c.ellipse(8, 9, 1.6, 1.6, hexc("#2a88c8"))
        c.set(12, 6, hexc("#f85858"))
    elif k == "radiobaliza":
        body = hexc("#e87838")
        c.rect(4, 6, 8, 8, body)
        c.rect(5, 7, 6, 3, hexc("#283848"))
        c.hline(6, 9, 8, hexc("#58f878"))
        c.rect(5, 11, 2, 2, shade(body, 0.7))
        c.rect(9, 11, 2, 2, shade(body, 0.7))
        c.line(10, 6, 12, 1, M)
        c.set(12, 1, hexc("#f85858"))
        c.set(13, 2, hexc("#f8a8a8"))
    elif k in ("sonar", "sonar_res"):
        col = hexc("#58f878") if k == "sonar" else hexc("#58e8d8")
        c.ellipse(8, 9, 6, 5, MD)
        c.ellipse(8, 9, 4.5, 3.5, hexc("#0a2014"))
        c.ellipse(8, 9, 3, 2, col, fill=False)
        c.set(8, 9, col)
        if k == "sonar_res":
            for (x, y) in [(8, 2), (2, 13), (14, 13)]:
                c.set(x, y, col)
    elif k == "cortador":
        c.line(3, 13, 10, 6, MD)
        c.line(4, 13, 11, 6, MD)
        c.poly([(9, 7), (14, 2), (12, 8)], ML)
        c.poly([(9, 7), (14, 9), (11, 5)], M)
        c.rect(2, 12, 3, 3, hexc("#e8782a"))
    elif k == "lampara":
        c.rect(4, 7, 6, 7, MD)
        c.poly([(9, 6), (14, 3), (14, 13), (9, 10)], M)
        c.rect(13, 4, 2, 9, hexc("#f8f0a0"))
        c.rect(4, 5, 3, 2, B)
    elif k == "botas_anclaje":
        bt = hexc("#4a5a7a")
        c.rect(4, 2, 5, 9, bt)
        c.rect(4, 10, 10, 4, bt)
        c.hline(4, 13, 13, hexc("#2a3448"))
        c.rect(5, 6, 3, 2, B)
        c.rect(10, 11, 3, 2, hexc("#8a98a8"))
    elif k == "modulo_termico":
        c.rect(2, 4, 12, 9, MD)
        c.rect(3, 5, 10, 7, hexc("#2a3038"))
        c.vline(6, 6, 10, hexc("#f86828"))
        c.vline(9, 6, 10, hexc("#78d8f8"))
        c.set(11, 6, hexc("#58f878"))
    elif k.startswith("tanque"):
        col = {"tanque_basico": hexc("#e8d048"), "tanque_reforzado": hexc("#e87838"), "tanque_abisal": hexc("#5878d8")}[k]
        c.rect(5, 3, 6, 11, col)
        c.ellipse(8, 3, 3, 1.5, shade(col, 1.2))
        c.rect(7, 1, 2, 2, MD)
        c.vline(6, 4, 12, shade(col, 1.3))
        c.hline(5, 10, 9, shade(col, 0.7))
    elif k.startswith("traje"):
        col = {"traje_basico": hexc("#2e8c9c"), "traje_reforzado": hexc("#8a9aa8"), "traje_abisal": hexc("#3a3048")}[k]
        c.rect(5, 2, 6, 9, col)
        c.rect(3, 3, 2, 6, col)
        c.rect(11, 3, 2, 6, col)
        c.rect(5, 11, 2, 4, col)
        c.rect(9, 11, 2, 4, col)
        c.hline(5, 10, 5, hexc("#f0c040"))
        if k != "traje_basico":
            c.rect(6, 7, 4, 2, shade(col, 1.3))
    elif k.startswith("aletas"):
        col = hexc("#f0c040") if k == "aletas_basicas" else hexc("#e85898")
        c.poly([(2, 4), (6, 4), (8, 14), (1, 12)], col)
        c.poly([(9, 4), (13, 4), (15, 12), (9, 14)], col)
        if k == "aletas_turbo":
            c.line(4, 6, 4, 12, hexc("#58e8d8"))
            c.line(11, 6, 12, 12, hexc("#58e8d8"))
    elif k == "modulo_baliza":
        c.rect(3, 3, 10, 10, MD)
        c.rect(4, 4, 8, 8, hexc("#1a3a3a"))
        c.ellipse(8, 8, 2.5, 2.5, hexc("#48f8c8"))
        c.hline(4, 11, 13, B)
    elif k == "fragmento_emblema":
        c.poly([(2, 4), (12, 2), (14, 12), (4, 14)], M)
        c.ellipse(8, 8, 3.5, 3.5, hexc("#3aa8a0"), fill=False)
        c.set(8, 8, hexc("#58e8d8"))
        for (x, y) in [(8, 3), (4, 11), (12, 11)]:
            c.set(x, y, hexc("#58e8d8"))
    elif k == "concha_cantora":
        s = hexc("#f8b8d8")
        c.poly([(3, 12), (8, 2), (13, 12)], s)
        for x in range(4, 13, 2):
            c.line(8, 3, x, 12, shade(s, 0.75))
        c.set(13, 3, hexc("#ffffff"))
        c.set(14, 5, hexc("#d8f8ff"))
    elif k == "caja_elias":
        c.rect(2, 5, 12, 9, hexc("#7a5a3a"))
        c.rect(2, 5, 12, 3, hexc("#9a7a52"))
        c.rect(6, 7, 4, 3, M)
    elif k == "llave_valvula":
        c.line(3, 13, 10, 6, M)
        c.line(4, 13, 11, 6, ML)
        c.ellipse(11, 5, 3, 3, M, fill=False)
    elif k == "baliza_portatil":
        c.rect(7, 6, 2, 8, M)
        c.ellipse(8, 5, 3, 3, hexc("#f8e8a0"))
        c.rect(5, 13, 6, 2, MD)
    elif k == "pieza_conducto":
        c.rect(2, 5, 12, 6, B)
        c.rect(2, 5, 12, 2, shade(B, 1.3))
        c.rect(5, 4, 2, 8, BD)
        c.rect(10, 4, 2, 8, BD)
    elif k == "semillas_coral":
        c.ellipse(8, 10, 5, 4, hexc("#c8a878"))
        for (x, y) in [(6, 9), (9, 8), (8, 11), (10, 11)]:
            c.set(x, y, hexc("#f888a8"))
        c.line(8, 6, 10, 2, hexc("#58c878"))
    elif k in ("arpon", "arpon_electrico"):
        # arpón en diagonal: empuñadura, vara, carrete de cable y punta
        c.line(2, 14, 11, 5, M)
        c.line(3, 14, 12, 5, MD)
        c.rect(2, 12, 3, 3, hexc("#5a4838"))
        c.ellipse(5.5, 10.5, 2, 2, hexc("#c8a868"))
        c.set(5, 10, hexc("#f0e0b0"))
        tip = hexc("#f8f080") if k == "arpon_electrico" else ML
        c.poly([(10, 3), (14, 2), (13, 6)], tip)
        c.set(12, 4, shade(tip, 0.7))
        if k == "arpon_electrico":
            for (x, y) in [(7, 6), (9, 9), (14, 8), (4, 8)]:
                c.set(x, y, hexc("#78e8f8"))
    elif k.startswith("doc_"):
        c.rect(3, 2, 10, 12, hexc("#f0e8d0"))
        c.rect(3, 2, 10, 2, hexc("#d8c8a0"))
        for y in range(6, 13, 2):
            c.hline(5, 11, y, hexc("#8a8070"))
        c.ellipse(11, 12, 2, 2, hexc("#58e8d8") if k == "doc_eco" else (hexc("#f8c048") if k == "doc_bitacoras" else hexc("#c84848")))
    else:
        c.rect(3, 3, 10, 10, hexc("#ff00ff"))
    c.outline(OUT)
    return c


def main():
    items = {}
    ids = list(ITEMS.keys())
    sheet = Canvas(16 * 16, 16 * ((len(ids) + 15) // 16))
    for i, iid in enumerate(ids):
        name, cat, desc, extra = ITEMS[iid]
        d = {"name": name, "cat": cat, "desc": desc, "icon": i}
        d.update(extra)
        if cat in ("herramienta", "especial", "archivo", "equipo"):
            d["stack"] = extra.get("stack", 1 if extra.get("key") or cat == "equipo" else 9)
        else:
            d["stack"] = 99
        items[iid] = d
        sheet.blit(icon(iid), (i % 16) * 16, (i // 16) * 16)
    sheet.save("assets/sprites/items.png")
    json.dump(items, open(os.path.join(ROOT, "data/items.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(RECIPES, open(os.path.join(ROOT, "data/recipes.json"), "w"), ensure_ascii=False, indent=1)
    print("objetos:", len(items), "recetas:", len(RECIPES))


if __name__ == "__main__":
    main()
