import { CapsuleGeometry, Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3 } from "three";
import { HUESOS, INDICE, INDICE_BASE, MENIQUE_BASE, MUNECA, PULGAR } from "./geometria.ts";
import type { Mano } from "./rastreador.ts";

const ARRIBA = new Vector3(0, 1, 0);

// Lo que distingue a simple vista el dorso de la palma: uñas de un lado, almohadillas del otro.
const DEDOS = [[3, 4], [7, 8], [11, 12], [15, 16], [19, 20]] as const;
/** Almohadillas: [punto, punto, cuánto del primero, radio en metros]. */
const ALMOHADILLAS = [[0, 1, 0.3, 0.016], [1, 2, 0.5, 0.0155], [0, 17, 0.6, 0.0155], [0, 17, 0.25, 0.0145], [5, 9, 0.5, 0.0115], [9, 13, 0.5, 0.0115], [13, 17, 0.5, 0.011]] as const;

/** Dibuja una mano como un guante: cada hueso es una cápsula. */
export class VistaMano {
  readonly grupo = new Group();
  private readonly mano: Mano;
  private readonly huesos: InstancedMesh;
  private readonly yemas: InstancedMesh<SphereGeometry, MeshLambertMaterial>;
  private readonly unas: InstancedMesh;
  private readonly palma: InstancedMesh;
  private readonly normal = new Vector3();
  private readonly lado = new Vector3();
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly d = new Vector3();
  private readonly c = new Vector3();
  private readonly e = new Vector3();

  constructor(mano: Mano, color: string) {
    this.mano = mano;
    const material = new MeshLambertMaterial({ color, emissive: new Color(color).multiplyScalar(0.42) });
    this.huesos = new InstancedMesh(new CapsuleGeometry(1, 1, 5, 10), material, HUESOS.length);
    this.yemas = new InstancedMesh(new SphereGeometry(1, 12, 10), new MeshLambertMaterial({ color: "#ffb454", emissive: "#ffb454" }), 2);
    const claro = new Color(color).lerp(new Color("#ffffff"), 0.75);
    const calido = new Color(color).lerp(new Color("#ff9d7a"), 0.42);
    this.unas = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshLambertMaterial({ color: claro, emissive: claro.clone().multiplyScalar(0.5) }), DEDOS.length);
    this.palma = new InstancedMesh(new SphereGeometry(1, 12, 10), new MeshLambertMaterial({ color: calido, emissive: calido.clone().multiplyScalar(0.42) }), ALMOHADILLAS.length);
    for (const o of [this.huesos, this.yemas, this.unas, this.palma]) o.frustumCulled = false;
    this.grupo.add(this.huesos, this.yemas, this.unas, this.palma);
    this.grupo.visible = false;
  }

  actualizar(mostrar: boolean): void {
    const { mano, m, q, d, c, e } = this;
    this.grupo.visible = mostrar && mano.visible;
    if (!this.grupo.visible) return;
    HUESOS.forEach(([a, b, r], i) => {
      d.subVectors(mano.puntos[b], mano.puntos[a]);
      const largo = Math.max(0.002, d.length());
      q.setFromUnitVectors(ARRIBA, d.divideScalar(largo));
      c.addVectors(mano.puntos[a], mano.puntos[b]).multiplyScalar(0.5);
      // La cápsula mide 1 de caño + 2 radios; estirarla deforma apenas las puntas.
      m.compose(c, q, e.set(r, (largo + r * 1.2) / 3, r));
      this.huesos.setMatrixAt(i, m);
    });
    q.identity();
    [PULGAR, INDICE].forEach((p, i) => this.yemas.setMatrixAt(i, m.compose(mano.puntos[p], q, e.setScalar(0.0075 + mano.cierre * 0.0025))));
    this.yemas.material.emissiveIntensity = 0.25 + mano.cierre * 0.75;
    this.dibujarCaras();
    this.huesos.instanceMatrix.needsUpdate = this.yemas.instanceMatrix.needsUpdate = true;
  }

  /** Uñas del lado del dorso y almohadillas del lado de la palma. */
  private dibujarCaras(): void {
    const { mano, m, q, d, c, e, normal, lado } = this;
    const p = mano.puntos;
    // Sale de la palma: en la mano derecha, índice y meñique giran al revés que en la izquierda.
    normal.subVectors(p[INDICE_BASE], p[MUNECA]).cross(d.subVectors(p[MENIQUE_BASE], p[MUNECA])).normalize().multiplyScalar(mano.lado === 1 ? 1 : -1);
    DEDOS.forEach(([a, b], i) => {
      d.subVectors(p[b], p[a]).normalize();
      if (i === 0) {
        // La uña del pulgar mira para el costado, no para arriba como las demás.
        lado.subVectors(p[INDICE_BASE], p[MENIQUE_BASE]).normalize();
        c.copy(normal).multiplyScalar(-0.75).addScaledVector(lado, 0.65);
      } else {
        // Al doblar el dedo la uña acompaña: es perpendicular al hueso, del lado contrario a donde se dobla.
        lado.subVectors(p[MENIQUE_BASE], p[INDICE_BASE]).normalize();
        c.crossVectors(d, lado);
        c.multiplyScalar(mano.lado === 1 ? -1 : 1);
      }
      c.addScaledVector(d, -c.dot(d)).normalize();
      lado.crossVectors(d, c);
      m.makeBasis(lado, d, c);
      q.setFromRotationMatrix(m);
      const r = i === 0 ? 0.0075 : 0.006;
      c.multiplyScalar(r * 0.82).add(p[b]).addScaledVector(d, 0.001);
      this.unas.setMatrixAt(i, m.compose(c, q, e.set(r * 0.82, r * 1.15, r * 0.4)));
    });
    q.identity();
    ALMOHADILLAS.forEach(([a, b, k, r], i) => {
      c.lerpVectors(p[b], p[a], k).addScaledVector(normal, 0.0055);
      this.palma.setMatrixAt(i, m.compose(c, q, e.setScalar(r)));
    });
    this.unas.instanceMatrix.needsUpdate = this.palma.instanceMatrix.needsUpdate = true;
  }
}
