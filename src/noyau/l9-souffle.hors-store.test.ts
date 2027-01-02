/**
 * Sort Souffle et Vomi bileux : LDB 47 l.505 ; LDB 51 l.17 ; LDB 46 l.104 ; LDB 85 l.302, l.320-329, l.445 ;
 * LDB 10 l.1022 ; TT 10 l.169 ; EERC 024 l.33-37. La Maleflamme est l'entrée du registre ; les autres Types, sorts, manœuvres et Traits du livre sont des fixtures de même forme,
 * posées au catalogue du banc.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { castOvercastAxes } from './combat/surincantation';
import { castSpell } from './combat/incantation';
import { resolveManeuver } from './combatManeuvers';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { setCadence } from '../engine/cadence';
import type { CastResult } from '../engine/magic';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { TestResult } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { campDuJet, entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import type { Scene } from './monde/scene';
import { PASSE } from './laissezPasser.testkit';
import { corruptionDue, draineJusquALaCorruption } from './corruptionDue.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';

const source = { book: 'livre-de-base', page: 257 };
const ops = (o: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const rien = { kind: 'sequence', etapes: [] };
const rendu = { id: 'souffle' };
/** LDB 51 l.17, à la forme de sa donnée. */
const INFECTION = {
  kind: 'si',
  condition: { kind: 'compare', subject: { who: 'target', field: 'blessuresRecues' }, op: '>', value: { who: 'target', characteristic: 'endurance', bonus: true } },
  alors: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, reussite: rien, echec: ops([{ op: 'contractDisease', disease: { id: 'septicemie-de-test' } }]) },
};
/** ZI 14 l.27, à la forme de sa donnée. */
const ENDORT = {
  kind: 'si',
  condition: { kind: 'compare', subject: { who: 'target', field: 'blessuresRecues' }, op: '>', value: 0 },
  alors: { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'difficile' }, reussite: rien, echec: rien },
};
const TYPES = [
  { id: 'endort-de-test', type: 'breath-types', label: 'Endort', source, bypass: 'all', effects: ENDORT, rendu },
  { id: 'corrosif-de-test', type: 'breath-types', label: 'Corrosif', source, endommageLEquipement: true, rendu },
  { id: 'poison-de-test', type: 'breath-types', label: 'Poison', source, bypass: 'all', etat: 'empoisonne', rendu },
  { id: 'flot-de-test', type: 'breath-types', label: 'Flot', source, types: [{ id: 'corrosif-de-test' }, { id: 'poison-de-test' }], effects: INFECTION, rendu },
  { ...entreeDe('breathTypes', 'maleflamme', catalogueDuProcessus())!, id: 'maleflamme-de-test' },
];
const sort = (id: string, breathType?: string) => ({
  id, type: 'spells', label: id, famille: 'chaos', cn: 0, desc: '', source,
  range: { kind: 'special', texte: 'Spécial' }, target: { kind: 'special', texte: 'Spécial' }, duration: { kind: 'instant' },
  effects: rien, missile: true, breathAttack: { indice: { bonusOf: 'endurance' }, range: { sum: [20, { bonusOf: 'endurance' }] } }, ...(breathType ? { breathType: { id: breathType } } : {}),
});
/** TOS 28 l.5, l'attribut d'un Domaine à la forme de sa donnée. */
const ATTRIBUT = { trigger: 'onHit', on: 'victime', flow: { kind: 'si', condition: { kind: 'all', of: [{ kind: 'woundsDealt', op: '>', value: 0 }, { kind: 'slThreshold', op: '>=', value: 3 }] }, alors: ops([{ op: 'wounds', amount: { dr: true }, ignoreTB: true, ignoreAP: true }]) } };
const SORTS = [sort('flot-de-test', 'flot-de-test'), sort('poison-de-test', 'poison-de-test'), sort('souffle-de-test'), { ...sort('souffle-a-attribut'), cn: 1, attributs: [ATTRIBUT] }, { ...sort('flot-ni6', 'flot-de-test'), cn: 6 }, { ...sort('flot-a-option', 'flot-de-test'), damageParDR: { every: 2, amount: 2, de: 'option' } }, sort('endort-de-test', 'endort-de-test'), sort('maleflamme-de-test', 'maleflamme-de-test')];
/** LDB 85 l.320, à la forme de sa donnée. */
const SOUFFLE = {
  id: 'souffle', type: 'maneuvers', label: 'Souffle', kind: 'souffle', activation: 'free', coutEnAvantage: 2, stat: 'capacite-de-tir', defense: 'esquive',
  ciblage: 'zone', range: { bonusOf: 'endurance', plus: 20 }, blast: { bonusOf: 'force' }, magic: true, source, rendu,
  effects: [{ trigger: 'onHit', on: 'victime', flow: ops([{ op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false, min: 1, parDR: { every: 1, amount: 1 } }]) }],
};
/** TT 10 l.169, à la forme de sa donnée. */
const VOMI = {
  ...SOUFFLE, id: 'vomi-de-test', label: 'Vomi bileux', coutEnAvantage: 3,
  effects: [{ trigger: 'onHit', on: 'victime', flow: ops([{ op: 'wounds', amount: { sum: [{ bonusOf: 'endurance' }, { bonusOf: 'force-mentale' }] }, ignoreTB: false, ignoreAP: false }]) }],
};
const TRAITS = [
  { id: 'vomi-de-test', type: 'traits', label: 'Vomi bileux', source, specsSource: 'breathTypes', grantsManeuvers: [{ id: 'vomi-de-test' }], attaque: true },
  { id: 'resistance-magique-de-test', type: 'traits', label: 'Résistance à la magie', source, passive: [{ op: 'incomingSpellDRMod', amount: -2 }] },
  { id: 'robuste-de-test', type: 'traits', label: 'Robuste', source, passive: [{ op: 'charMod', characteristic: 'endurance', mod: 60 }] },
];
const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
const LIVRE = {
  ...livre,
  'maladies.json': (livre['maladies.json'] ?? []).concat(MALADIES_DE_TEST),
  'breath-types.json': [...(livre['breath-types.json'] ?? []), ...TYPES] as never,
  'spells.json': [...(livre['spells.json'] ?? []), ...SORTS] as never,
  'maneuvers.json': [...(livre['maneuvers.json'] ?? []).filter((m) => m.id !== 'souffle'), SOUFFLE, VOMI] as never,
  'traits.json': [...(livre['traits.json'] ?? []), ...TRAITS] as never,
};
const CAT = catalogueDeTest(LIVRE);
/** VDM 10 l.198 */
const CAT_VDM = catalogueDeTest({ ...LIVRE, regles: { ...LIVRE.regles, 'magie-vdm-incantation': true } });

