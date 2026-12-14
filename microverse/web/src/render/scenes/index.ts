import type { SimOutput } from "../../engines/types";
import type { SceneModule } from "../lab";
import { OrbitalScene } from "./orbital";
import { RelativityScene } from "./relativity";
import { RotationScene, ThermoScene } from "./globe";
import { ColonyScene } from "./colony";

export function createScene(out: SimOutput): SceneModule {
  switch (out.engine) {
    case "orbital": return new OrbitalScene();
    case "relativity": return new RelativityScene();
    case "rotation": return new RotationScene();
    case "thermo": return new ThermoScene();
    case "colony": return new ColonyScene();
  }
}
