import { entreeDeFait } from '../../engine/faits';
import { pushStep } from '../cascade';
import { prendreLeGain } from '../gainDesRevenus';
import { fromBrass } from '../../engine/money';
import { soloPayer, creditBourse, faitsDuMouvement } from '../bourseFlow';
import type { IdDeDepot } from '../designations';
import { revenusAPrendre } from '../verdictsDInterlude/revenus';
import { entreeDuModificateur } from '../verdictsDInterlude/tirage';
import type { PriseDesRevenus } from '../verdictsDInterlude/revenus';
import type { ActivityDef } from '../../engine/activities';
import { actorStatus, regagnerUnStanding } from '../../engine/social';
import { campOf } from '../../engine/relations';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import type { InterludeHeroState } from './etat';
import { INTERLUDE_PURPOSE } from './budget';

/** Retrait d'un dépôt de Mécénat (ACE 93 l.57-65) : le dépôt est SOLDÉ, le rendu suit la bande du Test
 *  d'Évaluation (« profit de 20 % » / investissement / moitié / perte). */
export function mecenatPayout(get: Get, set: Set, h: Combatant, depotId: IdDeDepot, payoutPct: number, source: SourceDuFait): EntreeDuJournal[] {
  const dep = (get().bank ?? []).find((d) => d.uid === depotId);
  if (dep?.kind !== 'mecenat') return [];
  set({ bank: (get().bank ?? []).filter((d) => d.uid !== depotId) });
  const payout = Math.floor((dep.brass * payoutPct) / 100);
  const depot = { genre: 'depot', cible: h.id, camp: campOf(h), depot: 'mecenat', montant: dep.brass } as const;
  if (payout <= 0) return [entreeDeFait(h, { ...depot, valeur: -1 }, source)];
  const credit = soloPayer(dep.heroId, fromBrass(payout));
  creditBourse(get, set, dep.heroId, credit[dep.heroId]);
  return [entreeDeFait(h, { ...depot, valeur: 0 }, source), ...faitsDuMouvement(get(), credit, 1, source)];
}

/** Issue d'un résolveur d'Activité : les lignes de journal + un `patch` de l'état d'interlude du
 *  héros (deltas NON exprimables en `GameOp` : DR du Test étendu, crédit différé des Revenus,
 *  compteur d'acharnement — fusionnés dans l'écriture finale de `appliquerLActivite`). */
export interface ResolverResult { lines: EntreeDuJournal[]; patch?: Partial<InterludeHeroState>; closeOps?: GameOp[] }

/** Prend le gain des Revenus de `h`, comme le dit `prise` (`revenusAPrendre`), crédité après le gaspillage (`prendreLeGain`), et
 *  dit les modificateurs de la période qui y pèsent. LDB 08 l.110-118 ; LDB 22 ; LDB 23 l.189 ; CRB 048 l.143-155 ;
 *  Lustria 88 l.52 ; ADE3 09 l.31 */
export function gagnerLesRevenus(get: Get, set: Set, h: Combatant, pct: number, prise: PriseDesRevenus): ResolverResult {
  const revenus = revenusAPrendre(get(), h, pct, prise);
  return { lines: [
    ...revenus.effets.flatMap(({ pct: part, meilleurDeDeux, ...m }) => [
      ...(part === undefined ? [] : [entreeDuModificateur({ ...m, pct: part }, 'revenus', get().catalogue)]),
      ...(meilleurDeDeux ? [entreeDuModificateur({ ...m, meilleurDeDeux }, 'revenus', get().catalogue)] : []),
    ]),
    ...prendreLeGain(get, set, h, revenus, 'cloture', (etape) => pushStep(set, etape, INTERLUDE_PURPOSE)),
  ] };
}

/** `h` regagne aux Revenus un des Standings perdus aux devoirs du rang (`regagnerUnStanding`) ; rend l'entrée du journal
 *  qui le dit, ou rien. Mute `h`. CRB 048 l.19 */
export function regagnerUnStandingAuxRevenus(h: Combatant, cat: Catalogue): EntreeDuJournal[] {
  return regagnerUnStanding(h)
    ? [entreeDeFait(h, { genre: 'standing', cible: h.id, camp: campOf(h), valeur: 1, statut: actorStatus(h, cat), raison: 'revenus' })]
    : [];
}

/** L'Activité `def` compte-t-elle comme les Revenus pour `h` : sa carrière en est, ou toutes. CRB 048 l.131 ; LSS 41 l.9 */
export const compteCommeLesRevenus = (def: ActivityDef | undefined, h: Combatant): boolean =>
  def?.compteCommeRevenus === 'toutes' || (!!h.career && !!def?.compteCommeRevenus?.some((c) => c === h.career));
