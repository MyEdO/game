/**
 * Le Mouvement du tour à l'allure de la fiche `mouvement`, la Course à pied et montée, la Fuite, le tir en bougeant,
 * l'escalade et la poussée d'un engin, aux deux cœurs, sur des fiches de fixture.
 * CRB 035 l.7-57 ; CRB 036 l.161, l.239 ; CRB 032 l.13 ; CRB 115 l.37, l.284 ; LDB 15 l.12-68 ; #6790
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { poserLEtat } from '../engine/poseDesEtats';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste } from '../engine/items/postes';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../engine/types';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { attackEnv } from './combat/environnement';
import { completeFlee } from './combat/finDeCombat';
import { computeMoveReach, computeRunReach } from './combat/deplacement';
import { heldGroundStanceBlock } from './combat/defense';
import { runEnemyAI } from './combat/tourDeLIA';
import { type Scene } from './monde/scene';
import { budgetDuTourDeCourse, metresDeFuite, metresDuMouvement, mountMovement, mountUp, movementRemaining, refusDuMouvement } from './mount';
import { refusDeCharge, refusDeCourse } from './refusDuTour';
import { emptyScene } from './monde/sceneNeuve';

const COEURS = ['4e', '5e'] as const satisfies readonly Coeur[];
const QUAND_5E = { when: { coeur: '5e' }, source: sourceDuCoeur('5e') } as const;
const FOULEE = 'foulee-de-fixture';
const BOND = 'bond-de-fixture';
const RAMPANT = 'rampant-de-fixture';
const trait = (id: string, capabilities: object) => ({ id, type: 'traits', label: id, desc: '', source: sourceDuCoeur('4e'), capabilities });
const rangee = (champs: object) => [{ id: 'tir-en-mouvement', label: 'Tir mobile', famille: 'circonstance', ...champs }];
/** Des fiches de fixture, de forme libre. */
const fiches = (...f: ({ id: string } & Record<string, unknown>)[]) => f;
const LIVRE = {
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', fiches(
    { id: 'mouvement', type: 'regles', label: 'Mouvement de fixture', desc: '', source: sourceDuCoeur('4e'), metresParPoint: { marche: 2, course: 4 }, variants: [{ ...QUAND_5E, allure: 'course' }] },
    { id: 'tir-en-mouvement', type: 'regles', label: 'Tir mobile de fixture', desc: '', source: sourceDuCoeur('4e'), rangees: rangee({ value: -10 }),
      variants: [{ ...QUAND_5E, rangees: rangee({ dr: -1 }), avantLeTir: true }] },
  )),
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'actions', fiches(
    { id: 'course', type: 'actions', label: 'Course de fixture', icon: 'voyage/a-pied', surface: 'action', gate: 'course-possible', run: 'armerLIntention', intent: 'portee-course',
      coutAction: 'action', rule: { id: 'course', type: 'regle' }, source: sourceDuCoeur('4e'), rendu: { id: 'course' }, variants: [{ ...QUAND_5E, coutDuCavalier: 'gratuit' }] },
  )),
  'traits.json': [...(BIBLIOTHEQUE['traits.json'] as readonly unknown[]), trait(FOULEE, { stride: true }), trait(BOND, { leap: true }), trait(RAMPANT, { noRun: true })],
};
const CATALOGUES: Record<Coeur, Catalogue> = { '4e': composer(LIVRE, { regles: {} }), '5e': composer(LIVRE, JEU_DE_TEST_5E.composition) };

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 100, qualities: [] } as unknown as Weapon;
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const C = (camp: 'groupe' | 'ennemis', id: string, x: number, over: object = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos: { x, y: 10 }, movement: 4, characteristics: CHARS,
  weapons: [EPEE], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(20), advantage: elanFixe(0), engagedWith: [], psychState: [], ...over,
}) as unknown as Combatant);
const traits = (...ids: string[]) => ({ traits: ids.map((id) => ({ id })) });

