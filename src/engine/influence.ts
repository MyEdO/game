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
import type { OpDe } from './ops/application';
import { sansVoix, sonParvient } from './voix';
import { COND } from './etatsNommes';

/** `orateur` se fait-il comprendre de `cible` : il a un langage, sa voix, et elle parvient. LDB 85 l.59 ; ZI 49 l.43 ;
 *  VDM 51 l.63-65 */
export const seFaitEntendre = (orateur: Combatant, cible: Combatant, cat: Catalogue): boolean =>
  !traitCapability({ traits: traitsPortes(orateur, cat) }, 'bestial', cat) && sansVoix(orateur, cat) === null && sonParvient(orateur, cible);

/** `cible`, adversaire d'`orateur`, est-elle sensible à son Charme en combat ? Prédicat UNIQUE de l'action et de la défense.
 *  LDB 09 l.91, l.103, l.217 ; LDB 21 l.33, l.39 ; LDB 85 l.59, l.142 ; ZI 49 l.43 ; VDM 51 l.63-65 */
export function sensibleAuCharme(orateur: Combatant, cible: Combatant, cat: Catalogue): boolean {
  return !!regleActive('combat-charme', cat)
    && effectivelyHostile(orateur, cible) && peutTenter(cible, CALME, cat)
    && seFaitEntendre(orateur, cible, cat)
    && !groupMatch('insensibles-au-charme', groupesDe(cible, cat), cat)
    && !isMindless({ traits: traitsPortes(cible, cat) }, cat) && !isFrenzied(cible)
    && !testSocialInterdit(orateur, sourceCombattant(cible), cat) && !testSocialInterdit(cible, sourceCombattant(orateur), cat)
    && !ciblesDePulsion(cible, [orateur], cat).length;
}

/** Ce que rend le Test opposé d'une influence, vu de son auteur. LDB 12 l.160 */
export type IssueDInfluence = 'gagne' | 'perdu' | 'statuQuo';

/** L'action `actionId` de `c` influence-t-elle encore, dans cette rencontre ? LDB 09 l.108, l.219 */
export const influenceOuverte = (c: Combatant, actionId: Id<'action'>): boolean => c.influencesDeRencontre?.[actionId] !== 'sansIncidence';

const perduePour = (cible: Combatant, auteur: Combatant, actionId: Id<'action'>) => cible.neCraintPlus?.find((p) => p.de === auteur.id && p.action === actionId);

/** `cible` a-t-elle cessé, dans cette rencontre, de craindre l'action `actionId` d'`auteur` : la reprendre est plus difficile
 *  (`regles.difficulteDeReprise`) ? LDB 09 l.287 */
export const enReprise = (cible: Combatant, auteur: Combatant, actionId: Id<'action'>): boolean => !!perduePour(cible, auteur, actionId);

/** Est-ce ce Round-ci : l'action ne se tente à nouveau contre elle qu'à un prochain ? LDB 09 l.287 */
export const perdueCeRound = (cible: Combatant, auteur: Combatant, actionId: Id<'action'>): boolean => !!perduePour(cible, auteur, actionId)?.ceRound;

/** `cible` cesse de craindre l'action `actionId` d'`auteur`. LDB 09 l.287 */
export function cesserDeCraindre(cible: Combatant, auteur: Combatant, actionId: Id<'action'>): void {
  cible.neCraintPlus = [...(cible.neCraintPlus ?? []).filter((p) => p.de !== auteur.id || p.action !== actionId), { de: auteur.id, action: actionId, ceRound: true }];
}

/** L'essai de `c` à l'action `actionId`, d'issue `issue`, sur ce qu'il reste de son influence. LDB 09 l.108, l.219 ; LDB 12 l.160 */
export function noterLInfluence(c: Combatant, actionId: Id<'action'>, issue: IssueDInfluence): void {
  if (issue === 'statuQuo' && (!c.influencesDeRencontre?.[actionId] || !influenceOuverte(c, actionId))) return;
  c.influencesDeRencontre = { ...c.influencesDeRencontre, [actionId]: issue === 'perdu' ? 'sansIncidence' : 'ceRound' };
}

/** La fin d'un Round sur les influences de `c`, celle que nul essai n'a tenue de tout ce Round n'a plus d'incidence, et sur
 *  celles qu'il ne craint plus, qui peuvent se reprendre. LDB 09 l.108, l.219, l.287 */
export function passerLeRoundDesInfluences(c: Combatant): void {
  if (c.neCraintPlus) c.neCraintPlus = c.neCraintPlus.map(({ de, action }) => ({ de, action }));
  const etats = c.influencesDeRencontre;
  if (!etats) return;
  c.influencesDeRencontre = Object.fromEntries(Object.entries(etats).map(([id, etat]) => [id, etat === 'ceRound' ? 'roundPasse' : 'sansIncidence']));
}

/** Ce que fait qui obéit à l'ordre de fuir. LDB 09 l.209, l.287 ; LDB 16 l.50 */
export const FUITE_DE_QUI_OBEIT: OpDe<'condition'> = { op: 'condition', id: { id: COND.brise } };
