/** Les meubles des niveaux vides d'une maison tracée dans l'Atelier des villes, tirés du train de vie de ses habitants. PUR. MyEdO/game#7949 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Batiment } from '../../data/schemas/grammaire/batiment';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { combleHabitable } from '../monde/bati/combleHabitable';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { boutsDesPassages, meublerLaPiece, milieuDe, piecesAMeubler } from '../monde/batiment/mobilier';
import { gabaritsDOffice } from '../monde/batiment/mobilierDOffice';
import { cotesDe } from '../monde/batiment/plan';
import { trainDeVie, type TrainDeVie } from '../monde/batiment/trainsDeVie';
import { type Emprise } from '../monde/scene';
import { interieurDuTrace, type SecteurDuTrace } from './interieurDuTrace';
import { poserLeMeuble } from './meublesDuTrace';
import { emptyScene } from '../monde/sceneNeuve';

type IdDeDecor = NonNullable<DecorPose['decor']>['id'];

/** Les décors qui meublent, au train de vie `train`, les niveaux sans meuble du bâtiment `b` ; `idLibre` nomme celui du type qu'on lui dit.
 *  Aucun n'ajoute de signalement au dedans. */
export function meublerLesNiveauxVides(
  emprises: readonly Emprise[], b: Batiment, secteur: SecteurDuTrace, rep: RepereTrace, cat: Catalogue, train: TrainDeVie['id'], idLibre: (emprise: string, prop: string) => string,
): DecorPose[] {
  const { plan, refus, signalements } = interieurDuTrace(emprises, b, secteur, rep, cat);
  if (!plan) throw new Error(refus ?? 'Cette maison n’a pas de dedans à meubler.');
  const parmi = (qui: readonly Emprise[]) => meublerParmi(qui, b, secteur, rep, cat, train, idLibre);
  // Les maisons voisines, longues à relever, ne comptent qu'une fois la maison meublée, puis à chaque pièce si l'une gêne.
  const seule = parmi(emprises.filter((e) => b.emprises.includes(e.id))), dits = new Set(signalements);
  return interieurDuTrace(emprises, b, { ...secteur, decors: [...secteur.decors, ...seule] }, rep, cat).signalements.every((s) => dits.has(s)) ? seule : parmi(emprises);
}

/** `meublerLesNiveauxVides`, le dedans relevé parmi les seules maisons `emprises`. */
function meublerParmi(
  emprises: readonly Emprise[], b: Batiment, secteur: SecteurDuTrace, rep: RepereTrace, cat: Catalogue, train: TrainDeVie['id'], idLibre: (emprise: string, prop: string) => string,
): DecorPose[] {
  const avant = interieurDuTrace(emprises, b, secteur, rep, cat);
  if (!avant.plan) throw new Error(avant.refus);
  const { plan } = avant, dits = new Set(avant.signalements), passages = boutsDesPassages(plan), gabarits = gabaritsDOffice(cat);
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: [...emprises] };
  const comble = memoParIdentite((e: Emprise) => combleHabitable(e, scene));

  let poses: DecorPose[] = [];
  for (const { plancher: c, piece, graine } of piecesAMeubler(plan)) {
    if (avant.meubles.some((q) => !q.dehors && !q.enFacade && q.niveau === c.niveau && dansLeContour(milieuDe(q.contour), c.contour))) continue;
    const genes = { passages, vitres: [], conduits: [], hauteurLibre: c.comble ? comble(emprises.find((e) => e.id === c.emprise)!)?.hauteurLibre : undefined };
    for (const { prop, emprise, sol: _sol, ...vers } of meublerLaPiece(plan, c, piece.contour, trainDeVie(train, cat), gabarits, genes, graine(train)))
      poses.push(...poserLeMeuble([], idLibre(emprise, prop), prop as IdDeDecor, vers, rep, cat));
  }
  // Tant que le dedans se plaint, partent les meubles qu'il nomme, sinon le plus proche de chaque passage qu'il nomme, sinon le dernier de tous.
  for (;;) {
    const { signalements, meubles } = interieurDuTrace(emprises, b, { ...secteur, decors: [...secteur.decors, ...poses] }, rep, cat);
    const neufs = signalements.filter((s) => !dits.has(s));
    if (!poses.length || !neufs.length) return poses;
    const miens = new Set(poses.map(({ id }) => id)), siens = meubles.filter(({ id }) => miens.has(id)), nommes = siens.filter(({ id, signale }) => signale || neufs.some((s) => s.includes(`(${id})`)));
    const genes = passages.filter(({ id }) => neufs.some((s) => s.includes(`« ${id} »`))).flatMap(({ p, y }) => {
      const ecart = (q: typeof siens[number]) => Math.min(...cotesDe(q.contour).map((s) => carreDeLaDistanceAuSegment(p, s.a, s.b)));
      const autour = siens.filter((q) => plan.planchers.some((c) => c.niveau === q.niveau && Math.abs(c.sol - y) < 1));
      return autour.length ? [autour.reduce((q, r) => (ecart(r) < ecart(q) ? r : q))] : [];
    });
    const partent = new Set((nommes.length ? nommes : genes.length ? genes : siens.slice(-1)).map(({ id }) => id));
    poses = poses.filter(({ id }) => !partent.has(id));
  }
}
