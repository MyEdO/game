/**
 * LE MEILLEUR LANCER D'UN SORT (#5042, #4996, #6025) : l'IA pose, vise, focalise et pèse chaque sort par un seul calcul, lu de ses
 * effets, quels que soient sa forme et le camp qu'il sert.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { SpellData } from '../data';
import { combattantDeTest, blessuresDeBase, FICHE_DE_TEST, tombeDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { engage } from '../engine/engagement';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { MELEE, poser } from './combatDeTest.testkit';
import { buildAiInput } from './combat/vueIA';
import { decisionNotee } from './monde/ai';
import type { DecisionDeLIA } from './monde/ai/contrat';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

type Ops = Extract<SpellData['effects'], { kind: 'effet' }>['effet']['ops'];
const joue = (ops: Ops, on: 'target' | 'caster' = 'target'): SpellData['effects'] => ({ kind: 'effet', effet: { type: 'ops', on, ops } });
const PORTEE = { kind: 'distance', value: 40, unite: 'm' } as const;
const RONDS = { kind: 'rounds', value: 6 } as const;
const COUP = joue([{ op: 'wounds', amount: 6 }]);
const FORCE_BRUTE = joue([{ op: 'charMod', characteristic: 'force', mod: 40 }, { op: 'charMod', characteristic: 'capacite-de-combat', mod: 30 }]);

const TRAIT = sortDeTest('trait-de-fixture', { range: PORTEE, target: { kind: 'count', n: 1 }, effects: COUP });
const ZONE = sortDeTest('zone-de-fixture', { range: PORTEE, target: { kind: 'area', span: 'diameter', metres: 2 }, effects: COUP });
const COURONNE = sortDeTest('couronne-de-fixture', { range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 4, excludesCaster: true }, effects: COUP });
const COURONNE_ARDUE = sortDeTest('couronne-ardue-de-fixture', { cn: 14, range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 4, excludesCaster: true }, effects: COUP });
const VIGUEUR = sortDeTest('vigueur-de-fixture', { range: { kind: 'self' }, target: { kind: 'self' }, duration: RONDS, effects: joue([{ op: 'charMod', characteristic: 'force', mod: 20 }]) });
const VIGUEUR_ARDUE = sortDeTest('vigueur-ardue-de-fixture', { cn: 14, range: { kind: 'self' }, target: { kind: 'self' }, duration: RONDS, effects: FORCE_BRUTE });
const EPEE_LOURDE = { ...MELEE, uid: 'lourde', damage: { plusBF: true, flat: 9 } };
const RELEVER = sortDeTest('relever-de-fixture', { range: PORTEE, target: { kind: 'count', n: 1 }, effects: joue([{ op: 'heal', amount: 8 }, { op: 'removeCondition', id: { id: 'inconscient' }, all: true }] as Ops) });
poserLesSorts(TRAIT, ZONE, COURONNE, COURONNE_ARDUE, VIGUEUR, VIGUEUR_ARDUE, RELEVER);

const PROFIL = { 'capacite-de-combat': 40, 'capacite-de-tir': 35, force: 35, endurance: 35, initiative: 40, agilite: 35, dexterite: 40, intelligence: 60, 'force-mentale': 60, sociabilite: 40 } as const;
const MAGE: Pick<Combatant, 'skills' | 'talents'> = {
  talents: [{ talentId: 'magie-mineure', times: 1 }, { talentId: 'magie-des-arcanes', times: 1 }],
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }, { id: 'focalisation', characteristic: 'force-mentale', advances: 30 }],
};

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const pion = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number, over: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id, label: id, camp, ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}), characteristics: PROFIL, wounds: blessuresDeBase(14), weapons: [MELEE], pos: { x, y }, ...over,
});
const mage = (sorts: readonly { id: string }[], over: SurchargeDeCombattant = {}): Combatant => pion('mage', 'ennemis', 3, 5, { ...MAGE, spells: sorts.map((s) => s.id), weapons: [], ...over });
/** L'entrée de l'IA pour le mage parmi `combattants`, et sa décision. */
const entree = (...combattants: Combatant[]) => {
  poser(banc, combattants, 'mage');
  return buildAiInput(banc.getState().battle!.combatants.find((c) => c.id === 'mage')!, banc.getState);
};
const decider = (...combattants: Combatant[]): DecisionDeLIA => decisionNotee(entree(...combattants));

describe('une zone ancrée au lanceur', () => {
  it('se lance de sa case, quand elle y couvre un adversaire', () => {
    expect(decider(mage([COURONNE]), pion('h', 'groupe', 4, 5)).action).toEqual({ kind: 'incantationDeZone', spell: COURONNE.id, center: { x: 3, y: 5 } });
  });
  it('ne se lance pas quand elle n’en couvre aucun', () => {
    expect(decider(mage([COURONNE]), pion('h', 'groupe', 10, 5)).action.kind).not.toBe('incantationDeZone');
  });
});

