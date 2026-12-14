/**
 * Experiment library for the explorer. Entries are written as the hypothesis a person would ask;
 * they go through the same interpreter → builder → validator pipeline as typed questions (and the
 * test-suite checks every one builds and runs), so the library can never drift from the engines.
 */
import type { Category } from "../protocol/schema";

export interface LibraryEntry {
  id: string;
  title: string;
  question: string;
  description: string;
  category: Category;
  difficulty: "Básico" | "Intermedio" | "Avanzado";
  variables: string[];
  featured?: boolean;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  universo: "Universo",
  astronomia: "Astronomía",
  fisica: "Física",
  geologia: "Geología",
  naturaleza: "Naturaleza",
  tecnologia: "Tecnología",
  ingenieria: "Ingeniería",
  hipotetico: "Fenómenos hipotéticos",
};

export const LIBRARY: LibraryEntry[] = [
  { id: "moon-earth", title: "La Luna choca contra la Tierra", question: "¿Qué pasaría si la Luna chocara contra la Tierra?", description: "Caída gravitatoria desde la órbita, límite de Roche, colisión gigante, escombros y nuevo día terrestre.", category: "astronomia", difficulty: "Avanzado", variables: ["Masa de la Luna", "Distancia inicial", "Velocidad", "Ángulo"], featured: true },
  { id: "jupiter-gone", title: "Júpiter desaparece", question: "¿Qué pasaría si Júpiter desapareciera?", description: "Sus lunas quedan libres alrededor del Sol; se compara con el Sistema Solar real durante 12 años.", category: "astronomia", difficulty: "Intermedio", variables: ["Años simulados", "Precisión"], featured: true },
  { id: "earth-stops", title: "La Tierra deja de girar", question: "¿Qué pasaría si la Tierra dejara de girar?", description: "Vientos supersónicos respecto del suelo, energía disipada y océanos que migran a los polos.", category: "geologia", difficulty: "Intermedio", variables: ["Modo de frenado", "Tiempo de frenado", "Fricción atmosférica"], featured: true },
  { id: "mars-asteroid", title: "Un asteroide de 10 km impacta Marte", question: "¿Qué pasaría si un asteroide de 10 km impactara contra Marte?", description: "Escalado de cráteres, energía en megatones, sismo equivalente y destino de los escombros.", category: "astronomia", difficulty: "Intermedio", variables: ["Tamaño", "Velocidad", "Ángulo"], featured: true },
  { id: "two-suns", title: "La Tierra con dos soles", question: "¿Qué pasaría si la Tierra tuviera dos soles?", description: "Aparece una segunda estrella: se integran las órbitas de los planetas interiores en el sistema doble.", category: "universo", difficulty: "Avanzado", variables: ["Masa de la segunda estrella", "Separación", "Años"], featured: true },
  { id: "gravity-off", title: "Desaparece la gravedad", question: "¿Qué pasaría si desapareciera la gravedad?", description: "Cada cuerpo sigue en línea recta: la Luna se aleja, los objetos del ecuador despegan y la atmósfera se dispersa.", category: "hipotetico", difficulty: "Básico", variables: ["Duración"], featured: true },
  { id: "frozen-oceans", title: "Los océanos se congelan", question: "¿Qué pasaría si los océanos se congelaran?", description: "Energía para congelarlos, expansión del hielo y la retroalimentación hielo-albedo de una Tierra bola de nieve.", category: "naturaleza", difficulty: "Intermedio", variables: ["Fracción congelada", "Albedo del hielo", "Forzamiento"], featured: true },
  { id: "light-speed", title: "Viajar al 99 % de la luz", question: "¿Qué pasaría si un objeto viajara al 99% de la velocidad de la luz hacia Próxima Centauri?", description: "Dilatación del tiempo, contracción de longitudes, aberración y efecto Doppler de las estrellas.", category: "fisica", difficulty: "Básico", variables: ["Velocidad", "Distancia"], featured: true },
  { id: "mars-city", title: "Una ciudad en Marte", question: "¿Qué pasaría si construyéramos una ciudad en Marte?", description: "Gravedad, presión sobre las cúpulas, energía solar disponible, radiación y cómo vuela una pelota.", category: "ingenieria", difficulty: "Básico", variables: ["Población", "Radio de la cúpula", "Presión interna"], featured: true },
  { id: "sun-gone", title: "El Sol desaparece", question: "¿Qué pasaría si el Sol desapareciera?", description: "Los planetas siguen la tangente de su órbita: se mide cuánto se alejan respecto del sistema real.", category: "universo", difficulty: "Intermedio", variables: ["Años simulados"] },
  { id: "moon-spiral", title: "La Luna se acerca lentamente", question: "¿Qué pasaría si la Luna se acercara lentamente a la Tierra?", description: "Un frenado hipotético la lleva en espiral hasta el límite de Roche, donde las mareas la desarman.", category: "astronomia", difficulty: "Avanzado", variables: ["Tiempo de aproximación"] },
  { id: "chicxulub", title: "El impacto de Chicxulub", question: "¿Qué pasaría si el asteroide de Chicxulub impactara la Tierra?", description: "El impacto que terminó con los dinosaurios no avianos: cráter, energía y sismo.", category: "geologia", difficulty: "Intermedio", variables: ["Velocidad", "Ángulo"] },
  { id: "apophis", title: "Apophis contra la Tierra", question: "¿Qué pasaría si Apophis chocara contra la Tierra?", description: "Escenario hipotético (Apophis no impactará en 2029): energía y cráter de un asteroide de 370 m.", category: "hipotetico", difficulty: "Básico", variables: ["Velocidad", "Ángulo"] },
  { id: "heavy-moon", title: "Una Luna el doble de masiva", question: "¿Qué pasaría si la Luna tuviera el doble de masa?", description: "Cambia la órbita y el bamboleo de la Tierra; se compara con el sistema real.", category: "astronomia", difficulty: "Básico", variables: ["Factor de masa"] },
  { id: "second-moon", title: "Una segunda luna", question: "¿Qué pasaría si la Tierra tuviera otra luna?", description: "Se agrega un satélite y se integran las interacciones entre los tres cuerpos.", category: "hipotetico", difficulty: "Intermedio", variables: ["Distancia", "Masa"] },
  { id: "proxima-1g", title: "A Próxima acelerando a 1 g", question: "¿Qué pasaría si viajáramos a Próxima Centauri acelerando a 1 g y frenando a mitad de camino?", description: "Movimiento hiperbólico: velocidad máxima, tiempo a bordo y relación de masas de un cohete ideal.", category: "fisica", difficulty: "Intermedio", variables: ["Aceleración", "Distancia"] },
  { id: "earth-slow-stop", title: "La Tierra frena en 24 horas", question: "¿Qué pasaría si la Tierra dejara de girar gradualmente en 24 horas?", description: "El suelo frena durante un día: vientos, energía disipada y redistribución oceánica.", category: "geologia", difficulty: "Intermedio", variables: ["Tiempo de frenado"] },
  { id: "half-frozen", title: "La mitad del océano se congela", question: "¿Qué pasaría si se congelara la mitad de los océanos?", description: "¿Se recupera el clima o cae en una bola de nieve? Modelo de balance energético.", category: "naturaleza", difficulty: "Básico", variables: ["Fracción congelada"] },
  { id: "moon-base", title: "Una base en la Luna", question: "¿Qué pasaría si construyéramos una ciudad en la Luna?", description: "Sin atmósfera: cúpulas, radiación, noches de dos semanas y balística en el vacío.", category: "ingenieria", difficulty: "Básico", variables: ["Población", "Cúpula"] },
  { id: "titan-colony", title: "Una colonia en Titán", question: "¿Qué pasaría si viviéramos en Titán?", description: "Atmósfera densa y gravedad baja: la pelota vuela distinto que en la Tierra por el arrastre.", category: "tecnologia", difficulty: "Básico", variables: ["Velocidad de lanzamiento"] },
  { id: "comet-jupiter", title: "El cometa Halley contra Júpiter", question: "¿Qué pasaría si el cometa Halley chocara contra Júpiter?", description: "Como Shoemaker–Levy 9 en 1994: energía, ángulo y escala del impacto en un gigante gaseoso.", category: "astronomia", difficulty: "Intermedio", variables: ["Velocidad", "Ángulo"] },
  { id: "earth-closer", title: "La Tierra un 10 % más cerca del Sol", question: "¿Qué pasaría si la Tierra estuviera un 10% más cerca del Sol?", description: "Nueva órbita integrada y comparada con la real (el clima no se simula en este experimento).", category: "astronomia", difficulty: "Básico", variables: ["Factor de distancia"] },
];