interface Champ { banc: Banc; cat: Catalogue; b: () => NonNullable<ReturnType<Banc['getState']>['battle']>; ici: (id: string) => Combatant }
/** Un combat ouvert au cœur `coeur`, au tour du premier de `combattants`, à 2 m par case. */
function champ(coeur: Coeur, combattants: Combatant[], scene: Scene = emptyScene('champ', 60, 21)): Champ {
  const cat = CATALOGUES[coeur];
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ mode: 'battle', scene, party: [], pendingCascade: null,
    battle: { combatants: combattants, order: combattants.filter((c) => !c.riderId).map((c) => c.id), turn: 0, round: 1, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map(), acted: false, movementUsed: 0, movedPreAction: false } as never });
  seedBattleRng(3);
  const b = () => banc.getState().battle!;
  return { banc, cat, b, ici: (id) => b().combatants.find((c) => c.id === id)! };
}
const marcher = ({ banc }: Champ, x: number): void => banc.getState().cliquerLaCase({ x, y: 10 }, undefined, { confirm: true });
/** Court jusqu'à la colonne `x` par le geste du joueur ; rend le DR du Test, `null` si rien ne s'est ouvert. */
function courir({ banc }: Champ, x: number): number | null {
  banc.getState().armerLIntention('course');
  banc.getState().cliquerLaCase({ x, y: 10 }, undefined, { confirm: true });
  const etape = () => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'course');
  const id = etape()?.id;
  if (!id) return null;
  banc.getState().jetLancer('cascade', id);
  const dr = etape()!.result!.sl;
  banc.getState().jetValider('cascade');
  return dr;
}
/** Un cavalier `h` (M4) sur un cheval M8, un ennemi au loin. */
function enSelle(coeur: Coeur, over: object = {}, monture: object = {}): Champ {
  const h = C('groupe', 'h', 5, over);
  const cheval = C('groupe', 'cheval', 5, { movement: 8, mountable: true, ...monture });
  mountUp(h, cheval, []);
  return champ(coeur, [h, cheval, C('ennemis', 'e', 58)]);
}

describe('Le Mouvement du tour : Marche 2·M, ou Course 4·M sous `allure` (LDB 15 l.12 ; CRB 035 l.7-25)', () => {
  it.each([
    ['M4', {}, 8, 16], ['M4 à Foulée', traits(FOULEE), 8, 24], ['M4 à Bond', traits(BOND), 8, 16], ['M4 Rampant', traits(RAMPANT), 8, 8],
  ] as const)('%s', (_nom, over, m4e, m5e) => {
    for (const [coeur, metres] of [['4e', m4e], ['5e', m5e]] as const) {
      const c = champ(coeur, [C('groupe', 'h', 5, over)]);
      expect(metresDuMouvement(c.b(), c.ici('h'), c.cat), coeur).toBe(metres);
      expect(mountMovement(c.b(), c.ici('h'), 2, c.cat), coeur).toBe(metres / 2);
    }
  });

  it('À Terre : la moitié de la Marche aux deux cœurs', () => {
    for (const coeur of COEURS) {
      const c = champ(coeur, [C('groupe', 'h', 5)]);
      poserLEtat(c.ici('h'), 'a-terre', 1, c.cat);
      expect(metresDuMouvement(c.b(), c.ici('h'), c.cat), coeur).toBe(4);
    }
  });

  it('le cavalier d’un cheval M8 à Foulée : 48 m au 5e, 16 m au 4e', () => {
    for (const [coeur, metres] of [['4e', 16], ['5e', 48]] as const) {
      const c = enSelle(coeur, {}, traits(FOULEE));
      expect(metresDuMouvement(c.b(), c.ici('h'), c.cat), coeur).toBe(metres);
    }
  });

  it('le geste suit l’aperçu : 7 cases se marchent au 5e, pas au 4e', () => {
    for (const [coeur, arrivee] of [['4e', 5], ['5e', 12]] as const) {
      const c = champ(coeur, [C('groupe', 'h', 5), C('ennemis', 'e', 58)]);
      marcher(c, 12);
      expect(c.ici('h').pos!.x, coeur).toBe(arrivee);
    }
  });
});

