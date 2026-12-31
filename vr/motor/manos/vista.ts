import { CapsuleGeometry, Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3 } from "three";
import { HUESOS, INDICE, PULGAR } from "./geometria.ts";
import type { Mano } from "./rastreador.ts";

const ARRIBA = new Vector3(0, 1, 0);

/** Dibuja una mano como un guante: cada hueso es una cápsula. */
export class VistaMano {
  readonly grupo = new Group();
  private readonly mano: Mano;
  private readonly huesos: InstancedMesh;
  private readonly yemas: InstancedMesh<SphereGeometry, MeshLambertMaterial>;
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
    this.huesos.frustumCulled = this.yemas.frustumCulled = false;
    this.grupo.add(this.huesos, this.yemas);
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
    this.huesos.instanceMatrix.needsUpdate = this.yemas.instanceMatrix.needsUpdate = true;
  }
}
