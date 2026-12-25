import { Box3, Group, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import { arretsDeLAscenseur, equipageDeLAscenseur, type LotDeBati, type PlanDuBatiment, type Scene } from '../../src/noyau/index';
import { boutonDuGeste } from './geste';

/** Ce qu'une barque tient (m) : du bout d'un ponton à sa coque, d'un visiteur à ce bout pour y monter. */
const ACCOSTAGE_M = 0.35, A_PORTEE_M = 2.6;
/** L'œil du passager assis (m au-dessus de l'eau), et le temps de monter ou de descendre (s). */
const OEIL_ASSIS_M = 1.35, PAS_DE_BORD_S = 1.1;
/** L'allure d'une barque et d'un ascenseur (m/s). */
const ALLURE_M_S = { barque: 1.7, ascenseur: 1.1 };

const adoucir = (t: number) => t * t * (3 - 2 * t);

/** Ce qui porte un passager d'une rive à l'autre et en revient : `bout`, où le visiteur la prend ou l'appelle ; `pied`, où elle le
 *  laisse ; `quai`, où elle attend. */
interface Navette {
  corps: Object3D;
  rives: { bout: Vector3; pied: Vector3; quai: Vector3 }[];
  longueur: number;
  rive: number;
  allureMS: number;
  /** L'œil du passager au-dessus de son plancher (m) ; debout quand rien ne le dit. */
  oeilM?: number;
  /** Portée par l'eau, elle roule. */
  houle?: true;
  /** Ce qui monte quand elle descend. */
  contrepoids?: Object3D;
  /** Ce que dit le geste, de chaque rive pour partir, et pour l'appeler. */
  gestes: { partir: readonly [string, string]; appeler: string };
}

/** Les barques des pontons de `scene` (`traversee`), au repère du relevé, chacune à quai au bout du sien ou de celui où elle mène ;
 *  `eauM` est la cote du fleuve, `coqueDe` le modèle d'un véhicule, proue vers +Z. */
export async function armerLesBarques(scene: Scene, origine: { x: number; z: number }, eauM: number, coqueDe: (vehicule: string) => Promise<Group>) {
  const pontons = scene.pontons ?? [], flotte = new Group(), local = (p: { x: number; z: number }) => new Vector3(p.x - origine.x, 0, p.z - origine.z);
  const navettes = await Promise.all(pontons.flatMap((p) => p.traversee ? [{ p, t: p.traversee }] : []).map(async ({ p, t }): Promise<Navette> => {
    const corps = await coqueDe(t.vehicule.id), demiLongueurM = new Box3().setFromObject(corps).max.z;
    const rives = [p, pontons.find(({ id }) => id === t.vers)!].map(({ passerelle }) => {
      const [avant, bout] = passerelle.slice(-2).map(local), dehors = bout.clone().sub(avant).normalize();
      return { bout, pied: bout.clone().addScaledVector(dehors, -1), quai: bout.clone().addScaledVector(dehors, ACCOSTAGE_M + demiLongueurM).setY(eauM) };
    });
    const sens = rives[1].quai.clone().sub(rives[0].quai);
    corps.rotation.y = Math.atan2(sens.x, sens.z);
    corps.position.copy(rives[0].quai);
    flotte.add(corps);
    return {
      corps, rives, longueur: sens.length(), rive: 0, allureMS: ALLURE_M_S.barque, oeilM: OEIL_ASSIS_M, houle: true,
      gestes: { partir: ['E · Traverser en barque', 'E · Traverser en barque'], appeler: 'E · Héler la barque' },
    };
  }));
  return { flotte, navettes };
}

/** Les ascenseurs des bâtiments de `plans`, au repère du relevé, cabine en bas ; `altitudeDe` donne la cote du rez d'une emprise, et
 *  `dessiner` met en scène les lots d'une cabine ou d'un contrepoids. */
export async function armerLesAscenseurs(plans: readonly PlanDuBatiment[], origine: { x: number; z: number }, altitudeDe: (emprise: string) => number, dessiner: (lots: readonly LotDeBati[]) => Promise<Object3D>) {
  const equipages = new Group();
  const navettes = await Promise.all(plans.flatMap((plan) => plan.ascenseurs.map((l) => ({ l, emprise: plan.planchers.find((c) => c.emprise)!.emprise! }))).map(async ({ l, emprise }): Promise<Navette> => {
    const lots = equipageDeLAscenseur(l), [corps, contrepoids] = await Promise.all([dessiner(lots.cabine), dessiner(lots.contrepoids)]), cage = new Group();
    const rives = arretsDeLAscenseur(l).map(({ attente, solM, cabine, cabineM }) => {
      const bout = new Vector3(attente.x - origine.x, solM, attente.y - origine.z);
      return { bout, pied: bout, quai: new Vector3(cabine.x - origine.x, cabineM, cabine.y - origine.z) };
    });
    cage.position.y = altitudeDe(emprise);
    corps.position.copy(rives[0].quai);
    contrepoids.position.copy(rives[1].quai);
    equipages.add(cage.add(corps, contrepoids));
    return {
      corps, contrepoids, rives, longueur: rives[1].quai.y - rives[0].quai.y, rive: 0, allureMS: ALLURE_M_S.ascenseur,
      gestes: { partir: ['E · Monter par l’ascenseur', 'E · Descendre par l’ascenseur'], appeler: 'E · Appeler l’ascenseur' },
    };
  }));
  return { equipages, navettes };
}

/** Le visiteur `camera` au bord des `navettes` : il en prend une, ou l'appelle de l'autre rive ; `oeilM` est la hauteur de son œil debout, et `debout`
 *  la cote où il le tient en un point de la scène, en mètres. */
export function suivreLesNavettes(racine: HTMLElement, camera: PerspectiveCamera, navettes: readonly Navette[], debout: (p: Vector3) => number, oeilM: number) {
  type Voyage = { navette: Navette; de: number; temps: number; duree: number; depart: Vector3; passager: boolean };
  let voyage: Voyage | undefined;
  const aide = boutonDuGeste(racine);
  const proche = () => {
    for (const navette of navettes) for (const [i, { bout }] of navette.rives.entries()) {
      if (Math.abs(camera.position.y - debout(bout)) < 0.5 && Math.hypot(camera.position.x - bout.x, camera.position.z - bout.z) < A_PORTEE_M) return { navette, i };
    }
    return undefined;
  };
  function indiquer(libre = true) {
    const ici = libre && !voyage ? proche() : undefined;
    aide.hidden = !ici;
    if (ici) aide.textContent = ici.navette.rive === ici.i ? ici.navette.gestes.partir[ici.i] : ici.navette.gestes.appeler;
  }
  function actionner() {
    if (voyage) return true;
    const ici = proche();
    if (!ici) return false;
    const { navette, i } = ici, passager = navette.rive === i;
    voyage = { navette, de: navette.rive, temps: 0, duree: navette.longueur / navette.allureMS + 2 * PAS_DE_BORD_S, depart: camera.position.clone(), passager };
    indiquer();
    return true;
  }
  aide.onclick = () => actionner();
  /** Pose la navette et ce qui la contrebalance à `part` du chemin d'une rive à l'autre. */
  const placer = ({ corps, rives, contrepoids }: Navette, de: number, part: number) => {
    corps.position.lerpVectors(rives[de].quai, rives[1 - de].quai, part);
    contrepoids?.position.lerpVectors(rives[1 - de].quai, rives[de].quai, part);
  };
  /** Mène la navette en route ; vrai à l'arrivée. */
  function avancer(dt: number) {
    if (!voyage) return false;
    const v = voyage, { corps, rives, houle } = v.navette, vers = rives[1 - v.de];
    v.temps = Math.min(v.duree, v.temps + dt);
    const part = Math.max(0, Math.min(1, (v.temps - PAS_DE_BORD_S) / (v.duree - 2 * PAS_DE_BORD_S)));
    placer(v.navette, v.de, adoucir(part));
    if (houle) {
      corps.position.y += 0.03 * Math.sin(1.7 * v.temps) * Math.sin(Math.PI * part);
      corps.rotation.z = 0.025 * Math.sin(1.3 * v.temps) * Math.sin(Math.PI * part);
    }
    if (v.passager) {
      const aBord = corps.position.clone().setY(corps.position.y + (v.navette.oeilM ?? oeilM));
      const monte = adoucir(Math.min(1, v.temps / PAS_DE_BORD_S)), descend = adoucir(Math.max(0, 1 - (v.duree - v.temps) / PAS_DE_BORD_S));
      camera.position.lerpVectors(v.depart, aBord, monte).lerp(vers.pied.clone().setY(debout(vers.pied)), descend);
    }
    if (v.temps < v.duree) return false;
    v.navette.rive = 1 - v.de;
    voyage = undefined;
    return true;
  }
  return {
    actionner, indiquer, avancer,
    aBord: () => !!voyage?.passager,
    /** Laisse à quai, d'où elle partait, la navette en route. */
    debarquer() {
      if (voyage) placer(voyage.navette, voyage.de, 0);
      voyage = undefined;
    },
    demonter: () => aide.remove(),
  };
}
