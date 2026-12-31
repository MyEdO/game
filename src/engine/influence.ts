/** L'INFLUENCE d'une action qui détourne d'attaquer son auteur (`regles.json`, `ciblesDetournees`) : qui y est sensible, et
 *  ce qu'il en reste d'un Round à l'autre. PUR. LDB 09 l.101-108, l.219 */
import { regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import { groupesDe, groupMatch } from './groups';
import { CALME, ciblesDePulsion, isFrenzied, sourceCombattant } from './psychology';
import { effectivelyHostile } from './relations';
import { peutTenter, testSocialInterdit } from './skills';
import { traitsPortes } from './talentsPossedes';
import { isMindless, traitCapability } from './traits/dispatch';
import type { Combatant } from './types';
import { sansVoix, sonParvient } from './voix';

/** `cible`, adversaire d'`orateur`, est-elle sensible à son Charme en combat ? Prédicat UNIQUE de l'action et de la défense.
 *  LDB 09 l.91, l.103, l.217 ; LDB 21 l.33, l.39 ; LDB 85 l.59, l.142 ; ZI 49 l.43 ; VDM 51 l.63-65 */
export function sensibleAuCharme(orateur: Combatant, cible: Combatant, cat: Catalogue): boolean {
  return !!regleActive('combat-charme', cat)
    && effectivelyHostile(orateur, cible) && peutTenter(cible, CALME, cat)
    && !traitCapability({ traits: traitsPortes(orateur, cat) }, 'bestial', cat) && sansVoix(orateur, cat) === null && sonParvient(orateur, cible)
    && !groupMatch('insensibles-au-charme', groupesDe(cible, cat), cat)
    && !isMindless({ traits: traitsPortes(cible, cat) }, cat) && !isFrenzied(cible)
    && !testSocialInterdit(orateur, sourceCombattant(cible), cat) && !testSocialInterdit(cible, sourceCombattant(orateur), cat)
    && !ciblesDePulsion(cible, [orateur], cat).length;
}

/** Ce que rend le Test opposé d'une influence, vu de son auteur. LDB 12 l.160 */
export type IssueDInfluence = 'gagne' | 'perdu' | 'statuQuo';

/** L'action `actionId` de `c` influence-t-elle encore, dans cette rencontre ? LDB 09 l.108, l.219 */
export const influenceOuverte = (c: Combatant, actionId: Id<'action'>): boolean => c.influencesDeRencontre?.[actionId] !== 'sansIncidence';

/** L'essai de `c` à l'action `actionId`, d'issue `issue`, sur ce qu'il reste de son influence. LDB 09 l.108, l.219 ; LDB 12 l.160 */
export function noterLInfluence(c: Combatant, actionId: Id<'action'>, issue: IssueDInfluence): void {
  if (issue === 'statuQuo' && (!c.influencesDeRencontre?.[actionId] || !influenceOuverte(c, actionId))) return;
  c.influencesDeRencontre = { ...c.influencesDeRencontre, [actionId]: issue === 'perdu' ? 'sansIncidence' : 'ceRound' };
}

/** La fin d'un Round sur les influences de `c` : celle que nul essai n'a tenue de tout ce Round n'a plus d'incidence.
 *  LDB 09 l.108, l.219 */
export function passerLeRoundDesInfluences(c: Combatant): void {
  const etats = c.influencesDeRencontre;
  if (!etats) return;
  c.influencesDeRencontre = Object.fromEntries(Object.entries(etats).map(([id, etat]) => [id, etat === 'ceRound' ? 'roundPasse' : 'sansIncidence']));
}