const SCENE = { id: 's', label: 'Plaine', dimensions: { w: 12, h: 3 }, layers: [{ z: 0, tiles: Array(36).fill('sol') }], entities: [], dialogues: [], triggers: [] } as unknown as Scene;

let banc: Banc;
let entrees: EntreeDuJournal[];
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); entrees = capterLesEntrees(banc); });
const get = () => banc.getState();
const relu = (id: string): Combatant => get().battle!.combatants.find((c) => c.id === id)!;
const SANS_ARMURE = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

/** Une victime : E `endurance` (BE 3 par défaut), F 30 (Souffle de 2 cases), Ag 1 sans Esquive, 40 Blessures. */
const victime = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}, endurance = 30): Combatant =>
  combattantDeTest({ id, camp, label: id, pos: { x, y: 1 }, characteristics: { endurance, force: 30, agilite: 1 }, wounds: blessuresDeBase(40), armour: SANS_ARMURE, ...over });

/** Le lanceur `kind` (E 60, FM 40, CT 100) en (0, 1) et ses victimes, en combat. */
function combat(camp: Combatant['camp'], victimes: Combatant[], over: Partial<Combatant> = {}): Combatant {
  const lanceur = combattantDeTest({
    id: 'l', camp, label: 'Lanceur', pos: { x: 0, y: 1 }, wounds: blessuresDeBase(30), armour: SANS_ARMURE,
    characteristics: { endurance: 60, 'force-mentale': 40, 'capacite-de-tir': 100 }, ...over,
  });
  const tous = [lanceur, ...victimes];
  banc.setState({
    scene: SCENE, party: tous.filter((c) => c.camp === 'groupe'), pendingLogQueue: [],
    battle: { combatants: tous, order: tous.map((c) => c.id), turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: true } as never,
  });
  banc.getState().ensemencerLeTirage(3);
  return relu('l');
}

