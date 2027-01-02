/** Ce qui se lit d'un Test joué : son palier, son verdict, le Test étendu. */
import { getTestPolicy } from './testPolicy';
import type { SeuilsDesPaliers } from './politiqueDuCoeur';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  type Cible,
  enDR,
  evaluateTest,
  isDoubleRoll,
  issueAgregee,
  type JetDeTest,
  type JetPose,
  observer,
  reussiteForcee,
  type SLTier,
  sousLesPartsDuPorteur,
  type TestResult,
  verdictNaturel,
} from './tests';

/** L'issue qu'un porteur décide pour son Test, et le DR qu'elle pose (un échec : 0). */
export interface IssueDecidee { issue: VerdictDuJet; sl: number }

/** Le dé rangé d'un échec décidé : un échec automatique aux deux cœurs, sans double. LDB 12 l.28 ; CRB 024 */
const DE_DE_L_ECHEC_DECIDE = 98;

/** Le Test `jet` dont `decidee` pose l'issue sans jeter de dé, forcé, sous les parts de son porteur
 *  (`LectureDuPorteur`) : une réussite à son DR (`reussiteForcee`), ou un échec, qu'elles ne changent pas en réussite.
 *  La menace n'y compte plus : la Résistance qui décide ne s'ajoute pas au DR qu'elle pose. LDB 10 l.1012-1016 ; CRB 021 l.514 ; HEPG 17 l.21 */
export function deciderLeTest({ menace: _menace, ...jet }: JetDeTest, cible: Cible, { issue, sl }: IssueDecidee, base?: number, cat: Catalogue = catalogueDuProcessus()): TestResult {
  if (issue === 'reussite') return observer(jet, { ...reussiteForcee(jet, 1, cible, { impose: sl }, base, undefined, cat), sansDe: true });
  const p = getTestPolicy(cat);
  const { cible: c, range } = sousLesPartsDuPorteur(jet, cible);
  const { drComptes: _dr, ...e } = evaluateTest(DE_DE_L_ECHEC_DECIDE, c, base, p, cat);
  const dr = Math.min(0, sl + (range.drDeSequelle ?? 0));
  const comptes = c.dr + (p.verdict === 'dr' ? dr - e.sl : 0);
  return observer(jet, { ...e, ...issueAgregee(dr, false), ...(comptes ? { drComptes: enDR(comptes) } : {}), ...range, forcee: true, echecImpose: true });
}

/** Le palier du Tableau des Résultats qu'atteint le DR `sl`, réussite ou échec confondus. */
export function slTier(sl: number, seuils: SeuilsDesPaliers): SLTier {
  const m = Math.abs(sl);
  if (m >= seuils.stupefiant) return 'stupefiant';
  if (m >= seuils.impressionnant) return 'impressionnant';
  if (m >= seuils.normal) return 'normal';
  return 'minime';
}

/** Le DR où commence le palier `palier` sous les seuils `seuils`. LDB 12 l.104-114 ; CRB 024 l.97-108 */
export const seuilDuPalier = (palier: SLTier, seuils: SeuilsDesPaliers): number => (palier === 'minime' ? 0 : seuils[palier]);

/** Le palier d'un jet de DR `sl` et de d100 `roll` (`null` : une résolution sans dé), sous le catalogue reçu.
 *  LDB 12 l.127 ; CRB 024 l.43-46 */
export function palierDuJet(sl: number, roll: number | null, cat: Catalogue = catalogueDuProcessus()): SLTier {
  return roll !== null && regleActive('test-critiques-doubles', cat) && isDoubleRoll(roll) ? 'stupefiant' : slTier(sl, getTestPolicy(cat).paliers);
}

/** Le verdict d'un Test tombé. */
export type VerdictDuJet = 'reussite' | 'echec';

/** Le verdict naturel du jet que son double rend Stupéfiant (`palierDuJet`, son DR à part), `undefined` sans lui. LDB 12 l.127 */
export function verdictStupefiantAuDouble(jet: JetPose, cat: Catalogue = catalogueDuProcessus()): VerdictDuJet | undefined {
  if (palierDuJet(0, jet.roll, cat) !== 'stupefiant') return undefined;
  return verdictNaturel(jet, getTestPolicy(cat), cat) ? 'reussite' : 'echec';
}

/** « Succès Impressionnant ou mieux ». */
export const isImpressiveSuccess = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => success && sl >= paliers.impressionnant;
/** « Échec Impressionnant ou pire ». */
export const isImpressiveFailure = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => !success && sl <= -paliers.impressionnant;
/** « Succès Stupéfiant ». */
export const isAstoundingSuccess = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => success && sl >= paliers.stupefiant;
/** « Échec Stupéfiant ». */
export const isAstoundingFailure = (success: boolean, sl: number, paliers: SeuilsDesPaliers): boolean => !success && sl <= -paliers.stupefiant;
