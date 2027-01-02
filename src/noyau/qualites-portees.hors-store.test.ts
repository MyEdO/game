/** Les effets déclenchés des Qualités d'un objet porté ou tenu. ADE II 21 l.214 ; MyEdO/game#738 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { emitCombatEvent } from './combatEvents';
import { applyAttackResult } from './combat/toucheDuCoup';
import { effectSourcesOf } from './triggeredEffects';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const effet = (trigger: string, on: string, ...etats: string[]) => ({
  trigger, on, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: etats.map((id) => ({ op: 'condition', id: { id } })) } },
});
const qualite = (id: string, subType: string, ...effects: object[]) => ({ ...qualiteDeFixture(id, {}), subType, effects });
/** Hémorragique s'empile : sa valeur compte les tirs de l'effet, Surpris non. */
const CATALOGUE = catalogueAvec({ 'qualities.json': [
  qualite('deroutante-fx', 'arme', effet('onHit', 'victime', 'surpris', 'hemorragique')),
  qualite('critique-fx', 'arme', effet('onCrit', 'victime', 'hemorragique')),
  qualite('resolue-fx', 'arme', effet('onAttackResolved', 'victime', 'hemorragique')),
  qualite('veille-fx', 'objet', effet('onRoundStart', 'soi', 'hemorragique')),
  { ...qualite('dediee-fx', 'objet', effet('onRoundStart', 'soi', 'hemorragique')), specsSource: 'cultBlessings' },
] as never });

const objet = (uid: string, kind: ItemInstance['kind'], ids: string[], over: Partial<ItemInstance> = {}): ItemInstance =>
  ({ uid, label: uid, kind, qualities: ids.map((id) => ({ id })), enc: 1, equipped: kind !== 'melee',
    ...(kind === 'melee' ? { damage: { plusBF: true, flat: 0 }, hands: 1 as const, subType: 'base' } : {}), ...over });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CATALOGUE }); });

function combat(...items: ItemInstance[]) {
  const [main, secondaire] = items.filter((i) => i.kind === 'melee').map((i) => i.uid);
  const H = combattantDeTest({ id: 'h', camp: 'groupe', pos: { x: 1, y: 1 }, items, loadouts: [{ main, secondaire }] as Combatant['loadouts'] });
  recomputeLoadout(H, CATALOGUE);
  const E = combattantDeTest({ id: 'e', camp: 'ennemis', pos: { x: 2, y: 1 } });
  seedBattleRng(1);
  banc.setState({ battle: { combatants: [H, E], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 1, acted: false, log: [], zones: [] } as never,
    scene: { ...emptyScene('s', 10, 10), label: 's' }, party: [] });
  return { H, E };
}
const vivant = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const pions = (id: string, etat: string) => vivant(id).conditions.find((x) => x.id === etat)?.value ?? 0;
const arme = (c: Combatant, uid: string) => c.weapons.find((w) => w.uid === uid)!;
const touche: AttackResult = naitreLaTouche({
  attackerRoll: 31, netSL: 2, location: 'corps', damage: 6, woundsLost: 1, critical: false,
  advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee');
const frapper = (H: Combatant, E: Combatant, uid: string) => applyAttackResult(banc.getState, banc.setState, H, E, arme(H, uid), touche, { suite: { passe: PASSE } });
const debutDuRound = (H: Combatant) => emitCombatEvent('onRoundStart', {
  get: banc.getState, set: banc.setState, battle: banc.getState().battle, audience: [H], sink: () => {}, 
});
const cles = (c: Combatant, uid?: string) =>
  effectSourcesOf(c, (id) => entreeDe('trappings', id, CATALOGUE), uid ? arme(c, uid) : undefined, CATALOGUE).map((s) => s.key).filter((k) => k.startsWith('qual:'));

describe('effet à la touche de la Qualité d’une arme tenue', () => {
  const armes = () => [objet('dague', 'melee', ['deroutante-fx']), objet('epee', 'melee', [])];
  it('dague déroutante : un seul Surpris par touche', () => {
    const { H, E } = combat(...armes());
    frapper(H, E, 'dague');
    expect([pions('e', 'surpris'), pions('e', 'hemorragique')]).toEqual([1, 1]);
  });
  it('aucun quand le porteur frappe avec son autre arme', () => {
    const { H, E } = combat(...armes());
    frapper(H, E, 'epee');
    expect([pions('e', 'surpris'), pions('e', 'hemorragique')]).toEqual([0, 0]);
  });
  it('aucun effet du coup n’est une source hors de l’arme qui frappe', () => {
    const { H } = combat(objet('dague', 'melee', ['deroutante-fx', 'critique-fx', 'resolue-fx']), objet('epee', 'melee', []));
    expect(cles(H)).toEqual([]);
    expect(cles(H, 'epee')).toEqual([]);
    expect(cles(H, 'dague')).toEqual(['qual:deroutante-fx', 'qual:critique-fx', 'qual:resolue-fx']);
  });
  it('un Critique sans arme (sort) ne tire pas la Qualité de l’arme tenue', () => {
    const { H, E } = combat(objet('dague', 'melee', ['critique-fx']));
    emitCombatEvent('onCrit', { get: banc.getState, set: banc.setState, battle: banc.getState().battle, self: H, sink: () => {}, triggerCtx: { victim: E } });
    expect(pions('e', 'hemorragique')).toBe(0);
  });
});

describe('effet de porteur d’une Qualité, quel que soit son sous-type', () => {
  it.each([
    ['un objet porté', objet('amulette', 'misc', ['veille-fx'])],
    ['une armure portée', objet('plastron', 'armor', ['veille-fx'], { pa: 2, locs: ['corps'] })],
    ['une arme tenue', objet('dague', 'melee', ['veille-fx'])],
  ])('%s : une fois au début du Round', (_nom, it) => {
    const { H } = combat(it);
    debutDuRound(H);
    expect(pions('h', 'hemorragique')).toBe(1);
  });
  it('un objet rangé ne tire rien', () => {
    const { H } = combat(objet('amulette', 'misc', ['veille-fx'], { equipped: false }));
    debutDuRound(H);
    expect(pions('h', 'hemorragique')).toBe(0);
  });
  it('une armure hors d’usage ne tire rien (LDB 63 l.21)', () => {
    const { H } = combat(objet('plastron', 'armor', ['veille-fx'], { pa: 2, locs: ['corps'], destroyed: true }));
    debutDuRound(H);
    expect(pions('h', 'hemorragique')).toBe(0);
  });
  it('la même Qualité sur deux objets et sur l’arme du coup ne tire qu’une fois (ADE II 21 l.214)', () => {
    const { H } = combat(objet('amulette', 'misc', ['veille-fx']), objet('dague', 'melee', ['veille-fx']), objet('epee', 'melee', ['veille-fx']));
    expect(cles(H, 'dague')).toEqual(['qual:veille-fx']);
    debutDuRound(H);
    expect(pions('h', 'hemorragique')).toBe(1);
  });
  it('la même Qualité vouée à deux dieux tire pour chacun (ADE II 21 l.159)', () => {
    const relique = (uid: string, arg: string) => objet(uid, 'misc', [], { qualities: [{ id: 'dediee-fx', arg }] });
    const { H } = combat(relique('anneau', 'ulric'), relique('amulette', 'sigmar'), relique('broche', 'sigmar'));
    expect(cles(H)).toEqual(['qual:dediee-fx|ulric', 'qual:dediee-fx|sigmar']);
    debutDuRound(H);
    expect(pions('h', 'hemorragique')).toBe(2);
  });
});