describe('La Course et la Fuite (LDB 15 l.41, l.68 ; CRB 035 l.37, l.55)', () => {
  it.each([
    ['M4, DR -2', {}, -2, 11, 15], ['M4, DR très négatif : le Mouvement', {}, -90, 4, 8],
    ['Foulée', traits(FOULEE), 0, 16, 24], ['Bond', traits(BOND), 0, 20, 24],
  ] as const)('budget du Tour de Course, %s', (_nom, over, dr, c4e, c5e) => {
    for (const [coeur, cases] of [['4e', c4e], ['5e', c5e]] as const) {
      const c = champ(coeur, [C('groupe', 'h', 5, over)]);
      expect(budgetDuTourDeCourse(c.b(), c.ici('h'), dr, 2, c.cat), coeur).toBe(cases);
    }
  });

  it.each([
    ['M4', {}, 16, 16], ['Foulée', traits(FOULEE), 24, 24], ['Bond', traits(BOND), 32, 16], ['Rampant', traits(RAMPANT), 16, 8],
  ] as const)('mètres de la Fuite, %s', (_nom, over, m4e, m5e) => {
    for (const [coeur, metres] of [['4e', m4e], ['5e', m5e]] as const) {
      const c = champ(coeur, [C('groupe', 'h', 5, over)]);
      expect(metresDeFuite(c.b(), c.ici('h'), c.cat), coeur).toBe(metres);
    }
  });

  it('la zone de Fuite porte la distance de Fuite, Foulée comprise', () => {
    for (const coeur of COEURS) {
      const c = champ(coeur, [C('groupe', 'h', 5, { ...traits(FOULEE), engagedWith: ['e'] }), C('ennemis', 'e', 4, { engagedWith: ['h'] })]);
      completeFlee(c.banc.getState, c.banc.setState as never, 'h', 'e', 0);
      expect(Math.max(...c.b().reachable.values()), coeur).toBe(12);
    }
  });

  it('une fois quelques cases fuies, le reste du Mouvement du tour s’ouvre dans toute direction', () => {
    for (const [coeur, reste] of [['4e', 1], ['5e', 5]] as const) {
      const c = champ(coeur, [C('groupe', 'h', 15, { engagedWith: ['e'] }), C('ennemis', 'e', 14, { engagedWith: ['h'] })]);
      completeFlee(c.banc.getState, c.banc.setState as never, 'h', 'e', 0);
      marcher(c, 18);
      expect(c.ici('h').pos!.x, coeur).toBe(18);
      expect(movementRemaining(c.b(), c.ici('h'), 2, c.cat), coeur).toBe(reste);
      expect(computeMoveReach(c.banc.getState as never).has('17,10'), coeur).toBe(true);
    }
  });
});

