/**
 * LE SORT DÉTOURNÉ (déclencheur `onSortAdverse`, op `detournerLeSort`) : un adversaire éprouve le Sort qui vient d'aboutir, et le
 * prend à son lanceur. VDM 96 l.97-112
 */
import { centreDeLIA } from './poseDuSort';
import { surfaceDuChoix } from '../surfaceDesJets';
import { meilleureCible } from '../monde/valeurDUneManoeuvre';
import { HORIZON_DE_BENEFICE } from '../monde/pesees';
import { castInfoIsPrayer, estUneRune } from '../../engine/canauxDeMagie';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDeSansObjet, type EntreeDuJournal } from '../../engine/journal';
import { formeDeLaZdE, formeParDefaut, toucheParLIncantation, type CastResult } from '../../engine/magic';
import { spellEffectOps } from '../../engine/flowCore';
import { nomDeSource } from '../../engine/faits';
import { echelleDe } from '../../geometry/grid';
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
import { porterOpsCtx } from '../effets/ops';
import { incantationEnCours, reglerLIncantation } from '../etapeDIncantation';
import type { Get, Set } from '../flowTypes';
import { acteursEnJeu, actorIn } from '../monde/combatants';
import { distanceDeCombat } from '../monde/lineOfSight';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import type { IncantationDue } from '../pendings/incantation';
import { choiceStep } from '../rollSeam';
import type { SortJoue } from '../pendings/coup';
import { effectSourcesOf } from '../triggeredEffects';
import { resolveSpell, type SpellData } from './arme';
import { aiDriven } from '../netOwnership';
import { castTargetBlock, etapeDIncantation, optionDeDepart, SANS_PALIER, surincantationDuMoteur } from './incantation';
import { resultatGaranti } from './lancement';
import { effectiveSpellOf } from './surincantation';

/** Le genre du choix de la cible d'un Sort détourné. VDM 96 l.108 */
export const CIBLE_DU_SORT_DETOURNE_KIND = 'cibleDuSortDetourne';

/** Le premier adversaire de `lanceur` qu'un effet `onSortAdverse` fait réagir au Sort `sort` acquis, et qui n’y a pas réagi
 *  (`adversairesEprouves`). VDM 96 l.101 */
export function adversaireDuSortAcquis(s: ReturnType<Get>, pc: Pick<IncantationDue, 'adversairesEprouves'>, lanceur: Combatant, sort: SortJoue): Combatant | undefined {
  if (castInfoIsPrayer(sort) || estUneRune(sort)) return undefined;
  const { catalogue: cat, campaignNarratif } = s;
  return acteursEnJeu(s).find((c) => c.id !== lanceur.id && !pc.adversairesEprouves?.includes(c.id) && effectivelyHostile(c, lanceur) && !isOutOfAction(c, cat)
    && effectSourcesOf(c, objetDuNarratif(campaignNarratif, cat), undefined, cat).some(({ effects }) => effects.some((e) => e.trigger === 'onSortAdverse')));
}

/** `adversaire` joue ses effets `onSortAdverse` contre `lanceur`, une seule fois pour ce Sort. VDM 96 l.101 */
export function eprouverLeSortAcquis(get: Get, set: Set, adversaire: Combatant, lanceur: Combatant, sort: SortJoue): void {
  reglerLIncantation(set, (pc) => ({ adversairesEprouves: [...(pc.adversairesEprouves ?? []), adversaire.id] }));
  emitCombatEvent('onSortAdverse', {
    get, set, battle: get().battle, self: adversaire, audience: [adversaire], triggerCtx: { victim: lanceur, sortLance: sort },
    sink: (entree, qui) => journaliser(get, set, [entree], 'information', { actorId: qui?.id }),
  });
}

/** Ceux sur qui `porteur` peut lancer `spell` qu'il détourne : lui seul, ou ceux que ses règles de ciblage admettent. VDM 96 l.108 */
function ciblesPermises(get: Get, porteur: Combatant, spell: SpellData): Combatant[] {
  const s = get(), cat = s.catalogue;
  if (spell.target?.kind === 'self' || ancreDeLaZdE(spell) === 'caster') return [porteur];
  const offensif = spellIsOffensive(spell, cat);
  return acteursEnJeu(s).filter((c) => (!c.dead || viseLesMorts(spell))
    && (!offensif || (effectivelyHostile(porteur, c) && !isOutOfAction(c, cat)))
    && castTargetBlock(get, porteur, spell, c) === null);
}

/** La cible que la machine donne au Sort détourné : celle où il vaut le plus, à défaut l'adversaire le plus blessé puis le plus proche, ou `porteur`
 *  lui-même. VDM 96 l.108 */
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

/** Le lancement sans jet, par `porteur` sur `cible`, du Sort `spell` détourné à l'incantation `volee` : son DR et ses surplus, ceux que ce Sort a
 *  déjà fait réagir. En combat, sa zone attend sa place, celle de la machine posée d'avance. VDM 96 l.108 */
