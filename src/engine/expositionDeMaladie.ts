/** L'exposition à une maladie : ce qui la donne, ce qu'un porteur en retient, ce qui la rend sans objet. LDB 20 l.206 ; LRCC 65 l.59-66 */
import type { Id } from '../data/schemas/grammaire/ref';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { contractionSansObjet, diseaseHasCapability, maladieDeclaree, type Disease, type PorteurDeMaladies } from './disease';
import type { RaisonSansObjet } from './ops/sansObjet';
import type { Combatant, DiseaseExposure, TransmetteurDeMaladie } from './types';

/** Les minutes de vie commune qui valent un Test de Contraction à qui côtoie le porteur de `dz` : l'heure d'un symptôme
 *  contagieux, la règle `maladie-contact-heures` d'une maladie qui passe par contact ; `undefined` : elle ne se transmet pas
 *  ainsi entre porteurs, telle celle qui se teste en fin de jour (`exposeSesProches`). LDB 20 l.206 ; MSR 08 l.72 ;
 *  EDO 11 l.113 ; LRCC 65 l.59 */
export function cadenceDeContagion(dz: Disease, cat: Catalogue): number | undefined {
  if (sExposeAuJour(dz.id, cat)) return undefined;
  if (diseaseHasCapability(dz, 'contagious', cat)) return 60;
  return entreeDe('maladies', dz.id, cat)?.contagionParContact ? regle('maladie-contact-heures', cat) * 60 : undefined;
}
/** L'exposition à la maladie `id` se teste-t-elle une fois, à la fin de chaque jour ? LRCC 65 l.59 */
export const sExposeAuJour = (id: string, cat: Catalogue): boolean => !!entreeDe('maladies', id, cat)?.expositionQuotidienne;

/** L'exposition que `dz` vaut à qui partage la vie de son porteur, dès ses symptômes requis ; aucune sinon. LRCC 65 l.63 */
export function exposeSesProches(dz: Disease, cat: Catalogue): Extract<GameOp, { op: 'exposeDisease' }> | undefined {
  const malade = entreeDe('maladies', dz.id, cat)?.expositionQuotidienne?.find((s) => s.symptomes !== undefined);
  if (malade?.symptomes === undefined || !maladieDeclaree(dz) || dz.symptoms.length < malade.symptomes) return undefined;
  return { op: 'exposeDisease', disease: { id: dz.id as Id<'maladie'> }, difficultyShift: malade.difficultyShift };
}

/** L'op `exposeDisease` `o` telle que l'expose `source`, que la maladie peut nommer (`expositionQuotidienne`).
 *  LRCC 65 l.61-66 */
export function exposeeParSaSource(o: Extract<GameOp, { op: 'exposeDisease' }>, source: Combatant | undefined, cat: Catalogue): Extract<GameOp, { op: 'exposeDisease' }> {
  const rangee = entreeDe('maladies', o.disease.id, cat)?.expositionQuotidienne?.find((r) => r.creatures?.some((id) => id === source?.creatureId));
  return rangee ? { ...o, difficultyShift: (o.difficultyShift ?? 0) + rangee.difficultyShift } : o;
}

/** Pourquoi une EXPOSITION à `diseaseName` le jour `jour` ne demanderait pas de Test à `c` : l'état du porteur
 *  (`contractionSansObjet`), ou une protection de ce jour (`protegerDeLaMaladie`). Un porteur d'`etatsDeSourceMagique` ne
 *  retient d'exposition que magique (op `exposeDisease`) : `retenue` le dit de celle que son Test a déjà ôtée de sa liste. CRB 039 l.29, l.201 ; LDB 09 l.265 ; VDM 13 l.518 */
export function expositionSansObjet(c: PorteurDeMaladies, diseaseName: string, jour: number, cat: Catalogue, retenue = false): Extract<RaisonSansObjet, { op: 'contractDisease' }> | null {
  const enListe = 'diseaseExposure' in c && !!(c as Combatant).diseaseExposure?.some((e) => e.disease === diseaseName);
  const etat = contractionSansObjet(c, diseaseName, cat, retenue || enListe);
  if (etat) return etat;
  return (c.protectionsDeMaladie ?? []).some((p) => p.maladie === diseaseName && p.jour === jour)
    ? { op: 'contractDisease', maladie: diseaseName, cause: 'protege' }
    : null;
}

/** Une exposition à `diseaseName` le jour `jour` demanderait-elle un Test à `c` (`expositionSansObjet`) ? */
export const expositionDue = (c: PorteurDeMaladies, diseaseName: string, jour: number, cat: Catalogue, retenue = false): boolean =>
  expositionSansObjet(c, diseaseName, jour, cat, retenue) === null;

/** Les `expositions` après l'op `exposeDisease` `o` : entrée neuve, ou fusion avec celle de la même maladie
 *  qui garde la plus dure (cran le plus bas, `instant` si l'une l'impose) et ce que les deux sources ont en commun ;
 *  `transmetteur`, la créature qui expose. PUR. LDB 20 l.25/51 ; EDO App.2 l.228-230 ; MSRC 04 l.227 */
export function exposerALaMaladie(expositions: readonly DiseaseExposure[] | undefined, o: Extract<GameOp, { op: 'exposeDisease' }>, transmetteur?: TransmetteurDeMaladie): DiseaseExposure[] {
  const maladie = o.disease.id;
  const entry: DiseaseExposure = { disease: maladie, ...(o.difficultyShift ? { difficultyShift: o.difficultyShift } : {}), ...(o.incubation === 'instant' ? { instant: true } : {}), ...(transmetteur ? { transmetteur } : {}) };
  const prev = (expositions ?? []).find((e) => e.disease === maladie);
  if (!prev) return [...(expositions ?? []), entry];
  const shift = Math.min(prev.difficultyShift ?? 0, entry.difficultyShift ?? 0);
  const [a, b] = [prev.transmetteur, entry.transmetteur];
  const commun = a && b && { groupes: a.groupes.filter((g) => b.groupes.includes(g)), traits: a.traits.filter((x) => b.traits.includes(x)) };
  return (expositions ?? []).map((e) => e !== prev ? e : {
    disease: e.disease,
    ...(shift !== 0 ? { difficultyShift: shift } : {}),
    ...(e.instant || entry.instant ? { instant: true } : {}),
    ...(commun ? { transmetteur: commun } : {}),
  });
}

/** Les `expositions` à éprouver sur-le-champ (`dues`), et celles que la fin du jour éprouve (`duJour`), absentes s'il n'y en a
 *  pas. LRCC 65 l.59 */
export function trierLesExpositions(expositions: readonly DiseaseExposure[] | undefined, cat: Catalogue): { dues: DiseaseExposure[]; duJour?: DiseaseExposure[] } {
  const duJour = (expositions ?? []).filter((e) => sExposeAuJour(e.disease, cat));
  return { dues: (expositions ?? []).filter((e) => !duJour.includes(e)), ...(duJour.length ? { duJour } : {}) };
}
