"""Fuente de verdad de las 40 especies de THE DEEP -> the_deep/data/creatures.json"""
import json, os
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "the_deep", "data", "creatures.json")

# (id, nombre, arquetipo, tamaño, regiones, profundidad, rareza 1-5, comportamiento, velocidad, colores, extras,
#  descripción, comportamiento detallado, rasgo especial)
C = [
 ("burbujin","Burbujín","fish",(16,16),["luma"],"3-15 m",1,"curious",26,["#58b8f8","#f8f8ff","#2878c8"],{"len":9,"hgt":7,"tail":"round","eye":"big","pattern":"belly"},
  "Pez diminuto y redondo que sigue a los buceadores soltando burbujas de saludo.",
  "Se acerca a todo lo que brilla. Si te quedas quieto, te rodea dos o tres veces antes de seguir su camino.",
  "Infla el cuerpo cuando se asusta."),
 ("rayaluz","Rayaluz","fish",(16,16),["luma","ciudad"],"5-20 m",1,"school",34,["#f8d848","#3a5a8a","#f8f0b0"],{"len":11,"hgt":6,"tail":"fork","eye":"small","pattern":"stripes"},
  "Nada en cardúmenes que cambian de dirección como un solo cuerpo.",
  "El cardumen sigue a un líder. Cuando algo grande se acerca, se dispersa y se vuelve a reunir más lejos.",
  "Sus rayas reflejan la luz del sol filtrada por el agua."),
 ("coralito","Coralito","seahorse",(16,16),["luma"],"4-12 m",2,"shy",14,["#f888a8","#f8c8d0","#c04870"],{},
  "Caballito de mar que se enrosca en las algas para descansar.",
  "Huye hacia las praderas de algas si te acercas rápido. Acércate despacio, sin correr.",
  "Cambia del rosa al naranja según el coral que lo rodea."),
 ("pinzarena","Pinzarena","crab",(16,16),["luma","bosque"],"2-18 m",1,"crawl",12,["#e8784a","#f8b890","#a8402a"],{},
  "Cangrejo de arena que camina de costado entre conchas y piedras.",
  "Recorre siempre la misma ruta entre dos refugios. Si le bloqueas el paso, levanta las pinzas.",
  "Entierra comida para más tarde y casi nunca la encuentra."),
 ("estrellon","Estrellón","starfish",(16,16),["luma"],"1-10 m",1,"static",2,["#f8a038","#f8d8a0","#c86018"],{},
  "Estrella de mar robusta que se mueve tan lento que parece decoración.",
  "Se desplaza menos de un metro por hora. Los registros muestran que gira para mirar hacia la corriente.",
  "Puede regenerar un brazo perdido."),
 ("medulina","Medulina","jelly",(16,16),["luma","bosque","olvidada"],"3-25 m",1,"drift",8,["#c8a8f8","#f0e0ff","#8868c8"],{"tentacles":4},
  "Medusa pequeña y transparente que flota con las corrientes.",
  "No nada contra la corriente: se deja llevar. Las corrientes del arrecife la arrastran de un lado a otro.",
  "Su campana late al ritmo de una respiración lenta."),
 ("anguijardin","Anguijardín","gardeneel",(16,16),["luma"],"6-14 m",2,"burrow",0,["#f8f0d0","#c8b888","#383838"],{},
  "Anguila que vive con la mitad del cuerpo enterrada en la arena.",
  "Se esconde bajo la arena cuando te acercas. Asoma de nuevo cuando te alejas o te quedas quieto.",
  "Las colonias se mecen todas en la misma dirección."),
 ("tortuluma","Tortuluma","turtle",(24,16),["luma"],"2-30 m",3,"calm",10,["#78a858","#c8b878","#4a7038"],{},
  "Tortuga marina anciana que recorre las balizas del arrecife.",
  "Sigue una ruta que nadie entiende del todo. Los registros indican que pasa cerca de cada baliza antigua.",
  "Algunas tortugas del arrecife tienen más de cien años."),
 ("flamaleta","Flamaleta","fish",(16,16),["luma"],"5-15 m",2,"territorial",30,["#f87028","#f8f8f0","#a83810"],{"len":10,"hgt":7,"tail":"fan","eye":"big","pattern":"bands"},
  "Pez naranja que defiende su anémona con valentía desproporcionada.",
  "Si invades su territorio te embiste. Mantén distancia: no hace daño grave, pero empuja.",
  "Comparte su hogar con una anémona que no lo pica."),
 ("musgoral","Musgoral","leaffish",(16,16),["bosque"],"8-20 m",2,"shy",16,["#78a848","#a8c868","#486828"],{},
  "Pez con forma de hoja que imita los restos de algas a la deriva.",
  "Se queda inmóvil para pasar desapercibido. Si corres hacia él, se esconde en la pradera.",
  "Su camuflaje engaña incluso al sonar."),
 ("pulpin","Pulpín","octopus",(16,16),["bosque","ciudad"],"5-25 m",2,"curious",18,["#e86888","#f8a8b8","#a83858"],{},
  "Pulpo pequeño y curioso que cambia de color según su ánimo.",
  "Investiga a los buceadores. A veces te sigue unos pasos y luego pierde el interés.",
  "Puede abrir frascos y válvulas por curiosidad."),
 ("erizon","Erizón","urchin",(16,16),["bosque","cuevas","olvidada"],"4-30 m",1,"static",0,["#6848a8","#9878d8","#382868"],{},
  "Erizo de púas largas que tapiza las rocas del bosque.",
  "No se mueve, pero pincha. Rodealo con cuidado: tocarlo cuesta un poco de salud.",
  "Sus púas giran lentamente siguiendo las sombras."),
 ("caracola","Caracola Cantora","snail",(16,16),["cuevas"],"10-20 m",4,"event",0,["#f8b8d8","#f8e8f0","#c87898"],{},
  "Caracol que habita una concha en espiral que suena cuando pasa la corriente.",
  "Su canto coincide con un fragmento de la señal profunda. Sólo se registró una vez, gracias a Peri.",
  "La concha produce tres notas que se repiten como un pulso."),
 ("babosin","Babosín","nudibranch",(16,16),["bosque","luma","olvidada"],"3-15 m",2,"crawl",5,["#5878f8","#f8d848","#f8f8ff"],{},
  "Babosa marina de colores brillantes que advierten: no soy sabrosa.",
  "Se desliza sobre las rocas buscando esponjas. Es lenta pero nunca se detiene.",
  "Sus colores varían entre individuos: no hay dos iguales."),
 ("cabrilla","Cabrilla","fish",(16,16),["bosque"],"10-30 m",2,"territorial",28,["#a86848","#e8b890","#683828"],{"len":12,"hgt":7,"tail":"square","eye":"small","pattern":"spots"},
  "Pez de roca que patrulla los claros del bosque de algas.",
  "Defiende su claro de cualquier intruso. Embiste si te acercas demasiado.",
  "Reconoce a los buceadores que ya vio antes."),
 ("dragoncillo","Dragoncillo","seadragon",(16,16),["bosque"],"8-16 m",4,"still_only",8,["#c8b848","#78a838","#e88838"],{},
  "Pariente lejano de los caballitos de mar, cubierto de apéndices con forma de hoja.",
  "Sólo aparece cuando el buceador permanece completamente quieto un buen rato.",
  "Es tan tímido que casi nadie lo ha visto con sus propios ojos."),
 ("ciegolum","Ciegolum","fish",(16,16),["cuevas"],"15-40 m",1,"calm",18,["#f0e0e8","#f8f8ff","#c8a8b8"],{"len":10,"hgt":5,"tail":"fork","eye":"none","pattern":"plain"},
  "Pez pálido sin ojos que se orienta por las vibraciones del agua.",
  "Nada tranquilo en la oscuridad. Reacciona al sonar girando hacia el origen del pulso.",
  "Sus escamas captan vibraciones a varios metros."),
 ("cristacangrejo","Cristacangrejo","crab",(16,16),["cuevas"],"20-45 m",2,"territorial",14,["#58c8e8","#c8f8ff","#2878a8"],{"crystal":True},
  "Cangrejo que incrusta cristales luminosos en su caparazón.",
  "Defiende sus cristales. Si te acercas, avanza de costado con las pinzas abiertas.",
  "Los cristales de su caparazón brillan más cuando está alerta."),
 ("lumiluz","Lumiluz","jelly",(16,16),["cuevas","fosa"],"20-200 m",2,"drift",7,["#78f8d8","#d8fff8","#28b898"],{"tentacles":5,"glow":True},
  "Medusa bioluminiscente que ilumina los pasadizos de las cuevas.",
  "Deriva lentamente. Su luz atrae a pequeños peces que la usan como faro.",
  "Emite luz propia: ilumina el entorno cercano."),
 ("morenita","Morenita","eel",(24,16),["cuevas","ciudad","olvidada"],"10-40 m",2,"ambush",22,["#6a7a38","#c8c878","#3a4a18"],{"spots":True},
  "Morena que acecha desde grietas y salientes.",
  "Espera escondida y sale disparada si pasas muy cerca. Luego vuelve a su grieta.",
  "Abre y cierra la boca para respirar: no está enojada, sólo respira."),
 ("rayaeco","Raya Eco","ray",(24,16),["cuevas"],"25-60 m",3,"curious",20,["#585878","#9898b8","#383850"],{},
  "Raya de aletas anchas que responde a los pulsos de sonar.",
  "Cuando usas el sonar cerca, se acerca a investigar el sonido.",
  "Imita con su cuerpo el patrón de pulsos que escucha."),
 ("camaron","Camarón Mosaico","shrimp",(16,16),["ciudad"],"5-25 m",2,"territorial",20,["#38c8a8","#f86858","#f8d848"],{},
  "Camarón de colores de mosaico que vive entre las baldosas de la ciudad.",
  "Golpea con fuerza a lo que se acerca a su madriguera. Mejor fotografiarlo de lejos.",
  "Ve colores que los humanos no pueden ver."),
 ("guardian","Mero Guardián","fish",(24,16),["ciudad"],"10-40 m",3,"curious",14,["#7a8a98","#c8d0d8","#4a5868"],{"len":18,"hgt":10,"tail":"round","eye":"small","pattern":"spots","big":True},
  "Mero enorme y tranquilo al que los habitantes de la ciudad consideran un vecino más.",
  "Se acerca a observar a los visitantes. Los habitantes dicen que recuerda a cada persona.",
  "Puede vivir más de cincuenta años."),
 ("ermitano","Ermitaño Urna","hermit",(16,16),["ciudad"],"5-20 m",2,"shy",10,["#c87848","#e85848","#f8c898"],{},
  "Cangrejo ermitaño que usa urnas antiguas como caparazón.",
  "Se mete en su urna si corres hacia él. Espera quieto y vuelve a asomarse.",
  "Cambia de urna a medida que crece."),
 ("peine","Peine de Corriente","combjelly",(16,16),["ciudad","borde"],"10-80 m",2,"drift",10,["#a8e8f8","#f8f8ff","#68a8d8"],{"rainbow":True},
  "Ctenóforo transparente con hileras de luz que parpadean como un arcoíris.",
  "Viaja por los túneles de corriente. Donde hay corriente, hay peines.",
  "Sus filas de cilios descomponen la luz en colores."),
 ("mantaruina","Mantaruina","manta",(32,24),["ciudad"],"10-50 m",4,"event",16,["#3a4a6a","#e8eef8","#202a40"],{},
  "Manta gigante que regresa a la ciudad cuando la corriente vuelve a pasar por los jardines.",
  "Planea en círculos amplios sobre la ciudad. Sólo aparece con el conducto reparado.",
  "Los habitantes la consideran señal de buena fortuna."),
 ("hacha","Pez Hacha","fish",(16,16),["borde","fosa"],"200-1000 m",2,"school",24,["#c8d8e8","#f8f8ff","#5a6a88"],{"len":8,"hgt":8,"tail":"fork","eye":"big","pattern":"belly","glow":True,"hatchet":True},
  "Pez plateado y delgado que vive en la zona del crepúsculo.",
  "Sube y baja en grupo. Su vientre emite una luz tenue que lo oculta desde abajo.",
  "Fotóforos en el vientre: camuflaje con luz."),
 ("calamar","Calamar Vítreo","squid",(16,16),["borde"],"200-900 m",3,"shy",22,["#d8f0f8","#f8ffff","#88b8d8"],{},
  "Calamar casi transparente: sólo sus ojos y órganos son visibles.",
  "Se aleja disparado si te acercas rápido. Con paciencia, se puede observar de cerca.",
  "Su transparencia lo vuelve casi invisible en el agua azul."),
 ("pepino","Pepino Abisal","cucumber",(16,16),["borde","fosa"],"300-3000 m",1,"crawl",3,["#e888a8","#f8c8d8","#a84868"],{},
  "Pepino de mar rosado que filtra el fondo de la llanura abisal.",
  "Avanza muy despacio dejando surcos en el limo. Nunca se apura.",
  "Recicla los nutrientes que caen desde la superficie."),
 ("ballena","Ballena Cantora","whale",(48,24),["borde"],"0-600 m",5,"event",12,["#4a5a7a","#c8d0e0","#2a3450"],{},
  "Ballena enorme cuyo canto atraviesa kilómetros de océano.",
  "Aparece en el Borde Azul después de que ECO recibe nueva información. Su canto se parece a la señal.",
  "Su canto puede oírse a cientos de kilómetros."),
 ("dumbo","Pulpo Dumbo","dumbo",(16,16),["borde","fosa"],"400-4000 m",3,"curious",12,["#f8a878","#f8d8c0","#c87848"],{},
  "Pulpo de aletas como orejas que flota con suavidad en las profundidades.",
  "Curioso y sin miedo: se acerca a la luz de la lámpara.",
  "Aletea con sus 'orejas' para nadar."),
 ("gusano","Gusano Termal","tubeworm",(16,16),["volcan"],"800-2500 m",1,"static",0,["#e83838","#f8f0e8","#a82020"],{},
  "Gusano de tubo que vive junto a las fuentes hidrotermales.",
  "Retrae su penacho rojo cuando algo se acerca demasiado.",
  "Vive sin luz solar gracias a bacterias que usan el calor."),
 ("yeti","Cangrejo Yeti","crab",(16,16),["volcan"],"1000-2500 m",2,"calm",10,["#f0f0e8","#f8f8ff","#b8b8a8"],{"hairy":True},
  "Cangrejo pálido cubierto de pelos donde cultiva su propio alimento.",
  "Se agrupa cerca del agua caliente y mueve las pinzas como si bailara.",
  "Cultiva bacterias en los pelos de sus pinzas."),
 ("brasa","Pez Brasa","fish",(16,16),["volcan"],"500-2000 m",3,"territorial",30,["#3a2828","#f86828","#f8c848"],{"len":11,"hgt":6,"tail":"fork","eye":"small","pattern":"embers","glow":True},
  "Pez oscuro con aletas que brillan como carbones encendidos.",
  "Defiende las chimeneas calientes. Embiste a quien se acerca a su fuente.",
  "Tolera temperaturas que cocinarían a otros peces."),
 ("caracol","Caracol Escamado","snail",(16,16),["volcan"],"2000-3000 m",3,"static",1,["#3a3a48","#8a6a48","#1a1a20"],{"iron":True},
  "Caracol con escamas de hierro en el pie, único en el mundo.",
  "Apenas se mueve. Su caparazón metálico refleja la luz de la lava.",
  "Su armadura contiene hierro de las fuentes termales."),
 ("rape","Rape Abisal","angler",(16,16),["fosa"],"1000-4000 m",3,"ambush",20,["#3a3040","#6a5a70","#1a1420"],{"lure":True},
  "Pez de la fosa con un señuelo luminoso sobre la cabeza.",
  "Espera inmóvil con su luz encendida. Si te acercas, se lanza hacia ti y vuelve a su sitio.",
  "Su señuelo brilla gracias a bacterias luminosas."),
 ("dragon","Pez Dragón","dragonfish",(24,16),["fosa"],"1000-2000 m",3,"shy",26,["#1a1a28","#48f8d8","#0a0a12"],{"glow":True},
  "Pez negro como la tinta con hileras de luces a lo largo del cuerpo.",
  "Huye de la luz. Apaga la lámpara un momento... o acércate con cuidado.",
  "Produce luz roja, invisible para la mayoría de las especies."),
 ("isopodo","Isópodo Gigante","isopod",(16,16),["fosa","borde"],"300-2500 m",2,"crawl",6,["#c8b8a8","#e8dcd0","#8a7868"],{},
  "Crustáceo acorazado del tamaño de un gato que recorre el fondo.",
  "Patrulla el fondo en línea recta. Puede pasar meses sin comer.",
  "Se enrolla como una pelota si se siente amenazado."),
 ("corona","Medusa Corona","jelly",(16,16),["fosa"],"500-4000 m",3,"drift",6,["#d83848","#f8a8b8","#801828"],{"tentacles":6,"glow":True,"crown":True},
  "Medusa de color rojo intenso con una corona de tentáculos.",
  "Cuando algo la toca, se ilumina en anillos de luz para asustar.",
  "El rojo es invisible en la profundidad: ahí abajo es negra."),
 ("marelux","Marelux","manta",(32,24),["nucleo","borde","luma"],"? m",5,"event",14,["#48c8d8","#d8fff8","#1a5a78"],{"glow":True},
  "Criatura luminosa nunca descrita, ligada al Corazón de la Marea.",
  "Aparece después de la decisión final. Su presencia cambia según el destino de la red.",
  "Su cuerpo emite el mismo patrón de tres pulsos que la señal."),
]