describe('La Course montée (CRB 036 l.239 ; LDB 15 l.41)', () => {
  it('5e : elle verse sa distance à part, sans l’Action ni le Mouvement, et le Test jeté ne s’annule pas', () => {
    const c = enSelle('5e');
    const zone = Math.max(...computeRunReach(c.banc.getState as never).values());
    expect(zone, 'l’aperçu : Mouvement 16 cases et Course 16 cases').toBe(32);
    const dr = courir(c, 23)!;
    const total = Math.floor((32 + dr) / 2);
    const cases = Math.min(18, total + 16);
    expect(c.ici('h').pos!.x).toBe(5 + cases);
    expect(c.b()).toMatchObject({ acted: false, movementUsed: Math.max(0, cases - total), movedPreAction: true, moveSnapshot: null });
    expect(c.b().reserveDeMouvement).toEqual({ corps: 'cheval', total, reste: Math.max(0, total - cases) });
    c.banc.getState().annulerLeDeplacement();
    expect(c.ici('h').pos!.x, 'rien ne s’annule').toBe(5 + cases);
    expect(refusDeCourse(c.banc.getState().scene, c.b(), c.ici('h'), c.cat), 'une seule par Tour').toEqual({ motif: 'courseDejaCourue' });
    expect(courir(c, 25)).toBeNull();
  });

  it('5e : une Course dans sa réserve laisse le Mouvement intact, donc la Charge ouverte', () => {
    const AGILE = { characteristics: { ...CHARS, agilite: 95 } };
    const c = enSelle('5e', AGILE);
    expect(courir(c, 22), 'témoin : le DR porte la réserve à 17 cases').toBeGreaterThanOrEqual(2);
    expect(c.b(), 'témoin').toMatchObject({ movementUsed: 0, movedPreAction: true });
    expect(refusDeCharge(c.banc.getState().scene, c.b(), c.ici('h'), c.cat)).toBeNull();
    expect(refusDuMouvement({ ...c.b(), acted: true }, c.ici('h'), 2, c.cat), 'la Course n’entame pas le Mouvement du Tour').toBeNull();
    const { reste } = c.b().reserveDeMouvement!;
    expect(movementRemaining({ ...c.b(), acted: true }, c.ici('h'), 2, c.cat), 'le Mouvement et la réserve, l’Action prise').toBe(16 + reste);
    const loin = enSelle('5e', AGILE);
    courir(loin, 36);
    expect(loin.b().movementUsed).toBeGreaterThan(0);
    expect(refusDeCharge(loin.banc.getState().scene, loin.b(), loin.ici('h'), loin.cat)).toEqual({ motif: 'movementStarted' });
  });

  it('5e : Mouvement, Action, puis Course montée ; la réserve seule se dépense', () => {
    const c = enSelle('5e');
    marcher(c, 8);
    c.banc.getState().prendreLaDefensive();
    expect(c.b(), 'témoin').toMatchObject({ acted: true, movedPreAction: true, movementUsed: 3 });
    expect(refusDuMouvement(c.b(), c.ici('h'), 2, c.cat), 'le Mouvement est clos').toBe('mouvementEntrelace');
    expect(Math.max(...computeRunReach(c.banc.getState as never).values()), 'l’aperçu : la Course seule').toBe(16);
    const dr = courir(c, 12)!;
    const total = Math.floor((32 + dr) / 2);
    expect(c.ici('h').pos!.x).toBe(12);
    expect(c.b()).toMatchObject({ acted: true, movementUsed: 3 });
    expect(movementRemaining(c.b(), c.ici('h'), 2, c.cat)).toBe(total - 4);
  });

  it.each([
    ['au 4e en selle', () => enSelle('4e')],
    ['au 5e à pied', () => champ('5e', [C('groupe', 'h', 5), C('ennemis', 'e', 58)])],
  ] as const)('%s, la Course prend l’Action et ne verse rien', (_, ouvrir) => {
    const c = ouvrir();
    expect(courir(c, 15)).not.toBeNull();
    expect(c.b().acted).toBe(true);
    expect(c.b().reserveDeMouvement).toBeFalsy();
    expect(refusDeCourse(c.banc.getState().scene, c.b(), c.ici('h'), c.cat)).toEqual({ motif: 'actionSpent' });
  });

  it('la réserve est au corps qui a couru, et s’éteint au tour suivant', () => {
    const c = enSelle('5e');
    c.banc.setState({ battle: { ...c.b(), reserveDeMouvement: { corps: 'cheval', total: 10, reste: 10 } } });
    expect(movementRemaining(c.b(), c.ici('h'), 2, c.cat)).toBe(26);
    const aPied = { ...c.ici('h'), mountId: undefined };
    expect(movementRemaining(c.b(), aPied, 2, c.cat)).toBe(8);
    c.banc.getState().terminerLeTour();
    c.banc.getState().terminerLeTour();
    expect(c.b().reserveDeMouvement).toBeFalsy();
  });
});

