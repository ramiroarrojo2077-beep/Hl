"""Diálogos ambientales y de personajes secundarios (refugio, cuevas, volcanes, nodos)."""
from story_common import D, L, R, N, DO, CH, IF, LABEL, GOTO, END, CALL, Q

D("mara_refugio",
  L("mara", "normal", "Si sigues las luces verdes llegarás al jardín. Si ves luces blancas, detente y revisa el mapa."))
D("ref_vecina",
  IF("flag:conducto_reparado", "ciudad"),
  L("vecino2", "normal", "Aquí vivimos pocos, pero nos cuidamos. Si te falta aire, la cama del fondo es tuya."), END(),
  LABEL("ciudad"),
  L("vecino2", "feliz", "Dicen que en la ciudad volvió la corriente. ¡A ver si ahora nos visitan más seguido!"))
D("ruy_refugio",
  IF("flag:c4_completo", "luego"),
  L("tecnico", "normal", "Soy Ruy. Mantengo las luces del refugio. Se alimentan de la corriente, igual que las del bosque."),
  L("tecnico", "pensativo", "Lo raro es que a veces se encienden solas. Como si alguien, en algún lugar, apretara un interruptor."), END(),
  LABEL("luego"),
  L("tecnico", "feliz", "Desde que arreglaron el conducto de la ciudad, las luces parpadean menos. Todo está conectado, ¿no?"))

D("cuevas_cartel",
  N("Una marca tallada en la roca: una flecha hacia el este y tres puntos alrededor de uno."))
D("cuevas_grabado",
  N("Dibujos antiguos en la piedra: una concha, olas y tres círculos. Alguien escuchó el mar aquí hace mucho tiempo."))
D("cuevas_atajo_cerrado",
  N("Un pasaje hacia el oeste, completamente a oscuras. Sin luces en el camino, es demasiado arriesgado."))
D("volcan_cartel",
  N("«ZONA TÉRMICA. Temperatura del agua: 60 °C. Usar módulo térmico.»"))
D("nodo_inactivo",
  N("Una columna de cristal apagada con el emblema del proyecto. Parece esperar una orden."))
D("nodo_ya",
  N("El nodo de memoria late con una luz violeta, sincronizado con los otros."))
