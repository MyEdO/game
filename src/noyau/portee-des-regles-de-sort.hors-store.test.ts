/**
 * Ce que chaque règle d'un Sort atteint, joué sur des Sorts de fixture par le flux du banc : l'agression de qui en vise un autre,
 * les jets de table que paie sa Durée, la Localisation que sa fenêtre annonce, le Coup Critique que lit `severiteSubie`.
 * LDB 85 l.383 ; EDOC 103 l.15 ; VDM 10 l.196 ; LDB 18 l.53, l.55 ; VDM 57 l.17
 */
import { describe, expect, it } from 'vitest';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { toucherLesCouverts } from './combat/sortSurCible';
import { applyCast, type ReglagesDuLancement } from './combat/resolutionDuSort';
import { fenetreDIncantation } from './fenetreDIncantation';
import { idDeLIncantation, incantationPosee } from './incantation.testkit';
import { PASSE } from './laissezPasser.testkit';
import type { IncantationEnCours } from './pendings/incantation';
import type { LancerDuSort } from './pendings/coup';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import type { SpellData } from '../data';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { type CastResult } from '../engine/magic';
import { SANS_SURINCANTATION } from '../engine/overcast';
import { agressifEnvers, fearSourceFor, sourceCombattant } from '../engine/psychology';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';
import { stacks } from '../engine/pionsDEtat';
import { evaluateMissile } from '../engine/testDeMagie';
import { poserLesBlessures } from '../engine/characteristics';

const surLaCible = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } }) as SpellData['effects'];
const etat = (id: string) => ({ op: 'condition', id: { id } });
const sort = (nom: string, champs: Partial<SpellData>) => sortDeTest(nom, { range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'count', n: 1 }, ...champs } as Partial<SpellData>);

const ENTRAVE = sort('entrave', { effects: surLaCible(etat('empetre')) });
const SOIN = sort('soin', { effects: surLaCible({ op: 'heal', amount: 3 }) });
const TIRAGE = sort('tirage', { duration: { kind: 'rounds', value: 5 }, effects: surLaCible({ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [etat('extenue')] }], extraRollsPerStep: 1 }) });
const TRAIT = sort('trait', { missile: true, damage: 8, effects: { kind: 'sequence', etapes: [] } });
/** Sa Localisation ne se tire pas : la première fenêtre d'un Coup Critique est celle de sa sévérité. */
const TRAIT_AU_CORPS = sort('trait-au-corps', { missile: true, damage: 8, localisation: 'corps', effects: { kind: 'sequence', etapes: [] } });
poserLesSorts(ENTRAVE, SOIN, TIRAGE, TRAIT, TRAIT_AU_CORPS);

const jet = (over: Partial<CastResult> = {}): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0, ...over });
const pion = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...over });
function combat(tous: Combatant[], regles: Record<string, boolean> = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'magie-vdm-incantation': false, ...regles }), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 40, 11), metresPerTile: 1 }, gameTime: 720, journal: [], pendingCascade: null, party: tous.filter((c) => c.camp === 'groupe'),
    battle: { combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: 'incantation', selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  return banc;
}
const relu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const lancer = (banc: Banc, cible: string, spell: SpellData, reglages: ReglagesDuLancement = {}) => {
  applyCast(banc.getState, banc.setState, PASSE, relu(banc, 'mage'), [relu(banc, cible)], spell, jet(), false, undefined, reglages);
  draineCascade(banc.getState);
};

describe('L’agression d’un Sort (LDB 85 l.383)', () => {
  const scene = (camp: Combatant['camp']) => combat([pion('mage', camp, 1, { size: 'grande' }), pion('victime', 'groupe', 5), pion('temoin', 'groupe', 8), pion('loin', 'ennemis', 30)]);
  it.each(['neutre', 'groupe'] as const)('un Sort nuisible sans Projectile rend son lanceur (%s) agressif envers sa seule victime, qui le craint', (camp) => {
    const banc = scene(camp);
    lancer(banc, 'victime', ENTRAVE as SpellData);
    const [mage, victime, temoin] = ['mage', 'victime', 'temoin'].map((id) => relu(banc, id));
    expect([agressifEnvers(mage, victime), agressifEnvers(mage, temoin), agressifEnvers(victime, mage)]).toEqual([true, false, false]);
    expect(fearSourceFor(victime, sourceCombattant(mage))).toEqual({ kind: 'peur', indice: 1 });
  });
  it('un Sort bienfaisant ne marque rien', () => {
    const banc = scene('neutre');
    lancer(banc, 'victime', SOIN as SpellData);
    expect(relu(banc, 'mage').attackedThisRound ?? []).toEqual([]);
  });
  it.each([[ENTRAVE, ['victime']], [SOIN, []]] as const)('ce qu’il couvre après son lancer de même', (spell, marques) => {
    const banc = scene('neutre');
    const lance: LancerDuSort = { casterId: 'mage', spell: spell as SpellData, res: jet(), margeSurLeNi: 0, critWound: false, duree: {}, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0 };
    toucherLesCouverts(banc.getState, banc.setState, relu(banc, 'mage'), lance, [relu(banc, 'victime')]);
    expect(relu(banc, 'mage').attackedThisRound ?? []).toEqual(marques);
  });
});