describe('la Focalisation se pèse comme le lancer qu’elle prépare', () => {
  it('d’un renfort sur soi que nul jet ne lance', () => {
    expect(decider(mage([VIGUEUR_ARDUE], { weapons: [MELEE] }), pion('h', 'groupe', 11, 11)).action).toEqual({ kind: 'focalisation', spell: VIGUEUR_ARDUE.id });
  });
  it('d’une zone, seulement là où sa pose vaut quelque chose', () => {
    expect(decider(mage([COURONNE_ARDUE]), pion('h', 'groupe', 5, 5)).action.kind).toBe('focalisation');
    expect(decider(mage([COURONNE_ARDUE]), pion('h', 'groupe', 5, 5), pion('a1', 'ennemis', 4, 5), pion('a2', 'ennemis', 3, 6)).action.kind).not.toBe('focalisation');
  });
  it('une réserve aboutie se lance ; sans cible utile, elle attend sans qu’une autre la remplace', () => {
    const pret = mage([COURONNE_ARDUE, VIGUEUR_ARDUE], { focus: { spell: COURONNE_ARDUE.id, dr: 14 } });
    expect(decider(pret, pion('h', 'groupe', 4, 5)).action).toMatchObject({ kind: 'incantationDeZone', spell: COURONNE_ARDUE.id });
    expect(decider(pret, pion('h', 'groupe', 11, 11)).action.kind).not.toBe('focalisation');
  });
});

describe('une seule échelle', () => {
  it('le même mal sur la même cible vaut autant d’une zone que d’un trait', () => {
    const face = () => pion('h', 'groupe', 9, 5);
    const [zone, trait] = [ZONE, TRAIT].map((s) => decider(mage([s]), face()));
    expect([zone.action.kind, trait.action.kind]).toEqual(['incantationDeZone', 'incantation']);
    expect(zone.utilite).toBeCloseTo(trait.utilite);
  });
});

describe('un sort sur soi contre la frappe qu’il remplace', () => {
  const MASSE = { ...MELEE, uid: 'masse', damage: { plusBF: true, flat: 40 } };
  it.each([['seul', []], ['un colosse hors d’atteinte', [pion('loin', 'groupe', 11, 11, { weapons: [MASSE] })]]] as const)('l’adversaire au contact, %s : il frappe', (_cas, loin) => {
    const [moi, lui] = [mage([VIGUEUR], { weapons: [EPEE_LOURDE] }), pion('h', 'groupe', 4, 5)];
    engage(moi, lui);
    expect(decider(moi, lui, ...loin).action).toMatchObject({ kind: 'melee', targetId: 'h' });
  });
});

describe('un allié hors de combat', () => {
  const combat = (allie: Combatant) => decider(mage([RELEVER]), allie, pion('h', 'groupe', 11, 11)).action;
  it('est visé par le sort qui le relève', () => {
    expect(combat(tombeDeTest(pion('a', 'ennemis', 3, 7)))).toEqual({ kind: 'incantation', targetId: 'a', spell: RELEVER.id });
  });
  it('mort, il ne l’est pas', () => {
    expect(combat(pion('a', 'ennemis', 3, 7, { dead: true })).kind).not.toBe('incantation');
  });
});

describe('le Contre-sort attendu', () => {
  const chance = (adversaire: SurchargeDeCombattant) => {
    const input = entree(mage([TRAIT]), pion('h', 'groupe', 9, 5, adversaire));
    return input.spells[0].landProb(input.heroes[0]);
  };
  it('baisse la chance d’aboutir face à qui sait dissiper, d’autant qu’il s’y entend, et plus du tout après son essai du Round', () => {
    const [sansMagie, novice, maitre, essaye] = [
      chance({}), chance({ ...MAGE, characteristics: { ...PROFIL, intelligence: 20 } }), chance(MAGE), chance({ ...MAGE, dispelledThisRound: true }),
    ];
    expect(novice).toBeLessThan(sansMagie);
    expect(maitre).toBeLessThan(novice);
    expect(maitre).toBeGreaterThan(0);
    expect(essaye).toBe(sansMagie);
  });
});

describe('le dernier adversaire, à terre et Brisé', () => {
  const vaincu = (): Combatant => {
    const h = pion('h', 'groupe', 4, 5);
    for (const etat of [COND.aTerre, COND.brise]) poserLEtat(h, etat, 1, banc.getState().catalogue);
    return h;
  };
  it('se finit, plutôt qu’un sort sur soi', () => {
    const [moi, lui] = [mage([VIGUEUR], { weapons: [MELEE] }), vaincu()];
    poserLesBlessures(lui, { ...lui.wounds, current: 2 });
    engage(moi, lui);
    expect(decider(moi, lui).action).toMatchObject({ kind: 'melee', targetId: 'h' });
  });
  it('se délaisse tant qu’un autre tient debout au contact', () => {
    const [moi, lui, debout] = [mage([], { weapons: [MELEE] }), vaincu(), pion('debout', 'groupe', 3, 4)];
    engage(moi, lui);
    engage(moi, debout);
    expect(decider(moi, lui, debout).action).toMatchObject({ kind: 'melee', targetId: 'debout' });
  });
});