assert len(C) == 40, len(C)

out = {}
for i, c in enumerate(C, 1):
    cid, name, arch, size, regions, depth, rar, beh, spd, cols, extra, desc, beh_txt, special = c
    out[cid] = {"num": i, "name": name, "arch": arch, "size": list(size), "regions": regions, "depth": depth,
                "rarity": rar, "behavior": beh, "speed": spd, "colors": cols, "extra": extra,
                "desc": desc, "behavior_text": beh_txt, "special": special,
                "glow": bool(extra.get("glow")) or arch == "angler"}
# ---- comportamientos con mecánica propia (F4)
# luminosa: se acerca a la lámpara en zonas oscuras y aumenta su brillo
# paciente: sólo se deja ver con la lámpara apagada o si te quedas quieto a distancia
out["lumiluz"]["behavior"] = "luminous"
out["lumiluz"]["behavior_text"] = "Deriva lentamente y se acerca a cualquier luz. Si llevas la lámpara encendida en la oscuridad, te acompaña como un faro."
out["corona"]["behavior"] = "luminous"
out["corona"]["behavior_text"] = "Se acerca a la lámpara. Cuando un pulso de sonar la toca, se ilumina en anillos de luz para asustar."
out["dragon"]["behavior"] = "patient"
out["dragon"]["behavior_text"] = "Huye de la luz. Apaga la lámpara desde la mochila, quédate quieto y deja que se acerque."