const lance = (sl: number, niRequired?: number): CastResult => ({ cast: true, roll: 30, target: 70, sl: drFixe(sl), isCritical: false, isFumble: false, ...(niRequired !== undefined ? { niRequired } : {}) });
/** `lanceur` incante `id` sur `ancre` au DR `sl`, au NI `ni`, `degats` pas de Surincantation aux Dégâts, puis
 *  son Test de CT à l'étape `souffleDeSort`, au dé `de`, `drDOption` DR à son option. */
function incanter(lanceur: Combatant, id: string, ancre: Combatant, sl: number, ni?: number, degats = 0, de = 10, drDOption = 0): void {
  applyCast(get, banc.setState, PASSE, lanceur, [ancre], entreeDe('spells', id, get().catalogue)!, lance(sl, ni), false, undefined, { overcastDamageSteps: degats, drDOption });
  expect(avanceEtapeCascade(get, (e) => (e.kind === 'souffleDeSort' ? de : undefined))).toBe('souffleDeSort');
}
const perdues = (id: string, avant = 40) => avant - relu(id).wounds.current;

/** Les Tests de Résistance joués, ceux de la manœuvre `de` seule si elle est dite, et leur issue : au puits du journal (victime silencieuse) et au journal du combat
 *  (conséquence d'une étape de cascade). */
const testsDeResistance = (de?: string): boolean[] => [...entrees, ...get().battle!.log.map((l) => l.entree)].flatMap((entree) => {
  const sujet = entree.sorte === 'jet' ? entree.camp.sujet : undefined;
  return entree.sorte === 'jet' && sujet && 'teste' in sujet && 'skill' in sujet.teste && sujet.teste.skill?.id === 'resistance'
    && (!de || ('precision' in sujet && sujet.precision && sujet.precision.entite?.id === de)) ? [entree.reussi] : [];
});
/** Les Tests de Force Mentale joués. */
const testsDeForceMentale = (): number => [...entrees, ...get().battle!.log.map((l) => l.entree)]
  .filter((e) => e.sorte === 'jet' && 'teste' in e.camp.sujet && 'characteristic' in e.camp.sujet.teste && e.camp.sujet.teste.characteristic === 'force-mentale').length;
/** Les entrées du journal qui disent un Sort retombé sous son NI. */
const sousLeNi = (): EntreeDuJournal[] => [...entrees, ...get().battle!.log.map((l) => l.entree)]
  .filter((e) => e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'sortSousLeNi');
const infecte = (id: string, maladie = 'septicemie-de-test') => (relu(id).diseases ?? []).some((d) => d.id === maladie);

