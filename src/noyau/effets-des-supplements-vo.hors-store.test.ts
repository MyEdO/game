/** Les règles que les suppléments VO ajoutent au noyau : l'Initiative face à un groupe, l'immunité à tout Sort, l'arme qui ignore
 *  l'armure magique, la séquelle qu'une opération extrait, la coque que le coup traverse, le Critique subi, le Trait qu'un effet
 *  suspend, l'effet durable qui porte une mutation. SHP 06 l.23 ; RM 06 l.119-121 ; RM 31 l.33 ; SKC 23 l.33, l.67 ; FOB 15 l.9 ;
 *  FOB 23 l.15 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { bypassedAP } from '../engine/armourBypass';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { initiativeEnCombat } from '../engine/modificateursDAttaque';
import { hasCondition, tickDurations } from '../engine/conditions';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { sauvegardesDeCoque } from '../engine/navalTraits';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { fearSourceFor, parsePsychTraits, sourceCombattant } from '../engine/psychology';
import { immuniseAuSort } from '../engine/traits/dispatch';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { apresLeCritiqueDe } from './combat/critiquesDuCoup';
import { instantaneAvantLeCoup } from './combat/critique';
import { poserBattleRng } from './battleRng';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { fireTriggers } from './declenchement';
import { emptyScene } from './monde/sceneNeuve';

const source = { book: 'livre-de-base', page: 1 };
const trait = (id: string, champs: object) => ({ id, type: 'traits', label: id, desc: 'Trait du banc.', source, ...champs });
const cat = catalogueAvec({
  'groups.json': [{ id: 'morts-fx', type: 'groups', label: 'Morts' }] as never,
  'traits.json': [
    trait('lent-face-aux-morts-fx', { passive: [{ op: 'initiativeContre', groupe: { id: 'morts-fx' }, amount: -10 }] }),
    trait('hermetique-fx', { capabilities: { spellImmunity: true } }),
    trait('affreux-fx', { capabilities: { psychType: 'peur' } }),
    trait('cloue-fx', { effects: [{ trigger: 'onCritSubi', on: 'soi', flow: { kind: 'si', condition: { kind: 'location', is: 'corps' }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'banish' }] } } } }] }),
  ] as never,
  'mutations.json': [{ id: 'envieux-fx', type: 'mutations', label: 'Envieux', desc: 'Mutation du banc.', kind: 'mentale', source }] as never,
  'qualities.json': [{ ...qualiteDeFixture('magique-fx', {}), capabilities: { objetMagique: true } }] as never,
  'traumas.json': [{ id: 'eclat-loge-fx', type: 'traumas', label: 'Éclat logé', desc: 'Séquelle du banc.', source, needsSurgery: true, extraction: { drCible: 8, minutes: 30 }, ops: [{ op: 'testMod', amount: -10, characteristic: 'force' }] }] as never,
  'naval-traits.json': [{ id: 'brumeux-fx', type: 'naval-traits', label: 'Brumeux', kind: 'trait', desc: 'Trait naval du banc.', source, sauvegarde: { faces: 10, sens: 'auPlus', indice: 6, contre: 'nonMagique' } }] as never,
}, { regles: {}, coeur: '4e' }); // ids de fixture hors de l'index des ids (`catalogueAvec`)

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });
const avec = (...ids: string[]) => ids.map((id) => ({ id })) as Combatant['traits'];
const jouer = (c: Combatant, op: object, ctx: object = {}) => applyOps(c, [op as GameOp], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Banc', ...ctx });

it('l’Initiative change d’autant face à un adversaire du groupe, et à lui seul (SHP 06 l.23)', () => {
  const c = combattantDeTest({ id: 'h', camp: 'groupe', liveTraits: avec('lent-face-aux-morts-fx') });
  const autre = (camp: Combatant['camp'], ...groups: string[]) => combattantDeTest({ id: camp, camp, groups });
  const nue = initiativeEnCombat(c, [c], cat);
  expect([[autre('ennemis', 'morts-fx')], [autre('ennemis')], [autre('groupe', 'morts-fx')]].map((tous) => initiativeEnCombat(c, [c, ...tous], cat) - nue)).toEqual([-10, 0, 0]);
});

it('l’immunité à tout Sort vaut quel que soit le Domaine, jamais contre une Prière (RM 06 l.119-121)', () => {
  const immunise = (...ids: string[]) => (['arcane', 'invocation'] as const).map((family) => immuniseAuSort({ traits: avec(...ids) }, { famille: family, domaine: null }, cat));
  expect([immunise('hermetique-fx'), immunise('affreux-fx')]).toEqual([[true, false], [false, false]]);
});

it('l’arme qui ignore les armures magiques s’arrête aux autres (RM 31 l.33)', () => {
  const vetu = (...ids: string[]) => combattantDeTest({ items: [{ uid: 'plastron', label: 'plastron', kind: 'armor', subType: 'plaque', pa: 2, locs: ['corps'], enc: 1, equipped: true, qualities: ids.map((id) => ({ id })) } as never as ItemInstance] });
  expect([vetu(), vetu('magique-fx')].map((c) => bypassedAP(c, 'corps', 'magic', 2, cat))).toEqual([0, 2]);
});

it('la coque ne laisse passer au dé que le coup non magique (SKC 23 l.33)', () => {
  const coque = combattantDeTest({ upgrades: [{ id: 'brumeux-fx' }] as never });
  expect([false, true].map((magique) => sauvegardesDeCoque(coque, { projectileMagique: false, magique }, cat).length)).toEqual([1, 0]);
});

describe('un Critique subi (FOB 15 l.9)', () => {
  const subir = (lieu: 'corps' | 'brasD', issue: 'subie' | 'aucune', auteur?: Combatant) => {
    const cible = combattantDeTest({ id: 'e', camp: 'ennemis', traits: avec('cloue-fx') });
    banc.setState({ battle: { combatants: [cible, ...(auteur ? [auteur] : [])], order: ['e'], baseOrder: ['e'], turn: 0, round: 1, acted: false, log: [], zones: [] } as never, scene: emptyScene('s', 5, 5) });
    const vif = banc.getState().battle!.combatants[0];
    apresLeCritiqueDe({ get: banc.getState, set: banc.setState, auteur, cible: vif, lieu, log: [], ctx: {} as never, avantLeCoup: instantaneAvantLeCoup(vif) })(issue, 'coup' as never);
    return !!vif.dead;
  };
  it('au corps, il défait le porteur, d’où qu’il vienne ; ailleurs, ou sans Blessure critique, rien', () => {
    const auteur = combattantDeTest({ id: 'h', camp: 'groupe' });
    expect([subir('corps', 'subie', auteur), subir('corps', 'subie'), subir('brasD', 'subie', auteur), subir('corps', 'aucune', auteur)]).toEqual([true, true, false, false]);
  });
});

it('un effet suspend un Trait de son porteur tant qu’il dure (FOB 23 l.15)', () => {
  const temoin = combattantDeTest({ id: 'h', camp: 'groupe' });
  const traits = [{ id: 'affreux-fx', value: 2 }] as never as NonNullable<Combatant['traits']>;
  const monstre = combattantDeTest({ id: 'e', camp: 'ennemis', traits, ...parsePsychTraits(traits, cat) });
  const peur = () => fearSourceFor(temoin, sourceCombattant(monstre), undefined, cat);
  expect(peur()).toMatchObject({ kind: 'peur', indice: 2 });
  monstre.activeEffects = [{ label: 'Apaisé', bonus: 0, duration: { scale: 'rounds', left: 2 }, passive: [{ op: 'traitSuspendu', trait: { id: 'affreux-fx' } }] as never }];
  expect(peur()).toBeNull();
});

it('la séquelle posée hors Critique se loge à la Localisation du coup et ne compte pour aucune Blessure critique (RM 31 l.33)', () => {
  const c = combattantDeTest({ criticalWounds: 0 });
  jouer(c, { op: 'poserLaSequelle', trauma: { id: 'eclat-loge-fx' } }, { location: 'jambeG' });
  expect([c.traumas, c.criticalWounds]).toMatchObject([[{ traumaId: 'eclat-loge-fx', location: 'jambeG', needsSurgery: true }], 0]);
});

describe('un effet durable et ce qu’il porte (SKC 23 l.67)', () => {
  const marquer = { op: 'effetDurable', effet: 'marque-du-mutin', mutation: { id: 'envieux-fx' } };
  it('sa mutation part avec lui', () => {
    const c = combattantDeTest();
    jouer(c, marquer);
    jouer(c, marquer);
    expect(c.mutations).toMatchObject([{ id: 'envieux-fx' }]);
    jouer(c, { op: 'leverLEffetDurable', effet: 'marque-du-mutin' });
    expect([c.mutations ?? [], c.activeEffects ?? []]).toEqual([[], []]);
  });
});

describe.each(['4e', '5e'] as const)('Empoisonné à 0 Blessure, cœur %s (LDB 16 l.74 ; CRB 042 l.103 ; TT 04 l.221)', (coeur) => {
  const partie = catalogueAvec({}, { regles: {}, coeur });
  /** Le porteur, sa Résistance ratée à chaque Round, tombé Inconscient aux Rounds `chutes` et réveillé au Round `reveil` : le
   *  Round de sa mort. */
  const cinqRounds = (endormant: boolean, chutes: readonly number[] = [], reveil?: number): { mort: number | undefined; inconscient: boolean } => {
    banc = ouvrirLeBanc({ catalogue: partie });
    const c = combattantDeTest({ id: 'h', camp: 'ennemis', characteristics: { endurance: 30 }, wounds: { current: 0, max: 12 } as never });
    banc.setState({ battle: { combatants: [c], order: ['h'], baseOrder: ['h'], turn: 0, round: 1, acted: false, log: [], zones: [] } as never, scene: emptyScene('s', 5, 5) });
    const vif = banc.getState().battle!.combatants[0];
    const poser = (ops: object[]) => applyOps(vif, ops as GameOp[], { catalogue: partie, auteurId: null, idNeuf: idsDeTest, label: 'Banc' });
    poser([{ op: 'condition', id: { id: 'empoisonne' }, value: 4 }, ...(endormant ? [{ op: 'effetDurable', effet: 'venin-qui-endort' }] : [])]);
    poserBattleRng({ ...makeRNG(1), int: () => 99 });
    let mort: number | undefined;
    for (let round = 1; round <= 5 && mort === undefined; round++) {
      banc.setState({ battle: { ...banc.getState().battle!, round } });
      if (chutes.includes(round)) poser([{ op: 'condition', id: { id: 'inconscient' } }]);
      if (round === reveil) poser([{ op: 'removeCondition', id: { id: 'inconscient' } }]);
      jouerLesFinsDEffet(banc.getState, banc.setState, vif, tickDurations(vif, partie).echus);
      fireTriggers(banc.getState, vif, 'onRoundEnd', {});
      if (vif.dead) mort = round;
    }
    return { mort, inconscient: hasCondition(vif, 'inconscient', partie) };
  };
  it('Inconscient dès la pose, il meurt au Bonus d’Endurance de Rounds ; le venin qui endort l’endort sans le tuer', () => {
    expect([cinqRounds(false, [1]).mort, cinqRounds(true)]).toEqual([3, { mort: undefined, inconscient: true }]);
  });
  it('tombé Inconscient au 2ᵉ Round, les Rounds se comptent de la chute', () => {
    expect(cinqRounds(false, [2]).mort).toBe(4);
  });
  it('réveillé puis retombé, les Rounds se comptent de la dernière chute', () => {
    expect(cinqRounds(false, [1, 3], 2).mort).toBe(5);
  });
});
