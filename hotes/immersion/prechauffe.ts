import {
  DirectionalLight,
  HalfFloatType,
  Light,
  type LightShadow,
  type Material,
  Mesh,
  type Object3D,
  OrthographicCamera,
  PointLight,
  type Scene,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { LOIN_DE_L_OEIL } from './lumiere';

/** La couche three des seuls maillages de l'envoi en cours. */
const COUCHE_DE_L_ENVOI = 31;
/** Les maillages d'un envoi, au plus. */
const MAILLAGES_PAR_ENVOI = 24;

/** Envoie ce que montre `monde` à la carte graphique avant sa première image : ses programmes compilés de front, puis ses maillages matière
 *  par matière, dessinés dans une cible d'un pixel, `respirer` entre deux envois. `avancer` reçoit la part faite. #7374 */
export async function prechauffer(rendu: WebGLRenderer, scene: Scene, monde: Object3D, respirer: () => Promise<void>, avancer: (part: number) => void, signal: AbortSignal, optique: Promise<unknown> | undefined) {
  signal.throwIfAborted();
  const parMatiere = new Map<Material, Mesh[]>();
  monde.traverseVisible((o) => {
    if (!(o instanceof Mesh)) return;
    const [m] = [o.material].flat() as Material[];
    const maillages = parMatiere.get(m);
    if (maillages) maillages.push(o);
    else parMatiere.set(m, [o]);
  });
  const envois = [...parMatiere.values()].flatMap((maillages) =>
    Array.from({ length: Math.ceil(maillages.length / MAILLAGES_PAR_ENVOI) }, (_, i) => maillages.slice(i * MAILLAGES_PAR_ENVOI, (i + 1) * MAILLAGES_PAR_ENVOI)));
  const ombres: LightShadow[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Light)) return;
    o.layers.enable(COUCHE_DE_L_ENVOI);
    if (o instanceof DirectionalLight || o instanceof PointLight) ombres.push(o.shadow);
  });
  const ombrer = () => { rendu.shadowMap.needsUpdate = true; for (const ombre of ombres) ombre.needsUpdate = true; };
  const portee = LOIN_DE_L_OEIL;
  const oeil = new OrthographicCamera(-portee, portee, portee, -portee, -portee, portee);
  const cible = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  try {
    rendu.setRenderTarget(cible);
    const programmes = rendu.compileAsync(scene, oeil);
    rendu.setRenderTarget(null);
    const compilation = Promise.all([programmes, optique]);
    await new Promise<void>((finir, refuser) => {
      const interrompre = () => refuser(signal.reason);
      signal.addEventListener('abort', interrompre, { once: true });
      compilation.then(() => finir(), refuser).finally(() => signal.removeEventListener('abort', interrompre));
    });
    signal.throwIfAborted();
    oeil.layers.set(COUCHE_DE_L_ENVOI);
    ombrer();
    for (const [i, envoi] of envois.entries()) {
      for (const o of envoi) o.layers.enable(COUCHE_DE_L_ENVOI);
      try {
        rendu.setRenderTarget(cible);
        rendu.render(scene, oeil);
      } finally {
        rendu.setRenderTarget(null);
        for (const o of envoi) o.layers.disable(COUCHE_DE_L_ENVOI);
      }
      avancer((i + 1) / envois.length);
      await respirer();
    }
  } finally {
    ombrer();
    cible.dispose();
  }
}
