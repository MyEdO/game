/** Les meubles des maisons que personne n'a décrites, posés autour de l'œil et retirés derrière lui. MyEdO/game#7949 */
import { type Group, InstancedBufferAttribute, Matrix4, type Vector3 } from 'three';
import { carreDeLaDistanceAuSegment, dansLeContour, ENJAMBEE_M, type MaisonDOffice, type MeubleDOffice } from '../../src/noyau/index';
import { indexDeBoites } from '../../src/geometry/indexDeBoites';
import type { DessinDuDecor } from './portee';

/** Jusqu'où (m) de l'œil un meuble se dessine, et de combien (m) l'œil avance avant que le tri se refasse. */
const PORTEE_M = 18, PAS_M = 2;
/** Les maisons meublées en une image au plus. */
const MAISONS_PAR_IMAGE = 4;
/** Le pas (m) de l'index des maisons. */
const CELLULE_M = 16;
type Point = { x: number; y: number };
/** Un maillage d'un meuble : ses dessins selon la distance, et sa place dans le meuble. */
interface MaillageDeMeuble { dessins: readonly DessinDuDecor[]; place: Matrix4 }

/** Pose dans `groupe` les meubles des `maisons`. `origine` est celle du relevé, `altitudeDe` le pied d'une maison, `charger` lit une fois les maillages d'un
 *  meuble, vieillis chez les pauvres, et `changer` redemande une image. */
export function meublerAutour(maisons: readonly MaisonDOffice[], groupe: Group, { origine, altitudeDe, pauvre, charger, changer }: {
  origine: { x: number; z: number }; altitudeDe: (emprise: string) => number; pauvre: (emprise: string) => boolean;
  charger: (prop: string, vieilli: boolean) => Promise<MaillageDeMeuble[]>; changer: () => void;
}) {
  const index = indexDeBoites(maisons.map((m) => [m.boite, m] as const), CELLULE_M), meublees = new Set<MaisonDOffice>();
  const modeles = new Map<string, MaillageDeMeuble[] | null>();
  let dernier: Vector3 | undefined, coupe = 0, aRefaire = false;
  const modeleDe = (prop: string, vieilli: boolean) => {
    const cle = `${prop}|${vieilli}`;
    if (!modeles.has(cle)) {
      modeles.set(cle, null);
      void charger(prop, vieilli).then((lus) => {
        for (const { dessins } of lus) for (const { dessin } of dessins) {
          dessin.count = 0;
          dessin.visible = false;
          groupe.add(dessin);
        }
        modeles.set(cle, lus);
        aRefaire = true;
        changer();
      });
    }
    return cle;
  };
  const enPlace = ({ x, z, lacet, sol }: MeubleDOffice, altitude: number) => new Matrix4().makeRotationY((180 - lacet) * Math.PI / 180).setPosition(x - origine.x, sol + altitude, z - origine.z);
  const autour = (p: Point, m: number) => {
    const trouvees: MaisonDOffice[] = [];
    index({ x: p.x - m, y: p.y - m }, { x: p.x + m, y: p.y + m }, (maison) => { trouvees.push(maison); return false; });
    return trouvees;
  };
  return {
    /** Montre les meubles à portée de l'œil, `dedansM` comme `suivreLaPortee`, et dit si l'un d'eux a paru ou disparu. */
    suivre(oeil: Vector3, dedansM = 0): boolean {
      if (dernier && !aRefaire && dedansM === coupe && oeil.distanceTo(dernier) < PAS_M) return false;
      [dernier, coupe, aRefaire] = [oeil.clone(), dedansM, false];
      const portee = Math.max(PORTEE_M, dedansM), poses = new Map<string, { pose: Matrix4; ecart: number }[]>();
      let neuves = 0;
      for (const maison of new Set(autour({ x: oeil.x + origine.x, y: oeil.z + origine.z }, portee))) {
        if (!meublees.has(maison)) {
          if (++neuves > MAISONS_PAR_IMAGE) { aRefaire = true; continue; }
          meublees.add(maison);
        }
        const altitude = altitudeDe(maison.emprise), vieilli = pauvre(maison.emprise);
        for (const m of maison.meubles()) {
          const ecart = Math.hypot(m.x - origine.x - oeil.x, m.sol + altitude - oeil.y, m.z - origine.z - oeil.z);
          if (ecart >= portee) continue;
          const cle = modeleDe(m.prop, vieilli), liste = poses.get(cle) ?? poses.set(cle, []).get(cle)!;
          liste.push({ pose: enPlace(m, altitude), ecart });
        }
      }
      if (aRefaire) changer();
      const instance = new Matrix4();
      let change = false;
      for (const [cle, maillages] of modeles) for (const { dessins, place } of maillages ?? []) for (const { dessin, deM, aM } of dessins) {
        const vus = (poses.get(cle) ?? []).filter(({ ecart }) => ecart >= deM && ecart < aM);
        if (!vus.length && !dessin.count) continue;
        if (vus.length > dessin.instanceMatrix.count) {
          dessin.dispose();
          dessin.instanceMatrix = new InstancedBufferAttribute(new Float32Array(32 * vus.length), 16);
        }
        vus.forEach(({ pose }, i) => dessin.setMatrixAt(i, instance.multiplyMatrices(pose, place)));
        dessin.count = vus.length;
        dessin.visible = vus.length > 0;
        dessin.instanceMatrix.needsUpdate = true;
        if (dessin.visible) dessin.computeBoundingSphere();
        change = true;
      }
      return change;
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
