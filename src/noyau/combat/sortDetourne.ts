/**
 * LE SORT DÉTOURNÉ (déclencheur `onSortAdverse`, op `detournerLeSort`) : un adversaire éprouve le Sort qui vient d'aboutir, et le
 * prend à son lanceur. VDM 15 l.214-230
 */
import { dataLabel } from '../../data/schemas/dataLabel';
import { isOutOfAction } from '../../engine/conditions';
import { entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { castInfoIsPrayer, estUneRune } from '../../engine/magic';
import { nomDe } from '../../engine/nom';
import type { OpsCtx } from '../../engine/ops/contexte';
import { maxBy } from '../../engine/pick';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { effectivelyHostile } from '../../engine/relations';
import { ancreDeLaZdE, viseLesMorts } from '../../engine/spellRange';
import type { Combatant } from '../../engine/types';
import { t as tr } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { pushStep } from '../cascade';
import type { CascadeStep } from '../pendings/cascade';
import { emitCombatEvent } from '../combatEvents';
import { journaliser } from '../combatLog';
import { revealPurpose } from '../effets/journal';
import { incantationEnCours, reglerLIncantation } from '../etapeDIncantation';
import type { Get, Set } from '../flowTypes';
import { HORIZON_DE_BENEFICE, meilleureCible } from '../monde/aiSpellValue';
import { acteursEnJeu, actorIn } from '../monde/combatants';
import { distanceDeCombat } from '../monde/lineOfSight';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import type { IncantationEnCours } from '../pendings/incantation';
import { choiceStep, surfaceDuChoix } from '../rollSeam';
import type { SortJoue } from '../pendings/coup';
import { effectSourcesOf } from '../triggeredEffects';
import { resolveSpell, type SpellData } from './arme';
import { castTargetBlock } from './incantation';
import { lancerLeSortGaranti } from './lancement';
import { routeTriggeredTest } from './triggeredTest';

/** Le genre du choix de la cible d'un Sort détourné. VDM 15 l.225 */
export const CIBLE_DU_SORT_DETOURNE_KIND = 'cibleDuSortDetourne';

/** Le premier adversaire de `lanceur` qu'un effet `onSortAdverse` fait réagir au Sort `sort` acquis, et qui ne l'a pas encore fait
 *  (`adversairesEprouves`). VDM 15 l.218 */
export function adversaireDuSortAcquis(s: ReturnType<Get>, pc: IncantationEnCours, lanceur: Combatant, sort: SortJoue): Combatant | undefined {
  if (castInfoIsPrayer(sort) || estUneRune(sort)) return undefined;
  const { catalogue: cat, campaignNarratif } = s;
  return acteursEnJeu(s).find((c) => c.id !== lanceur.id && !pc.adversairesEprouves?.includes(c.id) && effectivelyHostile(c, lanceur) && !isOutOfAction(c, cat)
    && effectSourcesOf(c, objetDuNarratif(campaignNarratif, cat), undefined, cat).some(({ effects }) => effects.some((e) => e.trigger === 'onSortAdverse')));
}

/** `adversaire` joue ses effets `onSortAdverse` contre `lanceur`, une seule fois pour ce Sort. VDM 15 l.218 */
export function eprouverLeSortAcquis(get: Get, set: Set, adversaire: Combatant, lanceur: Combatant, sort: SortJoue): void {
  reglerLIncantation(set, (pc) => ({ adversairesEprouves: [...(pc.adversairesEprouves ?? []), adversaire.id] }));
  emitCombatEvent('onSortAdverse', {
    get, set, battle: get().battle, self: adversaire, audience: [adversaire], triggerCtx: { victim: lanceur, sortLance: sort },
    sink: (entree, qui) => journaliser(get, set, [entree], 'information', { actorId: qui?.id }),
  });
}

/** Ceux sur qui `porteur` peut lancer `spell` qu'il détourne : lui seul, ou ceux que ses règles de ciblage admettent. VDM 15 l.225 */
function ciblesPermises(get: Get, porteur: Combatant, spell: SpellData): Combatant[] {
  const s = get(), cat = s.catalogue;
  if (spell.target?.kind === 'self' || ancreDeLaZdE(spell) === 'caster') return [porteur];
  const offensif = spellIsOffensive(spell, cat);
  return acteursEnJeu(s).filter((c) => (!c.dead || viseLesMorts(spell))
    && (!offensif || (effectivelyHostile(porteur, c) && !isOutOfAction(c, cat)))
    && castTargetBlock(get, porteur, spell, c) === null);
}

/** La cible que la machine donne au Sort détourné : celle où il vaut le plus, à défaut l'adversaire le plus blessé puis le plus proche, ou `porteur`
 *  lui-même. VDM 15 l.225 */
function cibleDeLaMachine(get: Get, porteur: Combatant, spell: SpellData, permises: readonly Combatant[]): Combatant | undefined {
  const { battle, scene, catalogue } = get();
  const offensif = spellIsOffensive(spell, catalogue);
  const siens = offensif ? permises : permises.filter((c) => !effectivelyHostile(porteur, c));
  const manque = (c: Combatant): number => c.wounds.max - c.wounds.current;
  return (spell.effects && meilleureCible(porteur, spell.effects, siens, { refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue, scene, ...(battle ? { combatants: battle.combatants } : {}) }))
    ?? (offensif
      ? [...siens].sort((a, b) => manque(b) - manque(a) || distanceDeCombat(scene, porteur, a, catalogue) - distanceDeCombat(scene, porteur, b, catalogue))[0]
      : maxBy(siens, (c) => (c.id === porteur.id ? 1 : 0))?.item);
}

/** `porteur` lance `spell`, qu'il a détourné, au DR acquis `dr` : sa cible attend le choix de son joueur, à défaut la machine la
 *  désigne ; sans cible permise, le Sort est perdu. VDM 15 l.225 */
function lancerPourLePorteur(get: Get, set: Set, porteur: Combatant, spell: SpellData, dr: number): EntreeDuJournal[] {
  const permises = ciblesPermises(get, porteur, spell);
  const joueur = permises.length > 1 && surfaceDuChoix(get, porteur.id);
  const cible = joueur ? undefined : permises.length > 1 ? cibleDeLaMachine(get, porteur, spell, permises) : permises[0];
  if (cible) return lancerLeSortGaranti(get, set, porteur, cible, spell.id, undefined, dr);
  if (!joueur) return [entreeDeSansObjet(dataLabel(spell.label), { motif: 'sortDetourneSansCible', par: nomDe(porteur) })];
  pushStep(set, (index) => choiceStep({
    id: `${CIBLE_DU_SORT_DETOURNE_KIND}-${porteur.id}-${index}`, kind: CIBLE_DU_SORT_DETOURNE_KIND, actorId: porteur.id, icon: 'magie/puissance',
    label: tr('step.cibleDuSortDetourne', { sort: dataLabel(spell.label) }),
    options: permises.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: permises[0].id,
    meta: { sortGaranti: { casterId: porteur.id, targetId: permises[0].id, spellId: spell.id, dr } },
  }), revealPurpose('sequence', false));
  return [];
}

/** La cible choisie du Sort détourné : le Sort part sur elle. VDM 15 l.225 */
export function appliquerLaCibleDuSortDetourne(get: Get, set: Set, step: CascadeStep): EntreeDuJournal[] {
  const { casterId, targetId, spellId, dr } = garanti(step.meta?.sortGaranti, step.id, 'Sort détourné');
  const porteur = actorIn(get(), casterId), cible = actorIn(get(), step.chosen ?? targetId);
  return porteur && cible ? lancerLeSortGaranti(get, set, porteur, cible, spellId, undefined, dr) : [];
}

const MOTIF_DU_DETOURNEMENT = { personne: 'sortPerdu', auteur: 'sortDetourne', lesDeux: 'sortPartage' } as const;

/** Le crochet d'`applyOps` qui JOUE l'op `detournerLeSort` (`OpsCtx.onSortDetourne`) : le Sort en cours de `cible` est perdu, sauf
 *  `lesDeux`, l'auteur le lance, puis la suite `puis` se joue sur `cible`. VDM 15 l.218-230 */
export function crochetDuSortDetourne(get: Get, set: Set): Required<Pick<OpsCtx, 'onSortDetourne'>> {
  return {
    onSortDetourne: (op, cible, ctx) => {
      const pc = incantationEnCours(get());
      const auteur = ctx.caster;
      const spell = pc && resolveSpell(pc.spellId, get().catalogue);
      if (!pc?.result || pc.casterId !== cible.id || !auteur || !spell) return [];
      const { result } = pc;
      if (op.par !== 'lesDeux') {
        reglerLIncantation(set, { result: { ...result, cast: false, dispelled: true, detourne: true, hit: false, damage: undefined, woundsLost: undefined, defenderDefeated: false } });
      }
      const lignes: EntreeDuJournal[] = [entreeDeSansObjet(dataLabel(spell.label), { motif: MOTIF_DU_DETOURNEMENT[op.par], par: nomDe(auteur) })];
      if (op.par !== 'personne') lignes.push(...lancerPourLePorteur(get, set, auteur, spell, result.sl));
      if (op.puis) routeTriggeredTest(get, set, cible, auteur, op.puis, { ...ctx }, true);
      return lignes;
    },
  };
}
