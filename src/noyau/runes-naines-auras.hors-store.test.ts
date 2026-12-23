/** Les auras des runes naines de protection et du Talent Feu de la forge, sur la donnée du catalogue, projetées par le noyau.
 *  DPG 33 l.19 ; DPG 34 l.263-361 ; DPG 21 l.91 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout } from '../engine/items';
import { hasQuality } from '../engine/qualities/dispatch';
import { combatTestPenalty } from '../engine/conditions';
import { testValue, type SujetContextualise } from '../engine/skills';
import type { Combatant, ItemInstance } from '../engine/types';
import { woundsFromHit } from '../engine/woundsCalc';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { emitCombatEvent } from './combatEvents';
import { firedWeapon } from './combatFlow';
import type { BattleState } from './etat';
import { emptyScene, type Scene } from './monde/scene';

const cat = catalogueDuProcessus();
/** L'étendard porté (rayon 12 m) ou la relique tenue (6 m) du catalogue, gravé des runes `runes`. */
const grave = (id: string, ...runes: string[]): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: `${id}-${runes.join('-')}`, equipped: true, qualities: runes.map((rune) => ({ id: rune })) });
const corps = (id: string, x: number, group = 'nain', reste: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({ id, kind: 'heros', pos: { x, y: 0 }, groups: [group], characteristics: { 'capacite-de-combat': 40, 'force-mentale': 40, endurance: 30 }, wounds: blessuresDeBase(30), ...reste });
  recomputeLoadout(c);
  return c;
};
const adverse = (id: string, x: number, group: string, reste: Partial<Combatant> = {}) => corps(id, x, group, { kind: 'ennemi', ...reste });