describe('Sort Souffle — Projectile magique délivré par l’attaque de Souffle (LDB 47 l.505 ; LDB 51 l.17 ; LDB 46 l.104)', () => {
  beforeEach(() => setCadence('rapide'));

  it('chaque victime subit BE + DR tel qu’elle le subit + BFM, PA ignorés, Empoisonné (LDB 85 l.302)', () => {
    const t1 = victime('t1', 'ennemis', 5, { armour: { ...SANS_ARMURE, corps: 5 } }, 90);
    const t2 = victime('t2', 'ennemis', 6, { traits: [{ id: 'resistance-magique-de-test' }] }, 90);
    incanter(combat('groupe', [t1, t2]), 'flot-de-test', relu('t1'), 4);
    expect(perdues('t1')).toBe(6 + 4 + 4 - 9);
    expect(perdues('t2')).toBe(6 + 2 + 4 - 9);
    expect(relu('t1').conditions.some((c) => c.id === 'empoisonne')).toBe(true);
  });

  it('Sort Souffle au Type du Domaine : les Dégâts du Projectile aussi', () => {
    incanter(combat('groupe', [victime('t1', 'ennemis', 5)]), 'souffle-de-test', relu('t1'), 3);
    expect(perdues('t1')).toBe(6 + 3 + 4 - 3);
  });

  /** MUTATION : `margin` du Test opposé au lieu de `marge` (`acheverLaManoeuvre`, `noyau/effetsDeManoeuvre.ts`) — rouge. */
  it.each([[4, 3], [3, 0]])('%i DR contre un NI de 1 : l’attribut du Domaine lit la marge de l’Incantation, +%i Blessures (TOS 28 l.5)', (dr, enPlus) => {
    incanter(combat('groupe', [victime('t1', 'ennemis', 5)]), 'souffle-a-attribut', relu('t1'), dr, 1);
    expect(perdues('t1')).toBe(6 + dr + 4 - 3 + enPlus);
  });

  it.each([[0, 0], [2, 2], [4, 4]])('%i DR alloués à l’option : +%i Dégâts à la touche (LDB 51 l.17)', (dr, degats) => {
    incanter(combat('groupe', [victime('t1', 'ennemis', 5)]), 'flot-a-option', relu('t1'), 4, undefined, 0, 10, dr);
    expect(perdues('t1')).toBe(6 + 4 + 4 - 3 + degats);
  });

  it('le Test de CT du lanceur, joué à l’étape, décide de la touche (LDB 85 l.318)', () => {
    incanter(combat('groupe', [victime('t1', 'ennemis', 5)]), 'souffle-de-test', relu('t1'), 3, undefined, 0, 1);
    expect(perdues('t1')).toBeGreaterThan(0);
    const agile = victime('t1', 'ennemis', 5);
    agile.characteristics.agilite = 95;
    incanter(combat('groupe', [agile]), 'souffle-de-test', relu('t1'), 3, undefined, 0, 99);
    expect(perdues('t1')).toBe(0);
  });

  it('castSpell : le Projectile d’un Sort Souffle ne touche pas par l’Incantation', () => {
    const lanceur = combat('groupe', [victime('t1', 'ennemis', 5)], {
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }],
      talents: [{ talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }],
      spells: ['flot-de-test'],
    } as Partial<Combatant>);
    castSpell(get, banc.setState, lanceur, relu('t1'), 'flot-de-test', null);
    expect(incantationEnCours(get())?.missile).toBe(false);
  });
});

describe('Flot de corruption — Infection du Sang (LDB 51 l.17 ; LDB 20 l.74-76)', () => {
  beforeEach(() => setCadence('rapide'));

  it('le Sort du catalogue : Souffle opposé au Bonus d’Endurance et au DR, PA ignorés, Poison (LDB 51 l.17)', () => {
    incanter(combat('groupe', [victime('t1', 'ennemis', 5, { armour: { ...SANS_ARMURE, corps: 5 } }, 90), victime('hors', 'ennemis', 11)]), 'flot-de-corruption', relu('t1'), 4);
    expect([perdues('t1'), (relu('t1').conditions ?? []).some((e) => e.id === 'empoisonne')]).toEqual([6 + 4 + 4 - 9, true]);
  });

  it.each([['flot-de-test', 'septicemie-de-test'], ['flot-de-corruption', 'infection-du-sang']])('%s, Blessures reçues au-delà du BE : un Test de Résistance, l’Infection sur son échec seul', (id, maladie) => {
    incanter(combat('groupe', [victime('t1', 'ennemis', 5)]), id, relu('t1'), 4);
    const tests = testsDeResistance();
    expect(tests).toHaveLength(1);
    expect(infecte('t1', maladie)).toBe(!tests[0]);
  });

  it('la cible à 2 Blessures qui en reçoit 11 teste aussi', () => {
    incanter(combat('groupe', [victime('t1', 'ennemis', 5, { wounds: blessuresDeBase(40, 2) })]), 'flot-de-test', relu('t1'), 4);
    expect(testsDeResistance('souffle')).toHaveLength(1);
    draineCascade(get);
  });

  it('Blessures reçues au plus le BE effectif : aucun Test', () => {
    incanter(combat('groupe', [victime('t1', 'ennemis', 5, { liveTraits: [{ id: 'robuste-de-test' }] })]), 'flot-de-test', relu('t1'), 4);
    expect(perdues('t1')).toBe(14 - 9);
    expect(testsDeResistance()).toEqual([]);
  });
});

