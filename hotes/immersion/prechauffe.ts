import {
  DirectionalLight,
  HalfFloatType,
  Light,
  type LightShadow,
  Line,
  type Material,
  Mesh,
  Object3D,
  OrthographicCamera,
  PointLight,
  Points,
  type Scene,
  Sprite,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { LOIN_DE_L_OEIL } from './lumiere';
import { cibleDuMonde } from './optique';

/** La couche three des seuls maillages de l'envoi en cours. */
const COUCHE_DE_L_ENVOI = 31;
/** Les maillages d'un envoi, au plus. */
const MAILLAGES_PAR_ENVOI = 6;

const MATIERES_PAR_LOT = 12;

function lotsDeProgrammes(scene: Scene, monde: Object3D) {
  const visibles = new Set<Mesh>();
  monde.traverseVisible((o) => { if (o instanceof Mesh) visibles.add(o); });
  const lots: { lot: Object3D; maillages: Mesh[] }[] = [];
  const matieres = new Set<Material>();
  let objets: Object3D[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Mesh || o instanceof Points || o instanceof Line || o instanceof Sprite)) return;
    const propres = new Set<Material>(Array.isArray(o.material) ? o.material : [o.material]);
    let nombre = matieres.size;
    for (const m of propres) if (!matieres.has(m)) nombre++;
    if (!objets.length || nombre > MATIERES_PAR_LOT) {
      matieres.clear();
      const lot = new Object3D(), membres: Object3D[] = [];
      // WebGLRenderer.compile (r188) parcourt les lumières par traverseVisible et les matières par traverse.
      lot.traverse = (visiter) => { for (const membre of membres) visiter(membre); };
      lots.push({ lot, maillages: [] });
      objets = membres;
    }
    objets.push(o);
    if (o instanceof Mesh && visibles.has(o)) lots[lots.length - 1].maillages.push(o);
    for (const m of propres) matieres.add(m);
  });
  return lots;
}

async function attendre(travail: Promise<unknown>, signal: AbortSignal) {
  let interrompre!: () => void;
  const interruption = new Promise<never>((_, refuser) => {
    interrompre = () => refuser(signal.reason);
    if (signal.aborted) interrompre();
    else signal.addEventListener('abort', interrompre, { once: true });
  });
  try {
    await Promise.race([travail, interruption]);
    signal.throwIfAborted();
  } finally {
    signal.removeEventListener('abort', interrompre);
  }
}

/** Compile chaque lot de la scène puis dessine ses maillages visibles de `monde` dans une cible d'un pixel. #7374 */
export async function prechauffer(rendu: WebGLRenderer, scene: Scene, monde: Object3D, respirer: () => Promise<void>, avancer: (part: number) => void, signal: AbortSignal, optique: Promise<unknown> | undefined) {
  signal.throwIfAborted();
  const lots = lotsDeProgrammes(scene, monde);
  const total = lots.reduce((n, { maillages }) => n + 1 + Math.ceil(maillages.length / MAILLAGES_PAR_ENVOI), 0);
  let faits = 0;
  async function progresser() {
    signal.throwIfAborted();
    avancer(++faits / total);
    if (faits < total) await attendre(respirer(), signal);
  }
  const lumieres: Light[] = [], ombres: LightShadow[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Light)) return;
    if (!o.layers.isEnabled(COUCHE_DE_L_ENVOI)) lumieres.push(o);
    if (o instanceof DirectionalLight || o instanceof PointLight) ombres.push(o.shadow);
  });
  const ombrer = () => { rendu.shadowMap.needsUpdate = true; for (const ombre of ombres) ombre.needsUpdate = true; };
  const portee = LOIN_DE_L_OEIL;
  const oeil = new OrthographicCamera(-portee, portee, portee, -portee, -portee, portee);
  const cible = optique ? cibleDuMonde(rendu) : new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  function dansLaCible<T>(deposer: () => T) {
    const precedente = rendu.getRenderTarget(), face = rendu.getActiveCubeFace(), niveau = rendu.getActiveMipmapLevel();
    try {
      rendu.setRenderTarget(cible);
      return deposer();
    } finally {
      rendu.setRenderTarget(precedente, face, niveau);
    }
  }
  let premierePasse = true;
  try {
    if (!lots.length) {
      if (optique) await attendre(optique, signal);
      avancer(1);
    }
    for (const [i, { lot, maillages }] of lots.entries()) {
      signal.throwIfAborted();
      const compiler = async () => dansLaCible(() => rendu.compileAsync(lot, oeil, scene));
      await attendre(i === 0 ? Promise.all([compiler(), optique]) : compiler(), signal);
      await progresser();
      for (let j = 0; j < maillages.length; j += MAILLAGES_PAR_ENVOI) {
        signal.throwIfAborted();
        const ajouts = maillages.slice(j, j + MAILLAGES_PAR_ENVOI).filter((o) => !o.layers.isEnabled(COUCHE_DE_L_ENVOI));
        if (premierePasse) {
          ombrer();
          premierePasse = false;
        }
        oeil.layers.set(COUCHE_DE_L_ENVOI);
        for (const o of lumieres) o.layers.enable(COUCHE_DE_L_ENVOI);
        for (const o of ajouts) o.layers.enable(COUCHE_DE_L_ENVOI);
        try {
          dansLaCible(() => rendu.render(scene, oeil));
        } finally {
          for (const o of ajouts) o.layers.disable(COUCHE_DE_L_ENVOI);
          for (const o of lumieres) o.layers.disable(COUCHE_DE_L_ENVOI);
          oeil.layers.set(0);
        }
        await progresser();
      }
    }
  } finally {
    ombrer();
    cible.dispose();
  }
}
