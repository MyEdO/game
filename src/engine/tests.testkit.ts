/**
 * Lecture d'un jet TOMBÉ côté test : un test qui juge le dé d'une ligne tentable l'exige, et une ligne
 * non tentable (`EchecSansJet`, LDB 09 l.30) ou pas encore lancée le fait échouer nommément.
 */
import { estJete, evaluateTest, cibleDuJetDeCombat, issueAgregee, type DR, type EchecSansJet, type JetDeTest, type Verdict } from './tests';
import type { RollBreakdown } from './modeDeCombat';

export function jete<T extends object>(r: T | EchecSansJet | null | undefined): Exclude<T, EchecSansJet> {
  if (!estJete(r)) throw new Error(r ? 'ligne non tentable : aucun dé tombé' : 'aucun dé tombé');
  return r;
}

/** Le jet d'un test qui ne juge que le dé contre sa cible : sans porteur, la Caractéristique Capacité de Combat. */
export const JET_DE_TEST: JetDeTest = { porteur: null, teste: { characteristic: 'capacite-de-combat' } };

/** Le tir d'ORIGINE d'une touche déviée (LDB 14 l.114) : un jet de Projectiles Intermédiaire (+0), au dé `roll` sur la cible
 *  `cible`. */
export const tirDOrigine = (roll: number, cible: number): RollBreakdown =>
  ({ label: 'Projectiles', base: cible, modifier: 0, ...evaluateTest(roll, cibleDuJetDeCombat(cible)), difficulty: 'intermediaire', mods: [] });

/** L'issue d'un jet posé qu'un test FIXE (`sl`, `success`), par la porte des issues hors dé (`issueAgregee`). */
export const issue = (sl: number, success: boolean): { sl: DR; success: Verdict } => issueAgregee(sl, success);
/** Le DR `n` d'une issue fixée par un test. */
export const drFixe = (n: number): DR => issue(n, false).sl;
/** Le verdict `b` d'une issue fixée par un test. */
export const verdictFixe = (b: boolean): Verdict => issue(0, b).success;