describe('Projectile d’un Sort Souffle sur un héros — étape de défense (LDB 85 l.320 ; LDB 46 l.104)', () => {
  it('le héros touché subit les Dégâts du Projectile au DR qu’il en subit, comme une victime silencieuse', () => {
    const h = victime('h', 'groupe', 5, { traits: [{ id: 'resistance-magique-de-test' }] });
    incanter(combat('ennemis', [h]), 'poison-de-test', relu('h'), 4);
    expect(get().pendingCascade?.participants.map((p) => p.kind)).toEqual(['souffleDeSort', 'defenseDeManoeuvre']);
    draineCascade(get);
    expect(perdues('h')).toBe(6 + 2 + 4 - 3);
  });
});

describe('Vomi bileux du Troll de bile (TT 10 l.169 ; LDB 85 l.445 ; LDB 51 l.17)', () => {
  beforeEach(() => setCadence('rapide'));
  /** Jet d'attaquant que la victime à Ag 1 ne bat pas. */
  const jet: TestResult = { roll: 10, target: 70, success: verdictFixe(true), sl: drFixe(6), isDouble: false };

  it('3 Avantages, Test à Difficulté Intermédiaire, Dégâts BE + BFM sans DR, Infection au Type', () => {
    const troll = combat('ennemis', [victime('h', 'groupe', 5)], { traits: [{ id: 'vomi-de-test', arg: 'flot-de-test' }] });
    const a = attaqueDeCle(troll.traits!, 'vomi-de-test', CAT)!;
    expect(a.avantage).toBe(3);
    expect(a.def.difficulty, 'à défaut, Intermédiaire').toBeUndefined();
    resolveManeuver(get, banc.setState, PASSE, troll, a.def, a.indice, jet, 0, relu('h'));
    expect(draineCascade(get)).toEqual(['defenseDeManoeuvre']);
    expect(perdues('h')).toBe(6 + 4 - 3);
    const tests = testsDeResistance();
    expect(tests).toHaveLength(1);
    expect(infecte('h')).toBe(!tests[0]);
  });
});