function auCombat(combatants: Combatant[], auSol?: { objet: ItemInstance; x: number }): Banc {
  const banc = ouvrirLeBanc();
  const order = combatants.map((c) => c.id);
  const scene: Scene = { ...emptyScene('forge', 20, 4), entities: auSol ? [{ id: 'sol-1', kind: 'prop', pos: { x: auSol.x, y: 0 } } as unknown as Scene['entities'][number]] : [] };
  banc.setState({
    mode: 'battle', scene, party: combatants.filter((c) => c.kind === 'heros'), journal: [], pendingCascade: null, suspendedCascades: [], objetsAuSol: auSol ? { 'sol-1': [{ ...auSol.objet, equipped: false }] } : {},
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  poserBattleRng(deDeLaPartie(deFixe(5)));
  return banc;
}
const lus = (banc: Banc): readonly Combatant[] => banc.getState().battle!.combatants;
const emettre = (banc: Banc, trigger: 'onCombatStart' | 'onTurnStart') => {
  emitCombatEvent(trigger, { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, audience: [...lus(banc)], sink: () => {}, triggerCtx: { rng: battleRng() } });
  return banc;
};
const avantages = (combatants: Combatant[], auSol?: Parameters<typeof auCombat>[1]) => lus(emettre(auCombat(combatants, auSol), 'onCombatStart')).map((c) => c.advantage);
/** À 2 m la case : le porteur, puis des nains à 6, 12, 14, 24 et 26 m, un humain et un nain adverse à 2 m. */
const ligne = (...items: ItemInstance[]) => [corps('porteur', 0, 'nain', { items }), ...[3, 6, 7, 12, 13].map((x) => corps(`n${x}`, x)), corps('humain', 1, 'humain'), adverse('e', 1, 'nain')];

describe('rayon, bénéficiaires et cumul d’une rune de protection', () => {
  const BATAILLE = 'rune-de-bataille';
  it.each([
    ['une relique : 6 m', [grave('relique', BATAILLE)], [1, 1, 0, 0, 0, 0, 0, 0]],
    ['un étendard : 12 m', [grave('etendard', BATAILLE)], [1, 1, 1, 0, 0, 0, 0, 0]],
    ['trois runes : 3 Avantages', [grave('relique', BATAILLE, BATAILLE, BATAILLE)], [3, 3, 0, 0, 0, 0, 0, 0]],
    ['deux objets du même porteur : le plus fort', [grave('relique', BATAILLE), grave('etendard', BATAILLE, BATAILLE)], [2, 2, 2, 0, 0, 0, 0, 0]],
    ['Stromni sur une relique : 12 m', [grave('relique', 'rune-maitresse-de-stromni-barbe-rousse')], [1, 1, 1, 0, 0, 0, 0, 0]],
    ['Stromni sur un étendard : 24 m', [grave('etendard', 'rune-maitresse-de-stromni-barbe-rousse')], [1, 1, 1, 1, 1, 0, 0, 0]],
    ['deux runes différentes s’ajoutent', [grave('relique', BATAILLE, 'rune-maitresse-de-stromni-barbe-rousse')], [2, 2, 1, 0, 0, 0, 0, 0]],
    ['un objet rangé : rien', [{ ...grave('etendard', BATAILLE), equipped: false }], [0, 0, 0, 0, 0, 0, 0, 0]],
  ])('%s (DPG 34 l.265, l.277, l.355)', (_cas, items, attendu) => {
    expect(avantages(ligne(...items))).toEqual(attendu);
  });
  it('de deux porteurs, chaque allié reçoit de la rune le plus fort à sa portée, non la somme (DPG 33 l.19)', () => {
    const deux = [corps('a', 0, 'nain', { items: [grave('relique', BATAILLE)] }), corps('b', 5, 'nain', { items: [grave('relique', BATAILLE, BATAILLE)] }), corps('entre', 2), corps('presDeA', 0)];
    expect(avantages(deux)).toEqual([1, 2, 2, 1]);
  });
  it('un objet posé au sol émet autour de lui, pour les héros (DPG 34 l.265)', () => {
    expect(avantages([corps('pres', 2), corps('loin', 9), adverse('e', 3, 'nain')], { objet: grave('etendard', BATAILLE), x: 0 })).toEqual([1, 0, 0]);
  });
  it('l’aura d’un porteur hors de combat demeure, et l’aura suit le pas de son porteur', () => {
    expect(avantages([corps('porteur', 0, 'nain', { items: [grave('relique', BATAILLE)], dead: true }), corps('pres', 2)])[1]).toBe(1);
    const banc = auCombat([corps('porteur', 0, 'nain', { items: [grave('relique', 'rune-de-bravoure')] }), corps('n', 9)]);
    const recues = () => lus(banc)[1].auraMods?.length ?? 0;
    const avant = recues();
    lus(banc)[0].pos = { x: 8, y: 0 };
    banc.setState({ battle: { ...banc.getState().battle! } });
    expect([avant, recues()]).toEqual([0, 1]);
  });
});

describe('ce que l’aura prête (DPG 34 l.283-337)', () => {
  const PSYCH: SujetContextualise = { skill: { id: 'calme' }, contexte: 'psych' };
  const DISSIPER: SujetContextualise = { characteristic: 'force-mentale', contexte: 'dissipation' };
  const gains = (rune: string, n: number, sujet: SujetContextualise) => {
    const valeurs = (...runes: string[]) => lus(auCombat([corps('porteur', 0, 'nain', { items: [grave('relique', ...runes)] }), corps('n', 2), corps('humain', 2, 'humain')])).map((c) => testValue(c, sujet, undefined, cat));
    const nus = valeurs();
    return valeurs(...Array.from({ length: n }, () => rune)).map((v, i) => v - nus[i]);
  };
  it('Bravoure : +10 par rune aux Tests de Psychologie, en combat comme hors de lui, à aucun autre (l.283)', () => {
    expect([gains('rune-de-bravoure', 1, PSYCH), gains('rune-de-bravoure', 3, PSYCH), gains('rune-de-bravoure', 3, { skill: { id: 'calme' } })]).toEqual([[10, 10, 0], [30, 30, 0], [0, 0, 0]]);
    const [porteur] = lus(auCombat([corps('porteur', 0, 'nain', { items: [grave('relique', 'rune-de-bravoure')] })]));
    expect(combatTestPenalty(porteur, { skill: 'calme', contexte: 'psych' }, cat)).toBe(10);
  });
  it('Bravoure en exploration : le groupe la partage, et la perd quand l’objet s’en va (l.283)', () => {
    const banc = ouvrirLeBanc();
    const party = [corps('porteur', 0, 'nain', { items: [grave('relique', 'rune-de-bravoure')] }), corps('n', 0), corps('humain', 0, 'humain')];
    const psych = () => banc.getState().party.map((c) => testValue(c, PSYCH, undefined, cat));
    banc.setState({ battle: null, scene: emptyScene('forge', 20, 4), partyPos: { x: 1, y: 1 }, party });
    const avec = psych();
    banc.setState({ party: [{ ...party[0], items: [] }, ...banc.getState().party.slice(1)] });
    expect(avec.map((v, i) => v - psych()[i])).toEqual([10, 10, 0]);
  });
  it('Sanctuaire : +10 par rune au Test de Force Mentale pour dissiper, et à lui seul (l.319)', () => {
    expect([gains('rune-de-sanctuaire', 1, DISSIPER), gains('rune-de-sanctuaire', 2, DISSIPER), gains('rune-de-sanctuaire', 2, { characteristic: 'force-mentale' }), gains('rune-de-sanctuaire', 2, { skill: { id: 'langue', spec: 'magick' }, contexte: 'dissipation' })])
      .toEqual([[10, 10, 0], [20, 20, 0], [0, 0, 0], [0, 0, 0]]);
  });
  it('Bannissement du Chaos : l’allié Engagé avec un démon Instable y compte 2 Avantages de plus, avec un mort-vivant non (l.337)', () => {
    const ecart = (group: string, ...runes: string[]) => {
      const banc = auCombat([corps('porteur', 3, 'nain', { items: [grave('relique', ...runes)] }), corps('n', 0), adverse('d', 1, group, { traits: [{ id: 'instable' }] })]);
      const [, n, d] = lus(banc);
      for (const [a, b] of [[n, d], [d, n]]) a.engagedWith = [b.id];
      banc.setState({ battle: { ...banc.getState().battle! } });
      emettreFin(banc);
      return 30 - lus(banc)[2].wounds.current;
    };
    const RUNE = 'rune-maitresse-de-bannissement-du-chaos';
    expect([ecart('demon'), ecart('demon', RUNE), ecart('mort-vivant', RUNE)]).toEqual([0, 2, 0]);
  });
  const emettreFin = (banc: Banc) => emitCombatEvent('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {}, triggerCtx: { rng: battleRng() } });
  it('Tuevermine : au début de son Tour, skavens et rats à portée perdent 2 Blessures par rune, sans Endurance ni PA (l.331)', () => {
    const TUEVERMINE = 'rune-de-tuevermine';
    const perdues = (...runes: string[]) => lus(emettre(auCombat([corps('porteur', 0, 'nain', { items: [grave('relique', ...runes)] }), adverse('skaven', 1, 'skaven'), adverse('rat', 3, 'rats'), adverse('loin', 4, 'skaven'), adverse('loup', 2, 'bete')]), 'onTurnStart')).map((c) => 30 - c.wounds.current);
    expect([perdues(TUEVERMINE), perdues(TUEVERMINE, TUEVERMINE)]).toEqual([[0, 2, 2, 0, 0], [0, 4, 4, 0, 0]]);
  });
});

describe('Feu de la forge (DPG 21 l.91)', () => {
  it('Engagé, l’arme de mêlée du porteur et de ses alliés à son Bonus de Force Mentale en mètres devient Perforante', () => {
    const arme = (id: string): Partial<Combatant> => ({ items: [{ ...itemFromTrappingById(id, idsDeTest)!, uid: id }], loadouts: [{ id: 'main', main: id }] as Combatant['loadouts'], activeLoadoutId: 'main', skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }] as Combatant['skills'] });
    const perforantes = (engage: boolean, talents: Combatant['talents'] = [{ talentId: 'feu-de-la-forge', times: 1 }]) => {
      const banc = auCombat([corps('porteur', 0, 'nain', { ...arme('epee'), talents }), corps('n4', 2, 'humain', arme('epee')), corps('n6', 3, 'nain', arme('epee')), corps('archer', 1, 'nain', arme('arc')), adverse('e', 1, 'peau-verte', arme('epee'))]);
      const c = [...lus(banc)];
      if (engage) for (const [a, b] of [[c[0], c[4]], [c[4], c[0]]]) a.engagedWith = [b.id];
      banc.setState({ battle: { ...banc.getState().battle! } });
      return c.map((x, i) => hasQuality(firedWeapon(() => undefined, banc.getState().scene, x, c[i === 4 ? 0 : 4], x.weapons[0].uid, c, undefined, undefined, cat), 'perforante', cat));
    };
    expect([perforantes(true), perforantes(false), perforantes(true, [])]).toEqual([[true, true, false, false, false], [false, false, false, false, false], [false, false, false, false, false]]);
  });
  it.each([['4e', ['justaucorps-de-cuir', 'plastron'], [3, 3]], ['5e', ['plastron-de-cuir'], [2, 1]], ['5e', ['plastron'], [2, 2]]] as const)('cœur %s, %o : l’arme déjà Perforante ignore 1 PA non métallique de plus', (coeur, pieces, comptes) => {
    const sousCoeur = catalogueAvec({}, { regles: {}, coeur });
    const armureComptee = (talents: Combatant['talents']) => {
      const epee: ItemInstance = { ...itemFromTrappingById('epee', idsDeTest)!, uid: 'epee', qualities: [{ id: 'perforante' }] };
      const porteur = corps('porteur', 0, 'nain', { talents, items: [epee], loadouts: [{ id: 'main', main: 'epee' }] as Combatant['loadouts'], activeLoadoutId: 'main', skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }] as Combatant['skills'] });
      const e = adverse('e', 1, 'humain', { items: pieces.map((piece) => ({ ...itemFromTrappingById(piece, idsDeTest)!, uid: piece, qualities: [], pa: 4, equipped: true })) });
      const banc = auCombat([porteur, e]);
      const [a, b] = lus(banc);
      a.engagedWith = ['e']; b.engagedWith = ['porteur'];
      banc.setState({ battle: { ...banc.getState().battle! } });
      const arme = firedWeapon(() => undefined, banc.getState().scene, a, b, 'epee', [a, b], undefined, undefined, sousCoeur);
      return 27 - woundsFromHit(arme, b, 'corps', 30, 0, 1, a, sousCoeur); // 30 de Dégâts, Bonus d’Endurance 3
    };
    expect([armureComptee([]), armureComptee([{ talentId: 'feu-de-la-forge', times: 1 }])]).toEqual(comptes);
  });
});
