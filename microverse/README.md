# MICROVERSE

<img src="docs/icon-512.png" width="96" align="right" alt="">

**Un laboratorio científico de bolsillo para preguntas “¿Qué pasaría si…?”.**

Preguntás por voz o por texto, por ejemplo *“¿Qué pasaría si la Luna chocara contra la Tierra?”*. MICROVERSE interpreta la pregunta, la convierte en un escenario físico validado, la calcula con motores físicos reales y la muestra en 3D interactivo. Junto a la escena aparecen gráficos, resultados con su incertidumbre y una explicación basada solo en lo que se calculó.

- **APK instalable:** [`release/microverse-1.0.0.apk`](release/microverse-1.0.0.apk) (Android 8.0+ con OpenGL ES 3).
- **Compilar:** [BUILD.md](BUILD.md).
- **Arquitectura y decisiones:** [ARCHITECTURE.md](ARCHITECTURE.md).

## Qué hace

| | |
|---|---|
| **Pregunta** | Voz (reconocimiento del sistema con resultados parciales y transcripción editable antes de simular) o texto. |
| **Interpretación** | Intérprete local en español, sin conexión. Opcionalmente usa Claude: la IA solo traduce la pregunta a una configuración JSON que se valida con un esquema estricto y rangos físicos, y nunca calcula la física ni ejecuta código. |
| **Revisión** | Antes de simular muestra lo que entendió, los supuestos, el motor y el nivel de validación. También permite editar o elegir una alternativa calculable cuando la pregunta no lo es. |
| **Simulación** | Cinco motores deterministas en un Web Worker, en SI. El tiempo simulado se maneja aparte del tiempo real, y la escala física aparte de la visual. |
| **Laboratorio 3D** | Reproducir, pausar, reiniciar, paso a paso y saltar entre eventos, a velocidades de 0,25× a 1000×. Incluye cámara libre y automática, selección de objetos, trayectorias, vectores, etiquetas y escala de radios. |
| **Resultados** | Tabla con origen (*calculado / aproximado / supuesto*) e incertidumbre, eventos, gráficos contra el tiempo simulado con línea base del sistema real, y diagnósticos de conservación. |
| **Explicación** | Texto generado desde los datos calculados, con lectura en voz alta y narración sincronizada con la línea de tiempo. Si se redacta con IA, se rechaza el texto cuando contiene números que no salen de la simulación. |
| **Edición** | Por lenguaje natural (“Duplicá la masa de la Luna”, “40 km/s”) o en el editor de parámetros, con vista previa del cambio. Cada edición genera una variante B, C… |
| **Comparación** | Tabla de diferencias y vista lado a lado de A y B con reloj compartido. |
| **Explorador** | 22 experimentos en 8 categorías, con miniaturas renderizadas por los propios motores. También guarda experimentos (se guarda la configuración, y al abrirlos se recalculan). |

**Niveles de validación** (cada simulación lleva uno):

- **Modelo físico validado**: física establecida, comparada en las pruebas con soluciones conocidas.
- **Simulación física aproximada**: ecuaciones reales con modelos de escala publicados.
- **Visualización conceptual**: cálculos correctos sobre un escenario que en parte se ilustra.
- **Escenario especulativo**: depende de supuestos fuera de la física conocida.

## Motores

| Motor | Calcula | Aproxima (declarado en la app) |
|---|---|---|
| **Gravitación N cuerpos + impactos** | N cuerpos (Dormand–Prince 5(4) adaptativo, RK4 o leapfrog), contacto exacto, conservación verificada, escombros balísticos, límite de Roche | Resultado de la colisión (Leinhardt & Stewart 2012), eyecta (Housen & Holsapple 2011), cráteres (Collins et al. 2005), fusión |
| **Relatividad especial** | Dilatación del tiempo, contracción, energía, Doppler y aberración, viajes con aceleración propia constante | — |
| **Rotación y atmósfera** | Energía y momento angular, viento relativo al suelo (EDO con fricción), nivel del mar de equilibrio | Escala de frenado única, atmósfera y océano como cáscaras delgadas |
| **Balance energético del clima** | Energía para congelar el océano, evolución de la temperatura (EDO) | Clima 0D, albedo según la temperatura, emisión de Budyko |
| **Entorno planetario y balística** | Gravedad, escape, irradiancia, cargas sobre la cúpula, balística con arrastre (RK4) | Potencia de paneles, espesor de la cúpula |

Lo que un motor **no** modela se muestra en la app, junto a sus capacidades.

## Estructura

```
microverse/
├── web/        app (TypeScript, Preact, three.js): intérprete, motores, render 3D, UI, pruebas
├── android/    shell Android (Java, WebView) + build sin Gradle y proyecto Gradle
├── release/    APK firmado
└── docs/
```

## Privacidad

- Sin clave de API, todo funciona sin conexión y nada sale del dispositivo.
- Con clave, solo se envía a la API de Claude el texto de la pregunta o de la edición.
- En Android, la clave se guarda cifrada con AES-GCM bajo una clave no exportable del Android Keystore.
- Las llamadas a Claude tienen activado el respaldo del lado del servidor (`fallbacks: "default"`): si el modelo elegido declina una solicitud, la API la reintenta con un modelo alternativo.