function incantationDuPorteur(get: Get, porteur: Combatant, cible: Combatant, spell: SpellData, volee: IncantationDue): IncantationDue {
  const s = get();
  const { sl, niRequired, niDeReference, surplusDuTalent } = garanti(volee.result, volee.casterId, 'Sort acquis');
  const result: CastResult = { ...resultatGaranti(sl, niRequired), ...(niDeReference === undefined ? {} : { niDeReference }), ...(surplusDuTalent === undefined ? {} : { surplusDuTalent }) };
  const due: IncantationDue = {
    casterId: porteur.id, targetId: cible.id, spellId: spell.id, missile: toucheParLIncantation(spell), result, garanti: true, counterspellRouted: true,
    ...(volee.adversairesEprouves ? { adversairesEprouves: volee.adversairesEprouves } : {}),
    ...optionDeDepart(s, porteur, cible, spell), ...formeParDefaut(porteur, spellEffectOps(spell.effects), s.catalogue),
  };
  const joue = garanti(effectiveSpellOf(due, porteur, s.catalogue), spell.id, 'Sort détourné');
  if (seLanceSurUneZone(get, porteur, joue)) {
    const centre = ancreDeLaZdE(joue) === 'point' && aiDriven(s, porteur)
      ? (spellIsOffensive(joue, s.catalogue) ? centreDeLIA(get, due, porteur, joue, result) : undefined) ?? (cible.pos && { ...cible.pos, altitude: cible.altitude ?? 0 }) : undefined;
    Object.assign(due, { targetId: porteur.id, zone: { center: null, ...(centre ? { autoCenter: centre } : {}) } });
  }
  return { ...due, ...surincantationDuMoteur(s, due, porteur, joue, result, undefined) };
}

/** `spell` de `porteur` se lance-t-il en combat sur une zone à poser, d'un point ou de lui ? LDB 47 l.28 */
function seLanceSurUneZone(get: Get, porteur: Combatant, spell: SpellData): boolean {
  const { battle, scene, catalogue } = get();
  return !!battle && ancreDeLaZdE(spell) !== 'target' && !!formeDeLaZdE(spell, porteur, SANS_PALIER, echelleDe(scene), catalogue);
}

/** `porteur` lance `spell`, qu'il a détourné à l'incantation `volee` : le joueur pose sa zone ou choisit sa cible, la machine la désigne ; sans cible
 *  permise, le Sort est perdu. VDM 96 l.108 */
function lancerPourLePorteur(get: Get, set: Set, porteur: Combatant, spell: SpellData, volee: IncantationDue): EntreeDuJournal[] {
  const humain = surfaceDuChoix(get, porteur.id), zone = seLanceSurUneZone(get, porteur, spell);
  const permises = zone && humain ? [porteur] : ciblesPermises(get, porteur, spell);
  const auChoix = permises.length > 1 && humain;
  const cible = auChoix ? permises[0] : permises.length > 1 ? cibleDeLaMachine(get, porteur, spell, permises) : permises[0];
  if (!cible) return [entreeDeSansObjet(dataLabel(spell.label), { motif: 'sortDetourneSansCible', par: nomDe(porteur) })];
  const due = incantationDuPorteur(get, porteur, cible, spell, volee);
  if (!auChoix) pushStep(set, etapeDIncantation(get, porteur, due), 'combat');
  else pushStep(set, (index) => choiceStep({
    id: `${CIBLE_DU_SORT_DETOURNE_KIND}-${porteur.id}-${index}`, kind: CIBLE_DU_SORT_DETOURNE_KIND, actorId: porteur.id, icon: 'magie/puissance',
    label: tr('step.cibleDuSortDetourne', { sort: dataLabel(spell.label) }),
    options: permises.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: cible.id,
    meta: { incantationRetenue: due },
  }), 'combat');
  return [];
}

/** La cible choisie du Sort détourné : le Sort part sur elle. VDM 96 l.108 */
export function appliquerLaCibleDuSortDetourne(get: Get, set: Set, step: CascadeStep): void {
  const due = garanti(step.meta?.incantationRetenue, step.id, 'Sort détourné');
  const porteur = actorIn(get(), due.casterId);
  if (porteur) pushStep(set, etapeDIncantation(get, porteur, { ...due, targetId: step.chosen ?? due.targetId }), 'combat');
}

const MOTIF_DU_DETOURNEMENT = { personne: 'sortPerdu', auteur: 'sortDetourne', lesDeux: 'sortPartage' } as const;

/** Le crochet d'`applyOps` qui JOUE l'op `detournerLeSort` (`OpsCtx.onSortDetourne`) : le Sort en cours de `cible` est perdu, sauf
 *  `lesDeux`, l'auteur le lance, et la suite `puis` attend sur `cible` que son Sort soit joué (`apresLeSort`). VDM 96 l.101-112 */
export function crochetDuSortDetourne(get: Get, set: Set): Required<Pick<OpsCtx, 'onSortDetourne'>> {
  return {
    onSortDetourne: (op, cible, ctx) => {
      const pc = incantationEnCours(get());
      const auteur = ctx.caster;
      const spell = pc && resolveSpell(pc.spellId, get().catalogue);
      if (!pc?.result || pc.casterId !== cible.id || !auteur || !spell) return [];
      const { result } = pc;
      const { puis } = op;
      reglerLIncantation(set, {
        ...(op.par === 'lesDeux' ? {} : { result: { ...result, cast: false, dispelled: true, detourne: true, hit: false, damage: undefined, woundsLost: undefined, defenderDefeated: false } }),
        ...(puis ? { apresLeSort: [...(pc.apresLeSort ?? []), { verbe: 'reprendreFlowDeCombat', flow: puis, cibleId: cible.id, ctx: porterOpsCtx({ ...ctx }), label: nomDeSource(ctx) }] } : {}),
      });
      const lignes: EntreeDuJournal[] = [entreeDeSansObjet(dataLabel(spell.label), { motif: MOTIF_DU_DETOURNEMENT[op.par], par: nomDe(auteur) })];
      if (op.par !== 'personne') lignes.push(...lancerPourLePorteur(get, set, auteur, spell, pc));
      return lignes;
    },
  };
}
