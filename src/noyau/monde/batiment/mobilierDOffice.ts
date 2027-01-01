/** Le mobilier des maisons que personne n'a décrites, calculé à l'approche de l'œil. PUR. MyEdO/game#7949 */
import { type Catalogue, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { encombrementDuProp } from '../../../data/schemas/props.types';
import { type BoiteDuPlan, boiteDe } from '../../../geometry/indexDeBoites';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { tableTotale } from '../../../lib/tableTotale';
import { combleHabitable } from '../bati/combleHabitable';
import type { BatiDUnMorceau } from '../bati/atelierDuMonde';
import type { Scene } from '../scene';
import { boutsDesPassages, contourDuGabarit, type Gabarits, type MeubleDuPlan, meublerLaPiece, piecesAMeubler } from './mobilier';
import type { Point } from './plan';
import { meublesDOffice, trainDOffice } from './trainsDeVie';

/** Jusqu'où (m), de part et d'autre d'une porte de la rue, aucun meuble ne se pose. */
const DEVANT_LA_PORTE_M = 0.6;

const gabaritsDe = (ids: readonly string[], cat: Catalogue): Gabarits => tableTotale(ids, (id) => encombrementDuProp(entreeDe('props', id, cat)!));
/** Les gabarits de `meublesDOffice`. */
export const gabaritsDOffice = memoParIdentite((cat: Catalogue): Gabarits => gabaritsDe([...meublesDOffice(cat)], cat));
/** Ceux des meubles sans conduit : une maison que personne n'a décrite a déjà son âtre et sa cheminée. */
const gabaritsSansConduit = memoParIdentite((cat: Catalogue): Gabarits => gabaritsDe([...meublesDOffice(cat)].filter((id) => !entreeDe('props', id, cat)!.conduit), cat));

/** Un meuble et ce qu'il arrête : son contour au relevé (m) et sa hauteur. */
export interface MeubleDOffice extends MeubleDuPlan { contour: Point[]; haut: number }
/** Une maison meublée d'office : sa place au relevé (m), et ses meubles, tirés à la première lecture, ou pièce par pièce avant elle :
 *  `avancer` en meuble une de plus, et dit si toutes le sont. */
export interface MaisonDOffice { emprise: string; boite: BoiteDuPlan; avancer: () => boolean; meubles: () => readonly MeubleDOffice[] }

/** Les maisons de `scene` que personne n'a décrites, parmi celles du `bati`. */
export function mobilierDOffice(scene: Scene, { batiments, vitres, conduits, portes }: Pick<BatiDUnMorceau, 'batiments' | 'vitres' | 'conduits' | 'portes'>, cat: Catalogue): MaisonDOffice[] {
  const decrites = new Set((scene.batiments ?? []).flatMap((b) => b.emprises)), emprises = new Map((scene.emprises ?? []).map((e) => [e.id, e])), gabarits = gabaritsSansConduit(cat);
  const parEmprise = <T extends { emprise: string }>(liste: readonly T[]) => {
    const siens = new Map<string, T[]>();
    for (const x of liste) {
      const connus = siens.get(x.emprise);
      if (connus) connus.push(x);
      else siens.set(x.emprise, [x]);
    }
    return siens;
  };
  const conduitsDe = parEmprise(conduits), portesDe = parEmprise(portes);
  return batiments.flatMap(({ emprises: [id, ...autres], plan }) => {
    const e = emprises.get(id), maison = e?.batisseur;
    if (!e || autres.length || decrites.has(id) || maison?.type !== 'maisonMarchande') return [];
    const faits: MeubleDOffice[] = [];
    let reste: (() => MeubleDuPlan[])[] | undefined;
    const pieces = () => {
      const devant = (portesDe.get(id) ?? []).flatMap(({ x, z, nx, nz, cote, baseM = 0 }) => [-1, 0, 1].map((s) => ({ rue: cote >= 0, p: { x: x + s * nx * DEVANT_LA_PORTE_M, y: z + s * nz * DEVANT_LA_PORTE_M }, y: baseM })));
      const genes = { passages: [...boutsDesPassages(plan), ...devant], vitres: vitres.get(id) ?? [], conduits: conduitsDe.get(id) ?? [], rue: devant.filter((d) => d.rue).map(({ p }) => p) }, train = trainDOffice(maison, plan.planchers.length === 1, cat), comble = combleHabitable(e, scene);
      return piecesAMeubler(plan).map(({ plancher, piece, graine }) => () => meublerLaPiece(plan, plancher, piece.contour, train, gabarits, { ...genes, hauteurLibre: comble?.hauteurLibre }, graine('office')));
    };
    const avancer = () => {
      reste ??= pieces();
      for (const m of reste.shift()?.() ?? []) faits.push({ ...m, contour: contourDuGabarit(gabarits[m.prop], m), haut: gabarits[m.prop].haut });
      return !reste.length;
    };
    return [{ emprise: id, boite: boiteDe(plan.planchers.flatMap((c) => c.contour)), avancer, meubles() { while (!avancer()); return faits; } }];
  });
}