describe('la défense d’une victime silencieuse se dit par l’opposition, qu’elle résiste ou non (LDB 12 l.160 ; LDB 85 l.320)', () => {
  beforeEach(() => setCadence('rapide'));
  afterEach(() => seedBattleRng(1));

  /** Le Vomi d'un héros sur l'ennemi `t1` qui esquive au d100 1, au jet d'attaquant `atk` : le journal du combat. */
  function vomir(atk: TestResult) {
    const troll = combat('groupe', [victime('t1', 'ennemis', 5)], { traits: [{ id: 'vomi-de-test', arg: 'flot-de-test' }] });
    const a = attaqueDeCle(troll.traits!, 'vomi-de-test', CAT)!;
    poserBattleRng(deDeLaPartie(desEnSuite([1], { ensuite: 50 })));
    resolveManeuver(get, banc.setState, PASSE, troll, a.def, a.indice, atk, 0, relu('t1'));
    const [, ...suite] = get().battle!.log.map((l) => l.entree);
    const opposition = (vainqueur: string) => ({
      sorte: 'opposition', attaquant: campDuJet(nomDe(troll), { libelle: dataLabel(a.def.label) }, atk),
      defenseur: expect.objectContaining({ nom: 't1', roll: 1, sujet: expect.objectContaining({ difficulte: 'intermediaire' }) }), vainqueur,
    });
    return { suite, opposition };
  }

  it('l’ennemi résiste : EXACTEMENT l’opposition, sans ligne', () => {
    const { suite, opposition } = vomir({ roll: 99, target: 10, success: verdictFixe(false), sl: drFixe(-9), isDouble: false });
    expect(suite).toEqual([opposition('defenseur')]);
  });

  it('l’attaquant l’emporte : la même opposition, puis les effets', () => {
    const { suite, opposition } = vomir({ roll: 10, target: 70, success: verdictFixe(true), sl: drFixe(6), isDouble: false });
    expect(suite[0]).toEqual(opposition('attaquant'));
    expect(suite.slice(1).filter((e) => e.sorte === 'opposition')).toEqual([]);
    expect(suite.slice(1).some((e) => e.sorte === 'fait' && e.fait.cible === 't1'), 'les effets se disent au journal').toBe(true);
    expect(perdues('t1'), 'les Dégâts du Vomi appliqués').toBeGreaterThan(0);
  });
});

describe('Projectile d’un Sort Souffle sous son NI (LDB 46 l.24 ; LDB 85 l.302)', () => {
  beforeEach(() => setCadence('rapide'));

  it('une victime dont la Résistance à la magie porte le DR sous le NI n’est pas affectée, les autres le sont', () => {
    const t1 = victime('t1', 'ennemis', 5, {}, 90);
    const t2 = victime('t2', 'ennemis', 6, { traits: [{ id: 'resistance-magique-de-test' }] }, 90);
    incanter(combat('groupe', [t1, t2]), 'flot-ni6', relu('t1'), 6, 6);
    expect(perdues('t1')).toBe(6 + 6 + 4 - 9);
    expect(perdues('t2')).toBe(0);
    expect(relu('t2').conditions.some((c) => c.id === 'empoisonne')).toBe(false);
    expect(sousLeNi()).toEqual([entreeDeSansObjet(nomDe(relu('t2')), { motif: 'sortSousLeNi', sort: 'flot-ni6', dr: 4, ni: 6 })]);
  });

  it('un héros hors du NI ne défend pas : aucune étape de défense, aucune Blessure', () => {
    const h = victime('h', 'groupe', 5, { traits: [{ id: 'resistance-magique-de-test' }] });
    incanter(combat('ennemis', [h]), 'flot-ni6', relu('h'), 6, 6);
    expect(get().pendingCascade).toBeFalsy();
    expect(perdues('h')).toBe(0);
    expect(sousLeNi()).toEqual([entreeDeSansObjet(nomDe(relu('h')), { motif: 'sortSousLeNi', sort: 'flot-ni6', dr: 4, ni: 6 })]);
  });
});

describe('Projectile d’un Sort Souffle sous `magie-vdm-incantation` (VDM 10 l.198 ; VDM 10 l.68)', () => {
  beforeEach(() => setCadence('rapide'));

  it('la Surincantation ouvre l’axe Dégâts au Sort Souffle', () => {
    expect(castOvercastAxes({}, entreeDe('spells', 'flot-de-test', CAT_VDM)!, CAT_VDM)).toContain('damage');
  });

  it('les pas alloués aux Dégâts s’ajoutent aux Dégâts de chaque victime', () => {
    const lanceur = combat('groupe', [victime('t1', 'ennemis', 5)]);
    banc.setState({ catalogue: CAT_VDM } as never);
    incanter(lanceur, 'souffle-de-test', relu('t1'), 4, undefined, 3);
    expect(perdues('t1')).toBe(6 + 3 + 4 - 3);
  });
});