describe('Les jets de table que paie la Durée surincantée : un par +2 DR (EDOC 103 l.15)', () => {
  it.each([[false, 2, 3], [false, 4, 5], [true, 4, 3], [true, 5, 3], [true, 8, 5]] as const)('option VDM %s, %i alloués : %i jets', (vdm, alloues, jets) => {
    const banc = combat([pion('mage', 'groupe', 1), pion('cible', 'ennemis', 5)], { 'magie-vdm-incantation': vdm });
    lancer(banc, 'cible', TIRAGE as SpellData, { overcastDurationSteps: alloues });
    expect(stacks(relu(banc, 'cible'), 'extenue')).toBe(jets);
  });
  it.each([[false, 4, 4], [true, 5, 2], [true, 8, 4]] as const)('option VDM %s, %i alloués : la fenêtre en offre %i, et en garde un de moins décliné', (vdm, alloues, jets) => {
    const banc = combat([pion('mage', 'groupe', 1), pion('cible', 'ennemis', 5)], { 'magie-vdm-incantation': vdm });
    banc.setState(incantationPosee({ casterId: 'mage', targetId: 'cible', spellId: TIRAGE.id, missile: false, result: jet({ sl: drFixe(20) }), overcast: { ...SANS_SURINCANTATION, duration: alloues } } as IncantationEnCours));
    const offerts = () => { const j = fenetreDIncantation(banc.getState())!.surincantation!.jetsSurLeTableau!; return [j.choisis, j.max]; };
    expect(offerts()).toEqual([jets, jets]);
    const regler = (n: number) => banc.getState().jetRegler('cascade', 'jetsDeTable', n, idDeLIncantation(banc.getState()));
    regler(jets - 1);
    expect(offerts()).toEqual([jets - 1, jets]);
    regler(alloues + 1);
    expect(offerts()).toEqual([jets, jets]);
  });
});

describe('La Localisation que la fenêtre annonce (LDB 18 l.53, l.55)', () => {
  const chiffres = (critChoice: IncantationEnCours['critChoice']) => {
    const banc = combat([pion('mage', 'groupe', 1), pion('cible', 'ennemis', 5)]);
    const result = evaluateMissile(relu(banc, 'mage'), relu(banc, 'cible'), TRAIT as SpellData, jet({ roll: 44, isCritical: true }), undefined, 0, banc.getState().catalogue);
    banc.setState(incantationPosee({ casterId: 'mage', targetId: 'cible', spellId: TRAIT.id, missile: true, result, critChoice } as IncantationEnCours));
    const issue = fenetreDIncantation(banc.getState())!.issue;
    const coup = issue?.genre === 'touche' ? issue.coup : undefined;
    return coup && 'chiffres' in coup ? [coup.chiffres.lieu, coup.chiffres.relance] : undefined;
  };
  it('un Coup Critique tait celle du jet, que l’application remplacera ; sans lui, celle du jet tient', () => {
    expect([chiffres('critique'), chiffres('ineluctable')]).toEqual([[undefined, 'aTirer'], ['brasD', false]]);
  });
});

describe('`severiteSubie` d’un Coup Critique seul (VDM 57 l.17)', () => {
  const mods = (critique: boolean, passive: object[]) => {
    const banc = combat([pion('mage', 'groupe', 1), pion('cible', 'ennemis', 5, {
      wounds: blessuresDeBase(critique ? 60 : 1), activeEffects: [{ label: 'Porté', bonus: 0, duration: { scale: 'permanent' }, passive }] as never,
    })]);
    const cible = relu(banc, 'cible');
    if (!critique) poserLesBlessures(cible, { ...cible.wounds, current: 1 });
    const mres = evaluateMissile(relu(banc, 'mage'), cible, TRAIT_AU_CORPS as SpellData, jet({ roll: critique ? 44 : 42, isCritical: critique }), undefined, 0, banc.getState().catalogue);
    applyCast(banc.getState, banc.setState, PASSE, relu(banc, 'mage'), [cible], TRAIT_AU_CORPS as SpellData, mres, true, critique ? 'critique' : undefined);
    const vus: number[] = [];
    draineCascade(banc.getState, 40, (e) => { if (e.critSeverity) vus.push(e.table?.mod ?? 0); return 50; });
    return vus;
  };
  it.each([[true, 10], [false, 0]] as const)('Coup Critique %s : la table perd %i', (critique, retire) => {
    const nus = mods(critique, []);
    expect(nus).toHaveLength(1);
    expect(mods(critique, [{ op: 'severiteSubie', amount: -10, coupCritique: true }])).toEqual([nus[0] - retire]);
    expect(mods(critique, [{ op: 'severiteSubie', amount: -10 }])).toEqual([nus[0] - 10]);
  });
});
