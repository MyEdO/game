/** Les meubles des maisons que personne n'a décrites, posés autour de l'œil et retirés derrière lui. MyEdO/game#7949 */
import { Matrix4, Vector3 } from 'three';
import type { Compiler } from './prechauffe';
import { carreDeLaDistanceAuSegment, dansLeContour, ENJAMBEE_M, type MaisonDOffice, type MeubleDOffice, type SourceDeLumiere } from '../../src/noyau/index';
import { indexDeBoites } from '../../src/geometry/indexDeBoites';
import { type Feu, selonLeursFlammes } from './feux';
import type { Flammes, FoyerPose } from './flammes';
import type { DecorPose, DecorsReunis, DessinDuDecor } from './decorsReunis';

/** Jusqu'où (m) de l'œil un meuble se dessine, et de combien (m) l'œil avance avant que le tri se refasse. */
const PORTEE_M = 18, PAS_M = 2;
/** Le pas (m) de l'index des maisons. */
const CELLULE_M = 16;
type Point = { x: number; y: number };
/** Un maillage d'un meuble : ses dessins selon la distance, et sa place dans le meuble. */
interface MaillageDeMeuble { dessins: readonly DessinDuDecor[]; place: Matrix4 }
/** Un meuble lu, ses foyers dans son repère, et la source qu'il est s'il éclaire. */
export interface MeubleCharge { maillages: readonly MaillageDeMeuble[]; foyers: readonly FoyerPose[]; source?: SourceDeLumiere }
/** Un meuble en place, et ses foyers qu'on y voit brûler. */
interface MeubleAllume { foyers: readonly FoyerPose[]; feu?: Feu }

/** Pose parmi `decors` les meubles des `maisons`. `origine` est celle du relevé, `altitudeDe` le pied d'une maison, `charger` lit une fois les maillages d'un
 *  meuble, vieillis chez les pauvres, `bruler` allume les flammes de ceux qui brûlent, et `changer` redemande une image. */
