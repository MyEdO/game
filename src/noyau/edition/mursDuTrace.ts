/** Les murs des maisons d'un secteur tracé, tels que le bâti les relève : leurs portes, leurs vitres, ce qui est bâti en face, et ce qui s'y accroche
 *  sans rien recouvrir. PUR. MyEdO/game#7949 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { encombrementDHabillage, estHabillageDeMur, type HabillageDeMur, seRecouvrent } from '../../data/schemas/grammaire/encombrementDesAjouts';
import { dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { releverLeBati } from '../monde/bati/atelierDuMonde';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import type { Point } from '../monde/batiment/plan';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import { type Emprise } from '../monde/scene';
import { decorsDuBati } from '../monde/volume/passagesDuCorps';
import { facadesDuTrace } from './meublesDuTrace';
import { emptyScene } from '../monde/sceneNeuve';

export type MaisonMarchande = Extract<NonNullable<Emprise['batisseur']>, { type: 'maisonMarchande' }>;
type MurDuTrace = ReturnType<typeof facadesDuTrace>[number];
/** Le côté (cases) d'une cellule où se rangent les maisons, les décors et les portes. */
export const CELLULE = 8;
/** Le pas (m) dont se cherche ce qui tient devant un mur. */
export const PAS_M = 0.3;

/** Les murs des maisons d'`emprises`, parmi les `voisines` d'autres secteurs. */
export function mursDuTrace(emprises: readonly Emprise[], voisines: readonly Emprise[], rep: RepereTrace, cat: Catalogue) {
  const { enScene } = reperesDuReleve(rep), scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: [...emprises] };
  const { portes, vitres } = releverLeBati(scene, decorsDuBati(scene, cat), new Set());
  const maisons = indexDeBoites([...voisines, ...emprises].map((e) => [boiteDe(e.contour), e] as const), CELLULE);
  /** Vrai si rien de bâti hors de `e` ne tient à moins de `loin` mètres devant l'abscisse `x` du mur `mur`. */
  const degage = (e: Emprise, mur: MurDuTrace, x: number, loin: number) => {
    for (let d = PAS_M; d <= loin + 1e-6; d += PAS_M) {
      const p = enScene({ x: mur.x + mur.nz * x + mur.nx * d, y: mur.z - mur.nx * x + mur.nz * d });
      if (maisons(p, p, (v) => v.id !== e.id && dansLeContour(p, v.contour))) return false;
    }
    return true;
  };
  return {
    portes, degage,
    /** Les murs de la maison `e` : l'abscisse d'un point du relevé sur l'un d'eux, ses portes et ses jours, et la pose d'un habillage. */
    de(e: Emprise, maison: MaisonMarchande) {
      const murs = facadesDuTrace(e, rep, 0), ajouts = [...e.ajouts ?? []];
      const abscisse = (cote: number, p: Point) => (p.x - murs[cote].x) * murs[cote].nz - (p.y - murs[cote].z) * murs[cote].nx;
      const jours = (vitres.get(e.id) ?? []).flatMap(({ a, b, bas, haut }) => murs.flatMap((m, cote) => (
        Math.abs((a.x - m.x) * m.nx + (a.y - m.z) * m.nz) < PAS_M && Math.abs((b.x - m.x) * m.nx + (b.y - m.z) * m.nz) < PAS_M && m.longueur
          ? [{ cote, de: Math.min(abscisse(cote, a), abscisse(cote, b)), a: Math.max(abscisse(cote, a), abscisse(cote, b)), bas, haut }] : [])));
      const siennes = portes.filter((p) => p.emprise === e.id && murs[p.cote]?.longueur).map((p) => ({ ...p, a: abscisse(p.cote, { x: p.x, y: p.z }) }));
      /** Pose l'habillage `a` s'il tient sur son mur sans rien recouvrir, à `ecart` mètres au moins d'un jour. */
      const accrocher = (a: HabillageDeMur, ecart = 0) => {
        const { bas, haut, demi, decalage = 0 } = encombrementDHabillage(a, maison), x = a.x + decalage, large = demi + ecart;
        if (Math.abs(x) + demi > murs[a.cote!].longueur / 2 || bas < 0 || haut > maison.h || ajouts.some((b) => estHabillageDeMur(b) && seRecouvrent(a, b, maison))
          || jours.some((j) => j.cote === a.cote && j.de < x + large && j.a > x - large && j.bas < haut && j.haut > bas)) return false;
        ajouts.push(a);
        return true;
      };
      return { murs, ajouts, abscisse, jours, portes: siennes, accrocher };
    },
  };
}