# ---- reacción al ser fotografiada (o al asustarse)
REACT = {"curious": "approach", "school": "scatter", "shy": "flee", "crawl": "freeze", "static": "none",
         "drift": "none", "territorial": "puff", "ambush": "puff", "burrow": "hide", "still_only": "fade",
         "event": "none", "luminous": "glow", "patient": "fade", "calm": "flee"}
for k, v in out.items():
    v["react"] = REACT.get(v["behavior"], "none")
out["pulpin"]["react"] = "ink"
out["calamar"]["react"] = "ink"
out["burbujin"]["react"] = "puff"   # "Infla el cuerpo cuando se asusta."
out["corona"]["react"] = "glow"

# ---- recompensa por el primer registro de especies raras (rareza >= 4)
for k, v in out.items():
    if v["rarity"] >= 4:
        v["reward"] = {"perla": v["rarity"] - 2}

# ---- notas de campo de Iris para especies raras (se desbloquean al registrarlas)
NOTES = {
 "caracola": "Iris: «Su canto coincide con tres notas de la señal. No sé si la imita o si la señal la imitó a ella.»",
 "dragoncillo": "Iris: «Cinco minutos quieto y apareció. Tomi dice que fue suerte. Yo digo que fue paciencia.»",
 "mantaruina": "Iris: «Vuelve a planear sobre la ciudad desde que el conducto funciona. Los vecinos sonríen cuando pasa.»",
 "ballena": "Iris: «Grabé su canto completo. Tiene el mismo intervalo de tres pulsos que la señal profunda.»",
 "marelux": "Iris: «Nadie la había descrito. Aparece donde la red cambió. Quizá siempre estuvo, esperando corrientes limpias.»",
}
for k, t in NOTES.items():
    out[k]["note"] = t

# condiciones de aparición de especies de evento
out["mantaruina"]["cond"] = "flag:conducto_reparado"
out["ballena"]["cond"] = "flag:eco_contacto"
out["marelux"]["cond"] = "ending:A | ending:B | ending:C"
out["caracola"]["cond"] = "never"
json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)
print("criaturas:", len(out))
