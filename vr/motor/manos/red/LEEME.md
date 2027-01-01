# La red propia: palma o dorso

MediaPipe encuentra muy bien los 21 puntos de la mano, pero a veces confunde la palma con el dorso o la derecha con la izquierda. Esta red mira un recorte de la mano (96×96, con la muñeca abajo) y contesta tres cosas: si se ve la palma, si es la derecha y si de verdad es una mano.

- `red.bin`: los pesos (0,9 MB). Primero el plano de capas y después los números, en el orden en que los lee `red.c`.
- `red.c` → `red.wasm`: la cuenta, con SIMD y sin librerías. `./compilar.sh` la rearma; hace falta `clang` y `lld`.
- `red.ts`: prepara el recorte y llama a la cuenta. `../juicio.ts` junta la opinión de la red con la del detector.

## Cómo se entrenó

1. Unas 14.000 manos de fotos reales de [Open Images](https://storage.googleapis.com/openimages/web/index.html) (CC BY) y unos 10.500 recortes sin manos. Las fotos no están en el repositorio.
2. Etiquetas de partida: lo que dice MediaPipe de cada mano mirada en varias versiones de la foto (espejada, girada, más chica).
3. Se entrenaron tres redes grandes (ResNet18-D), cada una sin ver un tercio de las fotos. Donde una red contradecía la etiqueta de una foto que no había visto, se revisó a ojo. Cuatro rondas, 440 etiquetas corregidas: casi todas eran dorsos que MediaPipe llamaba palma.
4. La red chica, de capas separables, aprendió de las etiquetas corregidas y de la opinión de las grandes.

## Cuánto acierta

Con fotos que la red no vio nunca, etiquetadas a mano, acertando palma o dorso:

| | Detector solo | Con la red |
| --- | --- | --- |
| Fotos difíciles, dentro de la app (99 manos) | 83 % | 91 % |
| Fotos al azar (115 manos; el detector, por mayoría de 7 versiones de cada foto) | 85 % | 94 % (la red sola) |

Son exámenes chicos y los pesos de `juicio.ts` se ajustaron mirando el primero: sirven para comparar, no como garantía. En derecha o izquierda no hubo mejora medible (20 de 21 el detector, 19 de 21 con la red). Los errores que quedan son sobre todo puños, dedos hacia la cámara y manos de canto.
