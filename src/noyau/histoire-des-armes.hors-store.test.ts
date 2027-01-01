/** L'histoire d'une arme : les adversaires qui la reconnaissent, le Statut qu'elle prête à son porteur, la Corruption qu'elle répand.
 *  ADE II 21 l.254-271 ; MyEdO/game#739 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deSelonLaPlage } from '../engine/dice.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { ciblePsy } from '../engine/psych/ciblage';
import { actorStatus, statutPourLInterlocuteur } from '../engine/social';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { emitCombatEvent } from './combatEvents';
import { etatDeTourNeuf } from './combat/tour';
import { emptyScene } from './monde/sceneNeuve';

const JETE = 'groupe-fx', AUTRE = 'autre-groupe-fx';
const qualite = (id: string, champs: object) => ({ ...qualiteDeFixture(id, {}), subType: 'particularite', agit: 'fourreau', ...champs });
const haine = (test: object) => [{ trigger: 'onCombatStart', on: 'temoins', flow: { kind: 'test',
  test: { skill: { id: 'savoir', spec: 'histoire' }, difficulty: 'difficile', label: 'Reconnaître', ...test },
  reussite: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'grantPsychTrait', psychType: { id: 'haine' }, envers: 'porteur' }] } },
  echec: { kind: 'sequence', etapes: [] } } }];
const livre = {
  'groups.json': [JETE, AUTRE].map((id) => ({ id, type: 'groups', label: id })),
  'qualities.json': [
    qualite('honnie-fx', { effects: haine({ onlyGroups: [JETE] }) }),
    qualite('honnie-de-fx', { specsSource: 'groupesDAppartenance', effects: haine({ argGroup: true }) }),
    qualite('glorieuse-fx', { capabilities: { echelonAuDessus: ['charme'] } }),
  ],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const COEURS = (['4e', '5e'] as const).map((coeur): [string, Catalogue] => [coeur, catalogueAvec(livre, { regles: {}, coeur })]);
const arme = (uid: string, ...ids: string[]) => ({ uid, label: uid, kind: 'melee', qualities: ids.map((id) => ({ id })), enc: 1, damage: { plusBF: true, flat: 0 }, hands: 1, subType: 'base' }) as unknown as ItemInstance;

const rngAvant = battleRng();
afterEach(() => poserBattleRng(rngAvant));

/** Le héros `h` porte la Qualité `honnie`, en main ou rangée ; tout d100 tombe sur `d100`. Rend les Traits psychologiques de `temoin` après
 *  `combats` ouvertures. */
function reactions(cat: Catalogue, temoin: Partial<Combatant>, { d100 = 5, rangee = false, mur = false, combats = 1, honnie = { id: 'honnie-fx' } as object } = {}) {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', pos: { x: 1, y: 1 }, items: [{ ...arme('honnie'), qualities: [honnie] } as ItemInstance, arme('nue')],
    loadouts: [{ id: 'main', main: rangee ? 'nue' : 'honnie' }, { id: 'autre', main: rangee ? 'honnie' : 'nue' }] as Combatant['loadouts'], activeLoadoutId: 'main' });
  recomputeLoadout(h, cat);
  const t = combattantDeTest({ id: 't', camp: 'ennemis', pos: { x: 5, y: 1 }, groups: [JETE], ...temoin });
  const vide = emptyScene('s', 9, 3, cat);
  const scene = mur ? { ...vide, walls: [0, 1, 2].map((y) => ({ x: 3, y, side: 'E' })) } : vide;
  const battle = { combatants: [h, t], order: ['h', 't'], baseOrder: ['h', 't'], turn: 0, round: 1, log: [], zones: [], ...etatDeTourNeuf() };
  banc.setState({ battle: battle as never, mode: 'battle', scene: scene as never, party: [h] });
  poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 100 ? d100 : min))));
  for (let i = 0; i < combats; i++) emitCombatEvent('onCombatStart', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {},
    audience: banc.getState().battle!.combatants } as never);
  return (banc.getState().battle!.combatants.find((c) => c.id === 't')!.psychTraits ?? []).map((p) => [p.type, p.cible]);
}
const HAINE = ['haine', ciblePsy.individu('h')];

describe.each(COEURS)('les adversaires qui reconnaissent l’arme (ADE II 21 l.254, ADE II 21 l.268), cœur %s', (_nom, cat) => {
  it('un adversaire du Groupe visé qui réussit son Test hait le porteur', () => {
    expect(reactions(cat, {})).toEqual([HAINE]);
  });
  it('au fourreau aussi', () => expect(reactions(cat, {}, { rangee: true })).toEqual([HAINE]));
  it('qui rate son Test ne la reconnaît pas', () => expect(reactions(cat, {}, { d100: 95 })).toEqual([]));
  it('d’un autre Groupe, il ne tente rien', () => expect(reactions(cat, { groups: [AUTRE] })).toEqual([]));
  it('le Groupe que nomme l’argument de la Qualité tente seul le Test (ADE II 21 l.265, ADE II 21 l.268)', () => {
    const honnie = { id: 'honnie-de-fx', arg: AUTRE };
    expect([reactions(cat, { groups: [AUTRE] }, { honnie }), reactions(cat, {}, { honnie })]).toEqual([[HAINE], []]);
  });
  it('un compagnon du porteur, qui le connaît, ne réagit pas', () => expect(reactions(cat, { camp: 'groupe' })).toEqual([]));
  it('derrière un mur, il ne la voit pas', () => expect(reactions(cat, {}, { mur: true })).toEqual([]));
  it('au combat suivant, il ne hait pas deux fois', () => expect(reactions(cat, {}, { combats: 2 })).toEqual([HAINE]));
});

describe.each(COEURS)('le Statut prêté au porteur (ADE II 21 l.267), cœur %s', (_nom, cat) => {
  const porteur = (...ids: string[]) => {
    const c = combattantDeTest({ id: 'h', camp: 'groupe', items: [arme('epee', ...ids)], loadouts: [{ id: 'main', main: 'epee' }] as Combatant['loadouts'], activeLoadoutId: 'main' });
    recomputeLoadout(c, cat);
    return c;
  };
  const echelon = (c: Combatant, competence: string, tier: 'bronze' | 'argent' | 'or') => statutPourLInterlocuteur(c, competence, { tier, standing: 3 }, cat).tier;
  it('un Échelon au-dessus de l’interlocuteur, Or au maximum', () => {
    expect((['bronze', 'argent', 'or'] as const).map((tier) => echelon(porteur('glorieuse-fx'), 'charme', tier))).toEqual(['argent', 'or', 'or']);
  });
  it('aux seules Compétences déclarées, et sans l’arme : son propre Statut', () => {
    const propre = actorStatus(porteur(), cat).tier;
    expect([echelon(porteur('glorieuse-fx'), 'ragot', 'argent'), echelon(porteur(), 'charme', 'argent')]).toEqual([propre, propre]);
  });
  it('un Statut déjà plus haut reste le sien', () => {
    const noble = { ...porteur('glorieuse-fx'), activeEffects: [{ label: 'fx', bonus: 0, duration: { scale: 'permanent' }, echelonMod: 2 }] } as unknown as Combatant;
    expect(statutPourLInterlocuteur(noble, 'charme', { tier: 'bronze', standing: 3 }, cat)).toEqual(actorStatus(noble, cat));
  });
});
