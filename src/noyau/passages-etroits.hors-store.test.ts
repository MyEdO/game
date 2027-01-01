/**
 * Les passages étroits du combat (`terrains.json › passage` → `regles.json › passage`), par la production : le déplacement
 * (`moveEnv`), les passifs projetés à chaque écriture, les gestes `seMettreATerre` et `seRelever`, l'attaque, la défense, la
 * Maladresse et l'IA. LSS 38 l.13-27
 */
import { describe, it, expect } from 'vitest';
import { applyAttackResult } from './combat/toucheDuCoup';
import { runEnemyAI } from './combat/tourDeLIA';
import { attackEnv } from './combat/environnement';
import { contexteEnMelee } from './combat/choixDeDefense';
import { resolveAttack } from './combat/resolution';
import { defenseDeMelee } from './combatManeuvers';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import type { Scene } from './monde/scene';
import { moveEnv } from './monde/combatGeometry';
import { reachable } from './monde/path';
import { terrainDeTest } from './monde/sceneCatalogue.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { applyZeroWounds, hasCondition } from '../engine/conditions';
import { poserLEtat, raisonVerrouEtat, retirerLEtat } from '../engine/poseDesEtats';
import { testStatePenalty } from '../engine/porteeDUnTest';
import { effectiveMovement } from '../engine/encumbrance';
import { attackModifiers } from '../engine/modificateursDAttaque';
import type { Combatant, Weapon } from '../engine/types';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const source = { book: 'livre-de-base', page: 1 };
const A_TERRE = 'a-terre';
const sousRegle = (id: string) => ({ id: id as EntreeDuDataset<'regles'>['id'] });
/** Une règle à `boyau` (la Moyenne rampe, la Grande n'entre pas) et une à `galerie` (la Moyenne se courbe, la Grande
 *  rampe), qui exemptent le Groupe `fouisseurs-du-banc`, sur deux sols et un mur. */
const CAT = catalogueAvec({
  'groups.json': [{ id: 'fouisseurs-du-banc', type: 'groups', label: 'Fouisseurs', source }],
  'talents.json': [{ id: 'aguerri-du-banc', type: 'talents', label: 'Aguerri', source, max: 1, specs: [], combat: { reglesIgnorees: ['espace-clos'] } }],
  'regles.json': [
    { id: 'ordinaire-du-banc', type: 'regles', label: 'Ordinaire', desc: 'Fixture.', source },
    {
      id: 'boyau-du-banc', type: 'regles', label: 'Boyau du banc', desc: 'Fixture.', source,
      passage: { debout: 'petite', rampant: 'moyenne', occupants: [{ when: { kind: 'has', who: 'target', what: 'group', ref: { id: 'fouisseurs-du-banc' } }, passive: [{ op: 'marcheSousEtat', etat: { id: A_TERRE } }] }] },
    },
    {
      id: 'galerie-du-banc', type: 'regles', label: 'Galerie du banc', desc: 'Fixture.', source,
      passage: {
        debout: 'moyenne',
        occupants: [{
          when: { kind: 'not', of: { kind: 'has', who: 'target', what: 'group', ref: { id: 'fouisseurs-du-banc' } } },
          passive: [{ op: 'testMod', amount: -10, movementOnly: true }],
          maladresse: [{ op: 'wounds', amount: 8, ignoreTB: false, ignoreAP: false, min: 1, localisation: 'tete' }, { op: 'condition', id: { id: 'sonne' }, value: 1 }],
        }],
      },
    },
  ],
  'terrains.json': [
    terrainDeTest('roc-du-banc', { walkable: false, opaque: true }),
    terrainDeTest('salle-du-banc'),
    terrainDeTest('boyau-du-banc', { passage: sousRegle('boyau-du-banc') }),
    terrainDeTest('galerie-du-banc', { passage: sousRegle('galerie-du-banc') }),
  ],
}, { regles: {} });

const arme = (uid: string, reach: string): Weapon =>
  ({ label: uid, type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid, hand: 'main', hands: 1, reach }) as Weapon;