describe('Le tir en bougeant (LDB 14 l.70 ; CRB 036 l.161)', () => {
  const ligne = (c: Champ, id = 'h') => attackEnv(c.banc.getState as never, c.ici(id), c.ici('e'), ARC).env.find((l) => l.ref?.id === 'tir-en-mouvement');
  const tireur = (coeur: Coeur) => champ(coeur, [C('groupe', 'h', 5, { weapons: [ARC] }), C('ennemis', 'e', 30)]);

  it('Mouvement encore à faire : rien au 5e, le malus du héros mobile au 4e ; après lui, le malus aux deux cœurs', () => {
    for (const [coeur, avant, apres] of [['4e', { value: -10 }, { value: -10 }], ['5e', undefined, { dr: -1 }]] as const) {
      const c = tireur(coeur);
      if (avant) expect(ligne(c), coeur).toMatchObject(avant);
      else expect(ligne(c), coeur).toBeUndefined();
      marcher(c, 7);
      expect(ligne(c), coeur).toMatchObject(apres);
    }
  });

  it('5e : tirer d’abord, bouger ensuite ne gêne pas le tir', () => {
    const c = tireur('5e');
    c.banc.setState({ battle: { ...c.b(), acted: true } });
    marcher(c, 7);
    expect(c.b(), 'témoin : le Mouvement suit l’Action').toMatchObject({ movementUsed: 2, movedPreAction: false });
    expect(ligne(c)).toBeUndefined();
  });

  it('la posture du tir immobile : sans objet au 5e, armable au 4e', () => {
    expect(heldGroundStanceBlock(tireur('5e').b(), C('groupe', 'h', 5, { weapons: [ARC] }), 2, ARC, CATALOGUES['5e'])).toEqual({ motif: 'stanceSansObjet' });
    expect(heldGroundStanceBlock(tireur('4e').b(), C('groupe', 'h', 5, { weapons: [ARC] }), 2, ARC, CATALOGUES['4e'])).toBeNull();
  });

  it('pousser un engin est un déplacement d’avant le tir : -1 DR au 5e ; le Mouvement est clos par l’Action aux deux cœurs', () => {
    for (const coeur of COEURS) {
      const poste = { ...hydratePoste({ engin: { id: 'belier-ade2' } }, idsDeTest('it')), crewIds: ['h', 's1', 's2'] };
      const c = champ(coeur, [
        C('groupe', 'h', 5, { mannedPoste: poste, weapons: [ARC] }),
        combattantDeTest({ id: 'engin', label: 'Bélier', camp: 'ennemis', pos: { x: 5, y: 9 }, conditions: [], weapons: [], inert: true, wounds: blessuresDeBase(0), advantage: elanFixe(0), postes: [poste] }),
        C('groupe', 's1', 6), C('groupe', 's2', 4), C('ennemis', 'e', 30),
      ]);
      c.banc.getState().pousserLEngin();
      const [cle] = [...c.b().reachable.keys()].filter((k) => k !== '5,10');
      const [x, y] = cle.split(',').map(Number);
      c.banc.getState().cliquerLaCase({ x, y });
      expect(c.ici('h').pos, 'témoin : poussé').toEqual({ x, y });
      expect(c.b().movedPreAction, coeur).toBe(true);
      expect(ligne(c), coeur).toMatchObject(coeur === '5e' ? { dr: -1 } : { value: -10 });
      expect(refusDuMouvement({ ...c.b(), acted: true }, c.ici('h'), 2, c.cat), coeur).toBe('mouvementEntrelace');
    }
  });
});

describe('L’escalade à la moitié de la Marche (LDB 15 l.55 ; CRB 032 l.13)', () => {
  /** Une échelle au nord de (2,1), `metres` de haut. */
  function echelle(metres: number): Scene {
    const s = emptyScene('falaise', 4, 4);
    s.layers[0].height = Array.from({ length: 16 }, (_, i) => (i === 2 ? metres : 0));
    s.walls = [{ x: 2, y: 1, side: 'N', climb: { kind: 'ladder' } }];
    return s;
  }
  const grimper = (coeur: Coeur, metres: number): Champ => {
    const c = champ(coeur, [C('groupe', 'h', 2, { pos: { x: 2, y: 1 } })], echelle(metres));
    c.banc.getState().franchirLArete({ x: 2, y: 0 }, 'escalade');
    return c;
  };

  it('M4 gravit 4 m de tout son Mouvement aux deux cœurs ; à 5 m, il reste un mètre à gravir', () => {
    for (const coeur of COEURS) {
      const c = grimper(coeur, 4);
      expect(c.ici('h').pos, coeur).toMatchObject({ x: 2, y: 0 });
      expect(movementRemaining(c.b(), c.ici('h'), 2, c.cat), coeur).toBe(0);
      const trop = grimper(coeur, 5);
      expect(trop.ici('h').pos, coeur).toMatchObject({ x: 2, y: 1 });
      expect(trop.ici('h').escalade, coeur).toMatchObject({ arrivee: { x: 2, y: 0 }, gravis: 4 });
    }
  });
});

