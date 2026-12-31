import { testeSubstitue } from '../engine/modeDeCombat';
import { t } from '../i18n';
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant, Weapon } from '../engine/types';
import type { SuiteDeCoup } from './pendings/coup';
import { applyIncomingAdvantage } from './combat/arme';
import { coupGratuit, resolveAttack } from './combat/resolution';
import { maybeOpenDefense, reglerLaDefense } from './combat/defense';
import { etapeDeLaDefense } from './combat/oppositionDuCoup';
import { cascadeDeTest } from './cascade.testkit';
import type { CascadeRoll, CascadeStep, PendingCascade } from './pendings/cascade';
import type { DefenseDue } from './pendings/defense';
import type { Jeu } from './etat';
import type { ReglagesDuJet } from './reglagesDuJet';
import { garanti } from '../lib/garanti';
import { jeterLeD100 } from './battleRng.testkit';

/** La frappe d'office de `attaquant` sur `defenseur`, son jet tombé, opposée dans la fenêtre du défenseur tenu
 *  (`combat/porterLeCoup.porterLeCoup`) ; `false` quand elle ne s'ouvre pas, le coup n'étant alors pas appliqué. */
export function ouvrirLaDefense(get: Get, set: SetFn, attaquant: Combatant, defenseur: Combatant, arme: Weapon, suite: SuiteDeCoup, fromCharge?: boolean): boolean {
  applyIncomingAdvantage(get, set, attaquant, defenseur, arme);
  const coup = resolveAttack(get, attaquant, defenseur, arme, jeterLeD100, undefined, fromCharge, undefined, undefined, undefined, undefined, undefined, undefined, coupGratuit(suite));
  return !!coup && maybeOpenDefense(get, set, attaquant, defenseur, arme, coup, suite);
}

/** L'étape de la défense qui tient la main dans `s` : le `pid` de ses gestes. */
export const idDeLaDefense = (s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): string => garanti(etapeDeLaDefense(s) ?? undefined, 'jetDeDefense', 'étape de la défense').id;

type DueDeTest = Omit<DefenseDue, 'defenseEnv'> & Partial<Pick<DefenseDue, 'defenseEnv'>>;
const dueDeTest = (due: DueDeTest): DefenseDue => ({ defenseEnv: { parade: [], esquive: [] }, ...due });

/** L'étape de la défense `due`, le jet `def` du défenseur tombé quand il est donné, sur sa cible nue. */
export function etapeDeDefense(due: DueDeTest, def: CascadeRoll | null = null, id = 'defense-jet'): CascadeStep {
  const cible = def?.target ?? 40;
  return {
    id, kind: 'jetDeDefense', actorId: due.defenderId, rollLabel: 'Défense', difficulty: 'intermediaire', teste: due.mode === 'substituee' ? testeSubstitue(garanti(due.competenceSubstituee, due.defenderId, 'Compétence substituée')) : { skill: { id: due.mode === 'parade' ? 'corps-a-corps' : 'esquive' } }, base: cible, target: cible, result: def,
    meta: { defense: dueDeTest(due), jetAuCoup: true, differeLaSuite: true },
  };
}

/** La séquence de la défense `due` au curseur (`etapeDeDefense`). */
export const defensePosee = (due: DueDeTest, def: CascadeRoll | null = null): { pendingCascade: PendingCascade } =>
  ({ pendingCascade: cascadeDeTest([etapeDeDefense(due, def)], { title: t('step.defense'), icon: 'action/se-defendre', purpose: 'combat' }) });

/** Pose la défense `due`, à jeter, montée comme la porte la monte (`reglerLaDefense`). */
export function monterLaDefense(get: Get, set: SetFn, due: DueDeTest): void {
  set(defensePosee(due));
  reglerLaDefense(get, set, dueDeTest(due));
}

/** Jette la défense qui tient la main, si elle ne l'est pas, sur le dé `de` quand il est donné. */
export function lancerLaDefense(get: Get, de?: number): void {
  const id = idDeLaDefense(get());
  if (!get().pendingCascade!.participants.find((st) => st.id === id)?.result) get().jetLancer('cascade', id);
  if (de !== undefined) get().jetImposerLeResultat('cascade', de, id);
}

/** Valide la défense jetée qui tient la main. */
export const validerLaDefense = (get: Get): void => get().jetValider('cascade');

/** Jette la défense qui tient la main (`lancerLaDefense`), puis la valide. */
export function jouerLaDefense(get: Get, de?: number): void {
  lancerLaDefense(get, de);
  validerLaDefense(get);
}

/** Règle la réaction `mode` de la défense qui tient la main. */
export const reglerLaReaction = (get: Get, mode: ReglagesDuJet['cascade']['reaction']): void => get().jetRegler('cascade', 'reaction', mode, idDeLaDefense(get()));
