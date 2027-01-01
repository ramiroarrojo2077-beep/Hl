import type { Group, Object3D, Scene, Vector3 } from "three";
import type { Rastreador } from "../manos/rastreador.ts";
import type { Entorno } from "../mundo/entorno.ts";
import type { Interfaz, Puntero } from "../ui/interfaz.ts";
import type { Ajustes } from "./ajustes.ts";
import type { Cabeza } from "./cabeza.ts";
import type { Sonido } from "./sonido.ts";
import type { Sistema } from "./telefono.ts";

/** Lo que el sistema le ofrece a cada app. */
export interface Nucleo {
  escena: Scene;
  /** Todo lo que se mueve con la persona (en la montaña rusa, el carrito). */
  jugador: Group;
  /** Posición y orientación de la cabeza dentro de `jugador`. */
  cabezaObj: Object3D;
  cabeza: Cabeza;
  rastreador: Rastreador;
  interfaz: Interfaz;
  sonido: Sonido;
  entorno: Entorno;
  ajustes: Ajustes;
  sistema: Sistema;
  punteros: Puntero[];
  guardar(): void;
  aplicarAjustes(): void;
  ir(app: string): void;
  /** Modo celular: pantalla común, se toca con el dedo. */
  readonly sinVisor: boolean;
  /** El dedo (o mouse) del modo celular. */
  dedo: Puntero;
  /** Se están viendo manos (y no está forzada la mirada). */
  conManos(): boolean;
  /** Prende la cámara si estaba apagada (en modo celular arranca así). */
  pedirManos(): void;
  ojo(salida: Vector3): Vector3;
  mirada(salida: Vector3): Vector3;
}

export interface App {
  /** Contenido 3D; el sistema lo agrega y lo saca de la escena. */
  grupo: Group;
  /** Cuánto oscurecer el atardecer, 0 a 1. */
  noche?: number;
  /** Falso para apps con mundo propio. */
  conMuelle?: boolean;
  conLago?: boolean;
  /** Esconde las manos dibujadas (por ejemplo, si llevan sables). */
  sinManos?: boolean;
  actualizar(dt: number, t: number): void;
  salir?(): void;
  /** Las manos se muestran pero no apuntan ni hacen clic: se está midiendo cómo se mueven. */
  calibrando?: boolean;
  /** En modo celular, arrastrar el dedo es parte del juego y no gira la vista. */
  conDedo?: boolean;
  /** Teclas de un teclado Bluetooth. */
  tecla?(e: KeyboardEvent): void;
  /** La app volvió a primer plano. */
  volver?(): void;
}
export type Fabrica = (n: Nucleo) => App;