describe('Type de Souffle à effet sur toute cible blessée (ZI 14 l.27)', () => {
  beforeEach(() => setCadence('rapide'));

  it('une cible sans Blessures restantes que le Souffle blesse teste', () => {
    const h = victime('h', 'groupe', 5, { wounds: blessuresDeBase(40, 0), conditions: [{ id: 'surpris', value: 1 }] });
    incanter(combat('ennemis', [h]), 'endort-de-test', relu('h'), 4);
    draineCascade(get);
    expect(testsDeForceMentale()).toBe(1);
  });
});

describe('Maleflamme : le Test de Résistance décide des Dégâts (EERC 024 l.33-37)', () => {
  /** Jet d'attaquant que la victime à Ag 1 ne bat pas. */
  const jet: TestResult = { roll: 10, target: 70, success: verdictFixe(true), sl: drFixe(6), isDouble: false };
  /** Les deux voies du Souffle et les Blessures qu'il inflige à E 30 sans armure : le Trait, le Sort Souffle. */
  const VOIES: [string, number, (lanceur: Combatant, cible: string) => unknown][] = [
    ['Trait', 6 + 4 - 3, (lanceur, cible) => {
      const a = attaqueDeCle(lanceur.traits!, 'vomi-de-test', CAT)!;
      return resolveManeuver(get, banc.setState, PASSE, lanceur, a.def, a.indice, jet, 0, relu(cible));
    }],
    ['Sort', 6 + 4 + 4 - 3, (lanceur, cible) => incanter(lanceur, 'maleflamme-de-test', relu(cible), 4)],
  ];
  const SOUFFLEUR: Partial<Combatant> = { traits: [{ id: 'vomi-de-test', arg: 'maleflamme-de-test' }] };
  const etats = (id: string) => relu(id).conditions.map((c) => c.id);
  const regeneration = (id: string) => (relu(id).activeEffects ?? []).find((e) => e.grantedTrait?.id === 'regeneration');


  describe.each(VOIES)('%s', (_voie, degats, souffler) => {
    /** Le Souffle sur un ennemi sans siège, à la première graine où son Test a l'issue `reussi`. */
    function surUnEnnemi(reussi: boolean): void {
      for (let graine = 1; graine <= 50; graine++) {
        entrees.length = 0;
        const lanceur = combat('groupe', [victime('v', 'ennemis', 5, { followsCharacterRules: true })], SOUFFLEUR);
        get().ensemencerLeTirage(graine);
        souffler(lanceur, 'v');
        draineCascade(get);
        if (testsDeResistance()[0] === reussi) return;
      }
      throw new Error('aucune graine à cette issue');
    }
    const issue = (reussi: boolean) => {
      expect(perdues('v')).toBe(reussi ? 0 : degats);
      expect(etats('v').includes('en-flammes')).toBe(!reussi);
      const duree = regeneration('v')?.duration;
      expect(duree?.scale === 'rounds' && duree.left >= 1 && duree.left <= 10).toBe(reussi);
    };

    it.each([true, false])('victime sans siège, Test réussi = %s : l’issue, puis le Test d’exposition', (reussi) => {
      setCadence('rapide');
      surUnEnnemi(reussi);
      issue(reussi);
      expect(testsDeResistance()).toHaveLength(2);
    });

    it.each([true, false])('héros tenu par un humain, Test réussi = %s : l’issue, puis la fenêtre d’exposition Modérée', (reussi) => {
      setCadence('manuel');
      souffler(combat('ennemis', [victime('v', 'groupe', 5)], SOUFFLEUR), 'v');
      draineJusquALaCorruption(get, (e) => (e.kind === 'testDeclenche' ? (reussi ? 1 : 99) : undefined));
      issue(reussi);
      expect(corruptionDue(get())).toMatchObject({ heroId: 'v', niveau: 'moderee' });
      draineCascade(get);
    });
  });
});
