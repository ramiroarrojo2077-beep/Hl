// Filtro "One Euro": quita el temblor cuando la mano está quieta y no agrega retraso cuando se mueve rápido.
const alfa = (corte: number, dt: number): number => {
  const r = 2 * Math.PI * corte * dt;
  return r / (r + 1);
};

export class FiltroEuro {
  private valor: Float64Array;
  private previo: Float64Array;
  private derivada: Float64Array;
  private listo = false;
  private readonly corteMin: number;
  private readonly beta: number;

  constructor(n: number, corteMin = 1.4, beta = 6) {
    this.valor = new Float64Array(n);
    this.previo = new Float64Array(n);
    this.derivada = new Float64Array(n);
    this.corteMin = corteMin;
    this.beta = beta;
  }

  reiniciar(): void {
    this.listo = false;
  }

  /** Filtra `entrada` y deja el resultado en el arreglo devuelto (siempre el mismo). */
  aplicar(entrada: ArrayLike<number>, dt: number): Float64Array {
    const { valor, previo, derivada } = this;
    if (!this.listo || dt <= 0 || dt > 0.5) {
      for (let i = 0; i < valor.length; i++) {
        valor[i] = previo[i] = entrada[i];
        derivada[i] = 0;
      }
      this.listo = true;
      return valor;
    }
    const aD = alfa(1, dt);
    for (let i = 0; i < valor.length; i++) {
      derivada[i] += aD * ((entrada[i] - previo[i]) / dt - derivada[i]);
      previo[i] = entrada[i];
      valor[i] += alfa(this.corteMin + this.beta * Math.abs(derivada[i]), dt) * (entrada[i] - valor[i]);
    }
    return valor;
  }
}