export function meublerAutour(maisons: readonly MaisonDOffice[], decors: Pick<DecorsReunis, 'decor'>, { origine, altitudeDe, pauvre, charger, bruler, changer, compiler, signal }: {
  compiler: Compiler; signal: AbortSignal;
  origine: { x: number; z: number }; altitudeDe: (emprise: string) => number; pauvre: (emprise: string) => boolean;
  charger: (prop: string, vieilli: boolean) => Promise<MeubleCharge>; bruler: (foyers: readonly FoyerPose[]) => Flammes; changer: () => void;
}) {
  const index = indexDeBoites(maisons.map((m) => [m.boite, m] as const), CELLULE_M), meublees = new Set<MaisonDOffice>();
  type Pose = { decor: DecorPose; place: Matrix4 };
  const modeles = new Map<string, (MeubleCharge & { poses: readonly Pose[] }) | null>(), demandes = new Set<string>(), montres = new Set<string>(), flammes = bruler([]);
  let enTravaux: MaisonDOffice | undefined, dernier: Vector3 | undefined, coupe = 0, aRefaire = false, allumes: ReadonlyMap<MeubleDOffice, MeubleAllume> = new Map(), feux: readonly Feu[] = [];
  async function preparer(cle: string, prop: string, vieilli: boolean) {
    const poses: Pose[] = [];
    try {
      const lus = await charger(prop, vieilli);
      signal.throwIfAborted();
      for (const { dessins, place } of lus.maillages) poses.push({ decor: decors.decor(dessins, true), place });
      await Promise.all(poses.map(({ decor }) => decor.preparer(compiler)));
      signal.throwIfAborted();
      modeles.set(cle, { ...lus, poses });
    } catch (erreur) {
      for (const { decor } of poses) decor.oublier();
      modeles.delete(cle);
      if (!signal.aborted) console.error('Préparation du meuble ' + cle, erreur);
      return;
    }
    aRefaire = true;
    changer();
  }
  const modeleDe = (prop: string, vieilli: boolean) => {
    const cle = `${prop}|${vieilli}`;
    if (!modeles.has(cle) && !demandes.has(cle)) {
      modeles.set(cle, null);
      void preparer(cle, prop, vieilli);
    }
    demandes.add(cle);
    return cle;
  };
  const enPlace = ({ x, z, lacet, sol }: MeubleDOffice, altitude: number) => new Matrix4().makeRotationY((180 - lacet) * Math.PI / 180).setPosition(x - origine.x, sol + altitude, z - origine.z);
  const autour = (p: Point, m: number) => {
    const trouvees: MaisonDOffice[] = [];
    index({ x: p.x - m, y: p.y - m }, { x: p.x + m, y: p.y + m }, (maison) => { trouvees.push(maison); return false; });
    return trouvees;
  };
  /** Les foyers et le feu de `meuble`, les mêmes tant qu'il est posé. */
  const allume = (meuble: MeubleDOffice, { foyers, source }: MeubleCharge, pose: Matrix4): MeubleAllume => {
    const connu = allumes.get(meuble);
    if (connu) return connu;
    const poses = foyers.map((f) => ({ ...f, place: f.place.clone().applyMatrix4(pose) })), siens = poses.filter(({ genre }) => genre !== 'vapeur'), solM = pose.elements[13];
    const place = siens.reduce((s, f) => s.addScaledVector(f.place, 1 / siens.length), new Vector3());
    return { foyers: poses, feu: source && siens.length ? selonLeursFlammes(siens)({ place, couleur: source.couleur, energie: source.energie, porteeM: source.rayonCases, abrite: true, solM: () => solM }) : undefined };
  };
  return {
    flammes,
    /** Les feux des meubles montrés. */
    feux: (): readonly Feu[] => feux,
    /** Montre les meubles à portée de l'œil, `dedansM` comme `suivreLaPortee`. */
    suivre(oeil: Vector3, dedansM = 0): void {
      if (signal.aborted) return;
      // Une image ne meuble qu'une pièce.
      if (enTravaux) {
        if (!enTravaux.avancer()) return changer();
        meublees.add(enTravaux);
        enTravaux = undefined;
        aRefaire = true;
      }
      if (dernier && !aRefaire && dedansM === coupe && oeil.distanceTo(dernier) < PAS_M) return;
      [dernier, coupe, aRefaire] = [oeil.clone(), dedansM, false];
      const portee = Math.max(PORTEE_M, dedansM), poses = new Map<string, Matrix4[]>(), brulent = new Map<MeubleDOffice, MeubleAllume>();
      for (const maison of new Set(autour({ x: oeil.x + origine.x, y: oeil.z + origine.z }, portee))) {
        if (!meublees.has(maison)) { enTravaux ??= maison; continue; }
        const altitude = altitudeDe(maison.emprise), vieilli = pauvre(maison.emprise);
        for (const m of maison.meubles()) {
          const ecart = Math.hypot(m.x - origine.x - oeil.x, m.sol + altitude - oeil.y, m.z - origine.z - oeil.z);
          if (ecart >= portee) continue;
          const cle = modeleDe(m.prop, vieilli), liste = poses.get(cle) ?? poses.set(cle, []).get(cle)!;
          const pose = enPlace(m, altitude), modele = modeles.get(cle);
          liste.push(pose);
          if (modele?.foyers.length) brulent.set(m, allume(m, modele, pose));
        }
      }
      if (enTravaux) changer();
      for (const cle of demandes) if (!poses.has(cle)) demandes.delete(cle);
      const place = new Matrix4();
      for (const [cle, modele] of modeles) {
        const siennes = poses.get(cle) ?? [];
        if (!modele || (!siennes.length && !montres.has(cle))) continue;
        for (const m of modele.poses) m.decor.placer(siennes.flatMap((pose) => place.multiplyMatrices(pose, m.place).toArray()));
        if (siennes.length) montres.add(cle);
        else montres.delete(cle);
      }
      if (brulent.size !== allumes.size || [...brulent.keys()].some((m) => !allumes.has(m))) {
        allumes = brulent;
        flammes.tenir([...brulent.values()].flatMap(({ foyers }) => foyers));
        feux = [...brulent.values()].flatMap(({ feu }) => feu ?? []);
      }
    },
    /** Aucun meuble n'arrête-t-il un corps de rayon `rayonM` allant de `de` à `vers` (m du relevé), ses pieds à la cote `y` au-dessus de la rue ? */
    passageLibre(de: Point, vers: Point, y: number, rayonM: number): boolean {
      const ecart = (p: Point, contour: readonly Point[]) => (dansLeContour(p, contour) ? 0 : Math.min(...contour.map((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length]))));
      return autour(vers, 1).every((maison) => maison.meubles().every(({ contour, sol, haut }) => {
        if (haut < ENJAMBEE_M || Math.abs(sol - y) > ENJAMBEE_M) return true;
        const apres = ecart(vers, contour);
        return apres >= rayonM ** 2 || apres > ecart(de, contour);
      }));
    },
  };
}
export type MobilierAutour = ReturnType<typeof meublerAutour>;
