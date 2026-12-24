import { Box3, Group, Vector3, type PerspectiveCamera } from 'three';
import type { Scene } from '../../src/noyau/index';
import { boutonDuGeste } from './geste';

/** Ce qu'une barque tient (m) : du bout d'un ponton à sa coque, d'un visiteur à ce bout pour y monter. */
const ACCOSTAGE_M = 0.35, A_PORTEE_M = 2.6;
/** L'œil du passager assis (m au-dessus de l'eau), l'allure de la barque (m/s), et le temps de monter ou de descendre (s). */
const OEIL_ASSIS_M = 1.35, ALLURE_M_S = 1.7, PAS_DE_BORD_S = 1.1;

const adoucir = (t: number) => t * t * (3 - 2 * t);

/** Les barques des pontons de `scene` (`traversee`), au repère du relevé, chacune à quai au bout du sien ou de celui où elle mène ;
 *  `eauM` est la cote du fleuve, `coqueDe` le modèle d'un véhicule, proue vers +Z. */
export async function armerLesBarques(scene: Scene, origine: { x: number; z: number }, eauM: number, coqueDe: (vehicule: string) => Promise<Group>) {
  const pontons = scene.pontons ?? [], flotte = new Group(), local = (p: { x: number; z: number }) => new Vector3(p.x - origine.x, 0, p.z - origine.z);
  const barques = await Promise.all(pontons.flatMap((p) => p.traversee ? [{ p, t: p.traversee }] : []).map(async ({ p, t }) => {
    const corps = await coqueDe(t.vehicule.id), demiLongueurM = new Box3().setFromObject(corps).max.z;
    const rives = [p, pontons.find(({ id }) => id === t.vers)!].map(({ passerelle }) => {
      const [avant, bout] = passerelle.slice(-2).map(local), dehors = bout.clone().sub(avant).normalize();
      return { bout, pied: bout.clone().addScaledVector(dehors, -1), quai: bout.clone().addScaledVector(dehors, ACCOSTAGE_M + demiLongueurM).setY(eauM) };
    });
    const sens = rives[1].quai.clone().sub(rives[0].quai);
    corps.rotation.y = Math.atan2(sens.x, sens.z);
    corps.position.copy(rives[0].quai);
    flotte.add(corps);
    return { corps, rives, longueur: sens.length(), rive: 0 };
  }));
  return { flotte, barques };
}

/** Le visiteur `camera` au bord des `barques` : il en prend une, ou la hèle de l'autre rive ; `debout` donne la hauteur de son œil
 *  debout en un point de la scène, en mètres. */
export function suivreLesBarques(racine: HTMLElement, camera: PerspectiveCamera, barques: Awaited<ReturnType<typeof armerLesBarques>>['barques'], debout: (x: number, z: number) => number) {
  type Voyage = { barque: (typeof barques)[number]; de: number; temps: number; duree: number; depart: Vector3; passager: boolean };
  let voyage: Voyage | undefined;
  const aide = boutonDuGeste(racine);
  const proche = () => {
    for (const barque of barques) for (const [i, { bout }] of barque.rives.entries()) {
      if (Math.abs(camera.position.y - debout(bout.x, bout.z)) < 0.5 && Math.hypot(camera.position.x - bout.x, camera.position.z - bout.z) < A_PORTEE_M) return { barque, i };
    }
    return undefined;
  };
  function indiquer(libre = true) {
    const ici = libre && !voyage ? proche() : undefined;
    aide.hidden = !ici;
    if (ici) aide.textContent = ici.barque.rive === ici.i ? 'E · Traverser en barque' : 'E · Héler la barque';
  }
  function actionner() {
    if (voyage) return true;
    const ici = proche();
    if (!ici) return false;
    const { barque, i } = ici, passager = barque.rive === i;
    voyage = { barque, de: barque.rive, temps: 0, duree: barque.longueur / ALLURE_M_S + 2 * PAS_DE_BORD_S, depart: camera.position.clone(), passager };
    indiquer();
    return true;
  }
  aide.onclick = () => actionner();
  /** Mène la barque en route ; vrai à l'accostage. */
  function avancer(dt: number) {
    if (!voyage) return false;
    const v = voyage, { corps, rives } = v.barque, [de, vers] = [rives[v.de], rives[1 - v.de]];
    v.temps = Math.min(v.duree, v.temps + dt);
    const part = Math.max(0, Math.min(1, (v.temps - PAS_DE_BORD_S) / (v.duree - 2 * PAS_DE_BORD_S)));
    corps.position.lerpVectors(de.quai, vers.quai, adoucir(part)).y += 0.03 * Math.sin(1.7 * v.temps) * Math.sin(Math.PI * part);
    corps.rotation.z = 0.025 * Math.sin(1.3 * v.temps) * Math.sin(Math.PI * part);
    if (v.passager) {
      const assis = corps.position.clone().setY(corps.position.y + OEIL_ASSIS_M);
      const monte = adoucir(Math.min(1, v.temps / PAS_DE_BORD_S)), descend = adoucir(Math.max(0, 1 - (v.duree - v.temps) / PAS_DE_BORD_S));
      camera.position.lerpVectors(v.depart, assis, monte).lerp(vers.pied.clone().setY(debout(vers.pied.x, vers.pied.z)), descend);
    }
    if (v.temps < v.duree) return false;
    v.barque.rive = 1 - v.de;
    voyage = undefined;
    return true;
  }
  return {
    actionner, indiquer, avancer,
    aBord: () => !!voyage?.passager,
    /** Laisse à quai, d'où elle partait, la barque en route. */
    debarquer() {
      if (voyage) voyage.barque.corps.position.copy(voyage.barque.rives[voyage.de].quai);
      voyage = undefined;
    },
    demonter: () => aide.remove(),
  };
}