describe('L’IA au 5e (CRB 035 l.41)', () => {
  /** Le tour de l'ennemi `e` face au héros à `ecart` cases : ses gestes au journal, et l'écart à la fin. */
  function tour(coeur: Coeur, ecart: number, over: object = {}) {
    const c = champ(coeur, [C('ennemis', 'e', 5, over), C('groupe', 'h', 5 + ecart, { aiControlled: true, ...(over && 'engagedWith' in over ? { engagedWith: ['e'] } : {}) })]);
    runEnemyAI(c.banc.getState as never, c.banc.setState as never, 'e');
    c.banc.jusquA((s) => s.battle!.turn !== 0);
    const de = c.b().log.filter((l) => l.actorId === 'e');
    return { charge: de.filter((l) => l.kind === 'charge').length, attaque: de.some((l) => l.kind === 'attaque'), court: de.some((l) => l.entree.sorte === 'geste' && l.entree.geste.verbe === 'courir') };
  }

  it('la Charge atteint la même cible aux deux cœurs, bien que le Mouvement y suffise au 5e ; au-delà la Course', () => {
    for (const coeur of COEURS) {
      expect(tour(coeur, 7), coeur).toMatchObject({ charge: 1, attaque: true, court: false });
      expect(tour(coeur, 25), coeur).toMatchObject({ charge: 0, attaque: false, court: true });
    }
  });

  it('au contact, Engagée : elle frappe sans Charge', () => {
    for (const coeur of COEURS) expect(tour(coeur, 1, { engagedWith: ['h'] }), coeur).toMatchObject({ charge: 0, attaque: true, court: false });
  });

  /** Le tour de l'ennemi `e`, monté sur un cheval M4 ou à pied, à 13 cases du héros : hors de la Charge, à portée de Course. */
  function approche(coeur: Coeur, monte: boolean, over: object = {}) {
    const e = C('ennemis', 'e', 5, over);
    const cheval = C('ennemis', 'cheval', monte ? 5 : 1, { movement: 4, mountable: true });
    if (monte) mountUp(e, cheval, []);
    const c = champ(coeur, [e, cheval, C('groupe', 'h', 18, { aiControlled: true })]);
    runEnemyAI(c.banc.getState as never, c.banc.setState as never, 'e');
    c.banc.jusquA((s) => s.battle!.turn !== 0);
    const de = c.b().log.filter((l) => l.actorId === 'e');
    return { court: de.some((l) => l.entree.sorte === 'geste' && l.entree.geste.verbe === 'courir'), attaque: de.some((l) => l.kind === 'attaque'), frenesie: de.some((l) => l.entite?.id === 'frenesie') };
  }

  it('la Course montée ne prend pas l’Action au 5e : le cavalier frappe à son terme ; au 4e et à pied, non', () => {
    expect(approche('5e', true)).toMatchObject({ court: true, attaque: true });
    expect(approche('4e', true)).toMatchObject({ court: true, attaque: false });
    expect(approche('5e', false)).toMatchObject({ court: true, attaque: false });
  });

  it('l’IA compte la frappe qui suit sa Course gratuite : elle ne la troque pas contre une Frénésie improbable (LDB 21 l.31)', () => {
    const over = { traits: [{ id: 'frenesie' }], characteristics: { ...CHARS, 'force-mentale': 5 } };
    expect(approche('5e', true, over)).toMatchObject({ frenesie: false, attaque: true });
  });
});