const EPEE = arme('epee', 'Moyenne');
const LANCE = arme('lance', 'Longue');
const VIF = { characteristics: { 'capacite-de-combat': 40, agilite: 60, endurance: 20 } };
const mk = (id: string, x: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', pos: { x, y: 1 }, movement: 4, weapons: [EPEE], wounds: blessuresDeBase(30), characteristics: { 'capacite-de-combat': 40, agilite: 40, endurance: 20 }, ...over });
/** Un couloir d'une case entre deux rocs : `.` la salle, `b` le boyau, `g` la galerie. */
const couloir = (sol: string): Scene => {
  const terrain: Record<string, string> = { '.': 'salle-du-banc', b: 'boyau-du-banc', g: 'galerie-du-banc' };
  const roc = Array<string>(sol.length).fill('roc-du-banc');
  return { id: 's', name: 's', dimensions: { w: sol.length, h: 3 }, ambiance: 'interieur', metresPerTile: 2, ambientLight: 'jour',
    layers: [{ z: 0, tiles: [...roc, ...sol.split('').map((c) => terrain[c]), ...roc] }], entities: [], dialogues: [], triggers: [], encounters: [] } as unknown as Scene;
};
/** Le combat de `combattants` sur `sol`, au tour du premier. */
function ouvrir(sol: string, ...combattants: Combatant[]): { banc: Banc; de: (id: string) => Combatant; battle: () => BattleState } {
  const banc = ouvrirLeBanc({ catalogue: CAT });
  const battle = { combatants: combattants, order: combattants.map((c) => c.id), baseOrder: combattants.map((c) => c.id), turn: 0, round: 1, acted: false, action: null, movementUsed: 0,
    movedPreAction: false, reachable: new Map(), log: [], over: null, zones: [] } as unknown as BattleState;
  banc.setState({ scene: couloir(sol), mode: 'battle', party: combattants.filter((c) => c.camp === 'groupe'), pendingCascade: null, battle });
  const lire = () => banc.getState().battle!;
  return { banc, battle: lire, de: (id) => lire().combatants.find((c) => c.id === id)! };
}
const cases = (b: BattleState, c: Combatant, sol: string) => {
  const portee = reachable(couloir(sol), c.pos!, 8, moveEnv(couloir(sol), b, c, CAT), CAT);
  return [...portee.keys()].map((k) => Number(k.split(',')[0])).filter((x) => x !== c.pos!.x).sort((a, z) => a - z);
};

describe('entrer dans un passage trop bas (LSS 38 l.15, l.25)', () => {
  const SOL = '...bbb..';
  it('debout, la Moyenne s’arrête au bord ; À Terre par son geste, elle le traverse sans coût d’Action ni de Mouvement', () => {
    const { banc, de, battle } = ouvrir(SOL, mk('h', 2));
    expect(cases(battle(), de('h'), SOL)).toEqual([0, 1]);
    banc.getState().seMettreATerre();
    expect(hasCondition(de('h'), A_TERRE, CAT)).toBe(true);
    expect([battle().acted, battle().movementUsed]).toEqual([false, 0]);
    expect(cases(battle(), de('h'), SOL)).toEqual([0, 1, 3, 4, 5, 6, 7]);
  });

  it('la Petite y marche debout ; la Grande n’y entre d’aucune façon, mais rampe dans la galerie', () => {
    const petite = ouvrir(SOL, mk('p', 2, { size: 'petite' }));
    expect(cases(petite.battle(), petite.de('p'), SOL)).toContain(4);
    const grande = mk('g', 2, { size: 'grande', footprint: 1 });
    const dansLeBoyau = ouvrir(SOL, grande);
    dansLeBoyau.banc.getState().seMettreATerre();
    expect(hasCondition(dansLeBoyau.de('g'), A_TERRE, CAT), 'aucun boyau à sa Taille').toBe(false);
    const dansLaGalerie = ouvrir('...ggg..', mk('g', 2, { size: 'grande', footprint: 1 }));
    expect(cases(dansLaGalerie.battle(), dansLaGalerie.de('g'), '...ggg..')).toEqual([0, 1]);
    dansLaGalerie.banc.getState().seMettreATerre();
    expect(cases(dansLaGalerie.battle(), dansLaGalerie.de('g'), '...ggg..')).toContain(4);
  });

  it('loin de tout passage, le geste ne fait rien', () => {
    const { banc, de } = ouvrir(SOL, mk('h', 0));
    banc.getState().seMettreATerre();
    expect(hasCondition(de('h'), A_TERRE, CAT)).toBe(false);
  });

  it('dans le boyau, À Terre ne se quitte pas ; au dehors, on se relève', () => {
    const { banc, de, battle } = ouvrir(SOL, mk('h', 2));
    banc.getState().seMettreATerre();
    de('h').pos = { x: 4, y: 1 };
    banc.setState({ battle: { ...battle() } });
    const inst = () => de('h').conditions.find((x) => x.id === A_TERRE)!;
    expect(raisonVerrouEtat(inst(), de('h'), CAT)).toEqual({ motif: 'verrouDUnPassif', etat: { id: A_TERRE }, par: { category: 'regles', id: 'boyau-du-banc' } });
    banc.getState().seRelever();
    expect(hasCondition(de('h'), A_TERRE, CAT)).toBe(true);
    de('h').pos = { x: 6, y: 1 };
    banc.setState({ battle: { ...battle() } });
    banc.getState().seRelever();
    expect(hasCondition(de('h'), A_TERRE, CAT)).toBe(false);
  });

  it('le Groupe exempté y marche À Terre à pleine allure, sauf jeté au sol par une autre source', () => {
    const { banc, de, battle } = ouvrir(SOL, mk('r', 2), mk('f', 4, { groups: ['fouisseurs-du-banc'] as never }));
    const allure = (id: string) => effectiveMovement(de(id), CAT);
    const pleine = allure('f');
    banc.getState().seMettreATerre();
    poserLEtat(de('f'), A_TERRE, 1, CAT, { source: { entite: { kind: 'regle', id: 'boyau-du-banc' } } });
    banc.setState({ battle: { ...battle() } });
    expect([allure('f'), allure('r')]).toEqual([pleine, pleine / 2]);
    for (const autre of [{ source: { entite: { kind: 'regle' as const, id: 'ordinaire-du-banc' } } }, {}]) {
      retirerLEtat(de('f'), A_TERRE, 'tous', CAT);
      poserLEtat(de('f'), A_TERRE, 1, CAT, autre);
      banc.setState({ battle: { ...battle() } });
      expect(allure('f')).toBe(pleine / 2);
    }
    retirerLEtat(de('f'), A_TERRE, 'tous', CAT);
    poserLEtat(de('f'), A_TERRE, 1, CAT, { source: { entite: { kind: 'regle', id: 'boyau-du-banc' } } });
    poserLesBlessures(de('f'), { ...de('f').wounds, current: 0 });
    applyZeroWounds(de('f'), null, [], CAT);
    banc.setState({ battle: { ...battle() } });
    expect(allure('f'), 'à 0 Blessure, il est À Terre d’une autre cause').toBe(pleine / 2);
  });
});

describe('se battre dans un passage (LSS 38 l.17, l.23, l.27)', () => {
  it('toujours un espace clos : −20 à l’Allonge supérieure à Moyenne ; aucune Esquive sans le Talent qui ignore l’espace clos', () => {
    const { banc, de } = ouvrir('.gg.', mk('a', 1, { weapons: [LANCE] }), mk('d', 2, { camp: 'ennemis', ...VIF }), mk('t', 3, { camp: 'ennemis', ...VIF }), mk('x', 2, { camp: 'ennemis', ...VIF, talents: [{ talentId: 'aguerri-du-banc', times: 1 }] }));
    const clos = (w: Weapon) => attackModifiers(de('a'), de('d'), w, { kind: 'melee', env: attackEnv(banc.getState, de('a'), de('d'), w).env }, CAT).mods.filter((m) => m.ref?.id === 'espace-clos').map((m) => 'value' in m && m.value);
    expect([clos(LANCE), clos(EPEE)]).toEqual([[-20], []]);
    const defense = (id: string) => { const { mode, modes } = defenseDeMelee(de(id), undefined, CAT, contexteEnMelee(banc.getState(), de(id), de('a'), LANCE), []); return [mode, modes]; };
    expect([defense('d'), defense('t'), defense('x')]).toEqual([['parade', ['parade']], ['esquive', undefined], ['esquive', undefined]]);
  });

  it('la Moyenne courbée prend −10 aux Tests de mouvement, le Groupe exempté rien', () => {
    const { de } = ouvrir('.gg.', mk('a', 1), mk('f', 2, { groups: ['fouisseurs-du-banc'] as never }));
    const bouge = (id: string) => testStatePenalty(de(id), { id: 'athletisme' }, undefined, CAT);
    expect(bouge('f') - bouge('a')).toBe(10);
  });

  it('sa Maladresse lui cogne la tête, 8 Dégâts et Sonné, au lieu du Tableau des Oups ! ; règle éteinte, le Tableau', () => {
    const jouer = (cat: typeof CAT) => {
      const { banc, de } = ouvrir('.gg.', mk('a', 1), mk('d', 2, { camp: 'ennemis', aiControlled: true }));
      banc.recomposer(cat);
      poserBattleRng({ ...desEnSuite([99, 50], { borne: true, ensuite: 1 }), graine: () => 0 });
      const { weapon, res } = resolveAttack(banc.getState, de('a'), de('d'), EPEE, jeterLeD100)!;
      applyAttackResult(banc.getState, banc.setState, de('a'), de('d'), weapon, res, { suite: { passe: PASSE } });
      return { banc, a: de('a') };
    };
    const { banc, a } = jouer(CAT);
    expect([30 - a.wounds.current, hasCondition(a, 'sonne', CAT)]).toEqual([6, true]); // 8 − BE 2
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'jetDeMaladresse') ?? false).toBe(false);
    seedBattleRng(1);
  });
});

describe('l’IA et les passages (LSS 38 l.15)', () => {
  it('se met À Terre au bord du boyau qui seul mène à sa cible, et se relève de l’autre côté', () => {
    const { banc, de, battle } = ouvrir('...bb...', mk('e', 2, { camp: 'ennemis' }), mk('h', 7));
    seedBattleRng(3);
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.reprendreLesEnAttente();
    expect(hasCondition(de('e'), A_TERRE, CAT)).toBe(true);
    expect(de('e').pos!.x).toBeGreaterThan(2);
    de('e').pos = { x: 5, y: 1 };
    banc.setState({ battle: { ...battle(), turn: 0, round: 2, movementUsed: 0, acted: false, tourEnCours: undefined } });
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.reprendreLesEnAttente();
    expect(hasCondition(de('e'), A_TERRE, CAT)).toBe(false);
  });

  it('reste debout quand sa cible se joint sans ramper', () => {
    const { banc, de } = ouvrir('...bb...', mk('e', 2, { camp: 'ennemis' }), mk('h', 0));
    seedBattleRng(3);
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.reprendreLesEnAttente();
    expect(hasCondition(de('e'), A_TERRE, CAT)).toBe(false);
  });
});
