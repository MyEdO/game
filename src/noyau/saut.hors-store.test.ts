/**
 * Le saut en combat et en exploration, aux deux cœurs, sur des fiches de fixture : la distance au DR, la Difficulté au
 * Mouvement, ce que le geste prend au Tour, où l'on tombe, et l'IA. LDB 15 l.76 ; LDB 14 l.177 ; CRB 032 l.21-23, l.39 ;
 * CRB 034 l.17 ; CRB 036 l.175, l.239 ; CRB 115 l.37 ; #6790
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../engine/types';
import { actionGate } from './actionRegistry';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { computeLeapReach, computeMoveReach } from './combat/deplacement';
import { runEnemyAI } from './combat/tourDeLIA';
import { cheminsDuGroupe } from './monde/exploreNav';
import type { Pt } from './monde/path';
import { type Scene } from './monde/scene';
import { mountUp } from './mount';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

const QUAND_5E = { when: { coeur: '5e' }, source: sourceDuCoeur('5e') } as const;
const BOND = 'bond-de-fixture';
const test = (id: string, difficulty: string, ou?: object) => ({ id, label: id, source: sourceDuCoeur('4e'), test: { skill: { id: 'athletisme' }, ...ou, difficulty, contexte: 'saut' } });
const OU = { ou: [{ skill: { id: 'representation', spec: 'acrobaties' } }] };
const LIVRE = {
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', [{ id: 'saut', type: 'regles', label: 'Saut de fixture', desc: '', source: sourceDuCoeur('4e'), allongeDuSaut: { aLaReussiteCm: 15, parDRCm: 30, auPlusM: 2 },
    tests: [test('avec-elan', 'accessible'), test('sans-elan', 'intermediaire')],
    variants: [{ ...QUAND_5E, tests: [test('avec-elan', 'intermediaire', OU), test('sans-elan', 'intermediaire', OU)],
      sautAuMouvement: { parDR: { every: 1, amount: 1, apresLePremier: true }, plafond: 3, plusDurJusqua: 3, plusFacileDes: 5, rattrapage: { test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' } } } }] } as { id: string },
  { id: 'viser', type: 'regles', label: 'Viser de fixture', desc: '', source: sourceDuCoeur('4e'), variants: [{ ...QUAND_5E, perdueATout: true }] } as { id: string }]),
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'actions', [{ id: 'saut', type: 'actions', label: 'Saut de fixture', icon: 'ressource/mouvement', surface: 'situation', gate: ['gouffre-a-sauter', 'saut-possible'],
    run: 'armerLIntention', intent: 'portee-saut', coutAction: 'action', rule: { id: 'saut', type: 'regle' }, source: sourceDuCoeur('4e'), rendu: null, variants: [{ ...QUAND_5E, coutDuCavalier: 'gratuit' }] } as { id: string }]),
  'traits.json': [...(BIBLIOTHEQUE['traits.json'] as readonly unknown[]), { id: BOND, type: 'traits', label: BOND, desc: '', source: sourceDuCoeur('4e'), capabilities: { leap: true } }],
};
const CATALOGUES: Record<Coeur, Catalogue> = { '4e': composer(LIVRE, { regles: {} }), '5e': composer(LIVRE, JEU_DE_TEST_5E.composition) };

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 50, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const [L, H, BORD] = [20, 7, 5];
const C = (camp: 'groupe' | 'ennemis', id: string, x: number, over: object = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos: { x, y: 3, z: 1, h: 4 }, movement: 4, characteristics: CHARS,
  weapons: [EPEE], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(30), advantage: elanFixe(0), engagedWith: [], psychState: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...over,
}) as unknown as Combatant);

/** Deux plateformes à 4 m (étage 1), un gouffre de `largeur` colonnes après `BORD`, jusqu'au bord du plateau à `Infinity` ;
 *  sous lui, un parterre, ou rien (`sansFond`). */
function gouffre(largeur: number, sansFond = false): Scene {
  const s = emptyScene('gouffre', L, H);
  const vide = (x: number) => x > BORD && x <= BORD + largeur;
  const colonnes = Array.from({ length: L * H }, (_, i) => i % L);
  s.layers.push({ z: 1, tiles: colonnes.map((x): Terrain => (vide(x) ? 'vide' : 'plancher')), height: colonnes.map((x) => (vide(x) ? 0 : 4)) });
  if (sansFond) s.layers[0].tiles = colonnes.map((x): Terrain => (vide(x) ? 'vide' : 'herbe'));
  return s;
}

interface Champ { banc: Banc; cat: Catalogue; b: () => NonNullable<ReturnType<Banc['getState']>['battle']>; ici: (id: string) => Combatant }
function champ(coeur: Coeur, combattants: Combatant[], scene: Scene): Champ {
  const cat = CATALOGUES[coeur];
  const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true });
  banc.setState({ mode: 'battle', scene, party: [], pendingCascade: null,
    battle: { combatants: combattants, order: combattants.filter((c) => !c.riderId).map((c) => c.id), turn: 0, round: 1, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map(), acted: false, movementUsed: 0, movedPreAction: false } as never });
  seedBattleRng(3);
  const b = () => banc.getState().battle!;
  return { banc, cat, b, ici: (id) => b().combatants.find((c) => c.id === id)! };
}
/** Le héros `h` au bord d'un gouffre de `largeur` colonnes, un ennemi `e` loin derrière. */
const auBord = (coeur: Coeur, largeur: number, over: object = {}, scene = gouffre(largeur)): Champ => champ(coeur, [C('groupe', 'h', BORD, over), C('ennemis', 'e', L - 1)], scene);
/** Le cavalier `h` d'une monture `cheval` au bord du gouffre. */
function enSelle(coeur: Coeur, largeur: number, monture: object = {}): Champ {
  const h = C('groupe', 'h', BORD);
  const cheval = C('groupe', 'cheval', BORD, { movement: 8, mountable: true, ...monture });
  mountUp(h, cheval, []);
  return champ(coeur, [h, cheval, C('ennemis', 'e', L - 1)], gouffre(largeur));
}
const offre = (c: Champ) => actionGate('saut', { active: c.ici('h'), battle: c.b(), scene: c.banc.getState().scene, gameTime: 0, catalogue: c.cat });
const zone = (c: Champ) => Object.fromEntries(computeLeapReach(c.banc.getState as never));
/** Joue le saut vers la colonne `x` par la barre et le clic. */
function sauter(c: Champ, x: number): void {
  c.banc.getState().armerLIntention('saut');
  c.banc.getState().cliquerLaCase({ x, y: 3, z: 1 }, undefined, { confirm: true });
}
/** Le Test ouvert, jeté au DR `dr`, et sa suite. */
function imposer(banc: Banc, dr: number): void {
  const { target } = testOuvert(banc.getState())!;
  banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
  banc.getState().jetImposerLeResultat('cascade', (Math.floor(target! / 10) - dr) * 10, idDuTest(banc.getState()));
  banc.getState().jetValider('cascade');
  draineCascade(() => banc.getState());
}
const jeter = (c: Champ, dr: number): void => imposer(c.banc, dr);
const refus = (c: Champ) => c.banc.getState().refus?.raison;

describe('5e, à pied : le Mouvement en mètres à la réussite, les DR au-delà (CRB 032 l.39 ; CRB 034 l.17)', () => {
  it.each([[1, 2, 0], [2, 3, 3], [3, 4, 5], [5, 6, 9]])('gouffre de %i cases : %i cases dépensées, DR %i exigé', (largeur, cases, dr) => {
    const c = auBord('5e', largeur);
    expect(offre(c)).toEqual({ ok: true });
    expect(zone(c)).toEqual({ [`${BORD + cases},3,1`]: cases });
    sauter(c, BORD + cases);
    expect(c.ici('h').pos).toMatchObject({ x: BORD + cases, y: 3, z: 1 });
    expect(c.b()).toMatchObject({ acted: true, movementUsed: cases, moveSnapshot: null });
    expect(testOuvert(c.banc.getState())).toMatchObject({ actorId: 'h', difficulty: 'intermediaire', requireSL: dr });
  });

  it('gouffre de 6 cases, 14 m : au-delà du triple du Mouvement, rien n’est offert', () => {
    const c = auBord('5e', 6);
    expect(offre(c)).toEqual({ ok: false, reason: { motif: 'aucunGouffre' } });
    expect(zone(c)).toEqual({});
  });

  it.each([
    ['DR 0 sur 4 m', 1, 0, true], ['DR -1 sur 4 m', 1, -1, false], ['DR 2 sur 6 m', 2, 2, false], ['DR 3 sur 6 m', 2, 3, true],
  ])('%s', (_nom, largeur, dr, franchi) => {
    const c = auBord('5e', largeur);
    const avant = c.ici('h').wounds.current;
    sauter(c, BORD + largeur + 1);
    jeter(c, dr);
    const { pos, wounds } = c.ici('h');
    expect([pos!.x, pos!.z ?? 0], 'le but, ou le fond sous la première case du gouffre').toEqual(franchi ? [BORD + largeur + 1, 1] : [BORD + 1, 0]);
    expect(wounds.current < avant).toBe(!franchi);
  });

  it.each([[3, 'complexe'], [4, 'intermediaire'], [5, 'accessible']] as const)('M %i : Difficulté %s (CRB 032 l.23)', (movement, difficulty) => {
    const c = auBord('5e', 1, { movement });
    sauter(c, BORD + 2);
    expect(testOuvert(c.banc.getState())).toMatchObject({ difficulty });
  });

  it('Bond double le Mouvement du saut : 6 m sans DR exigé (CRB 115 l.37)', () => {
    const c = auBord('5e', 2, { traits: [{ id: BOND }] });
    sauter(c, BORD + 3);
    expect(testOuvert(c.banc.getState())).toMatchObject({ requireSL: 0, difficulty: 'accessible' });
  });

  it('Bond passe ce qui s’interpose, une case où se poser, un corps, un mur : au 5e seul (CRB 115 l.37)', () => {
    const ilot = gouffre(3), z1 = ilot.layers.find((l) => l.z === 1)!;
    for (let y = 0; y < H; y++) { z1.tiles[y * L + BORD + 2] = 'plancher'; z1.height![y * L + BORD + 2] = 4; }
    const mure: Scene = { ...gouffre(1), walls: [{ x: BORD, y: 3, side: 'E', z: 1 }] };
    const arrivees = (coeur: Coeur, scene: Scene, traits: object[], movement = 4) => Object.keys(zone(
      champ(coeur, [C('groupe', 'h', BORD, { traits, movement }), C('ennemis', 'e', scene === ilot ? BORD + 2 : L - 1)], scene)))
      .map((k) => k.split(',').map(Number)).filter(([x, y]) => y === 3 && x > BORD).map(([x]) => x);
    expect(arrivees('5e', ilot, [{ id: BOND }])).toContain(BORD + 4);
    expect(arrivees('5e', ilot, [])).toEqual([]);
    expect(arrivees('5e', mure, [{ id: BOND }])).toContain(BORD + 2);
    expect(arrivees('5e', mure, [])).toEqual([]);
    expect(arrivees('4e', mure, [{ id: BOND }], 12)).toEqual([]);
    expect(arrivees('4e', gouffre(1), [{ id: BOND }], 12), 'témoin').toEqual([BORD + 2]);
  });

  it('raté à 0 DR, son compagnon au contact fait le Test qui le retient (CRB 032 l.21)', () => {
    const c = champ('5e', [C('groupe', 'h', BORD), C('groupe', 'g', BORD, { pos: { x: BORD, y: 2, z: 1, h: 4 } }), C('ennemis', 'e', L - 1)], gouffre(1));
    const imposer = (roll: number) => {
      c.banc.getState().jetLancer('cascade', idDuTest(c.banc.getState()));
      c.banc.getState().jetImposerLeResultat('cascade', roll, idDuTest(c.banc.getState()));
      c.banc.getState().jetValider('cascade');
    };
    sauter(c, BORD + 2);
    imposer(testOuvert(c.banc.getState())!.target! + 1);
    expect(testOuvert(c.banc.getState())).toMatchObject({ actorId: 'g', difficulty: 'intermediaire' });
    imposer(1);
    draineCascade(() => c.banc.getState());
    expect(c.ici('h').pos).toMatchObject({ x: BORD + 2, z: 1 });
  });

  it('l’Action prise : le saut est offert, refusé, et le clic ne le joue pas', () => {
    const c = auBord('5e', 1);
    c.banc.setState({ battle: { ...c.b(), acted: true } });
    const raison = { motif: 'testSansAction', qui: 'h', test: 'saut' };
    expect(offre(c)).toEqual({ ok: false, reason: raison });
    expect(zone(c)).toEqual({});
    c.banc.getState().cliquerLaCase({ x: BORD + 2, y: 3, z: 1 }, undefined, { confirm: true, intentionId: 'saut' });
    expect(refus(c)).toEqual(raison);
    expect(c.ici('h').pos!.x).toBe(BORD);
  });

  it('il gâche la visée (CRB 036 l.175), et ne s’annule pas', () => {
    const c = auBord('5e', 1, { aiming: true });
    sauter(c, BORD + 2);
    expect(c.ici('h').aiming).toBe(false);
    jeter(c, 0);
    c.banc.getState().annulerLeDeplacement();
    expect(c.ici('h').pos!.x).toBe(BORD + 2);
  });
});

describe('ce que la case d’arrivée et le Tour refusent', () => {
  const cases = [['5e', 4], ['4e', 6]] as const;
  it.each(cases)('au %s : l’arrivée occupée', (coeur, movement) => {
    const c = champ(coeur, [C('groupe', 'h', BORD, { movement }), C('ennemis', 'e', BORD + 2)], gouffre(1));
    expect(offre(c)).toEqual({ ok: false, reason: { motif: 'arriveeOccupee', qui: 'h' } });
    expect(zone(c)).toEqual({});
  });

  it.each(cases)('au %s : un gouffre jusqu’au bord du plateau, ou sans fond, n’est pas à franchir', (coeur, movement) => {
    for (const scene of [gouffre(Infinity), gouffre(1, true)]) {
      const c = champ(coeur, [C('groupe', 'h', BORD, { movement })], scene);
      expect(offre(c)).toEqual({ ok: false, reason: { motif: 'aucunGouffre' } });
      sauter(c, BORD + 2);
      expect(c.ici('h').pos!.x).toBe(BORD);
    }
  });

  it.each([['5e', 4, 7], ['4e', 6, 5]] as const)('au %s : le Mouvement qui reste ne couvre pas le saut', (coeur, movement, used) => {
    const c = auBord(coeur, 1, { movement });
    c.banc.setState({ battle: { ...c.b(), movementUsed: used, movedPreAction: true } });
    expect(offre(c)).toEqual({ ok: false, reason: { motif: 'mouvementInsuffisant', qui: 'h', cout: 2, geste: 'franchirLeGouffre' } });
  });

  it.each(cases)('au %s : Engagé, il ne saute pas ; loin du bord, le saut n’est pas offert', (coeur, movement) => {
    const engage = champ(coeur, [C('groupe', 'h', BORD, { movement, engagedWith: ['e'] }), C('ennemis', 'e', BORD - 1, { engagedWith: ['h'] })], gouffre(1));
    expect(offre(engage)).toEqual({ ok: false, reason: { motif: 'alreadyEngaged' } });
    const loin = champ(coeur, [C('groupe', 'h', BORD - 2, { movement })], gouffre(1));
    expect(offre(loin)).toEqual({ ok: false, reason: { motif: 'aucunGouffre' } });
  });

  it('une case qui n’est l’arrivée d’aucun saut le dit', () => {
    const c = auBord('5e', 1);
    sauter(c, BORD + 4);
    expect(refus(c)).toEqual({ motif: 'aucunSautVersLaCase' });
    expect(c.b().acted).toBe(false);
  });

  it('sans l’intention armée, le clic au-delà du gouffre ne saute pas', () => {
    const c = auBord('5e', 1);
    expect(computeMoveReach(c.banc.getState as never).has(`${BORD + 2},3,1`)).toBe(false);
    c.banc.getState().cliquerLaCase({ x: BORD + 2, y: 3, z: 1 }, undefined, { confirm: true });
    expect(c.ici('h').pos!.x).toBe(BORD);
  });
});

describe('4e, à pied (LDB 15 l.76)', () => {
  it('au tiers du Mouvement : un segment sans Test ni Action, qui s’annule', () => {
    const c = auBord('4e', 1, { movement: 12 });
    c.banc.setState({ battle: { ...c.b(), acted: true } });
    expect(offre(c), 'l’Action prise ne ferme pas un saut sans Test').toEqual({ ok: true });
    c.banc.setState({ battle: { ...c.b(), acted: false } });
    sauter(c, BORD + 2);
    expect(c.ici('h').pos!.x).toBe(BORD + 2);
    expect(testOuvert(c.banc.getState())).toBeNull();
    expect(c.b()).toMatchObject({ acted: false, movementUsed: 2, movedPreAction: true });
    c.banc.getState().annulerLeDeplacement();
    expect(c.ici('h').pos!.x).toBe(BORD);
  });

  it.each([['sans élan', 0, 0, 'intermediaire'], ['après 2 cases, 4 m sur 6', 2, 0, 'intermediaire'], ['après 3 cases en ligne', 3, 0, 'accessible'],
    ['après 3 cases le long du bord', 0, 3, 'intermediaire']] as const)('au-delà, le Test %s', (_nom, enLigne, leLong, difficulty) => {
    const elan = enLigne + leLong;
    const c = auBord('4e', 1, { movement: 6, pos: { x: BORD - enLigne, y: 3 - leLong, z: 1 } });
    if (elan) c.banc.getState().cliquerLaCase({ x: BORD, y: 3, z: 1 }, undefined, { confirm: true });
    expect(c.ici('h').pos, 'témoin').toMatchObject({ x: BORD, y: 3 });
    sauter(c, BORD + 2);
    expect(testOuvert(c.banc.getState())).toMatchObject({ difficulty, requireSL: 7 });
    expect(c.b()).toMatchObject({ acted: true, movementUsed: elan + 2 });
  });

  it('M 4 à 2 m par case : aucun saut', () => {
    expect(offre(auBord('4e', 1))).toEqual({ ok: false, reason: { motif: 'aucunGouffre' } });
  });
});

describe('en selle, au Mouvement de la monture (LDB 14 l.177 ; CRB 036 l.239)', () => {
  it.each([['5e', false], ['4e', true]] as const)('au %s, Chevaucher ; l’Action prise : %s ; à l’échec, le couple tombe', (coeur, acted) => {
    const c = enSelle(coeur, coeur === '5e' ? 3 : 1);
    const arrivee = BORD + (coeur === '5e' ? 4 : 2);
    sauter(c, arrivee);
    expect([c.ici('h').pos!.x, c.ici('cheval').pos!.x]).toEqual([arrivee, arrivee]);
    expect(testOuvert(c.banc.getState())).toMatchObject({ actorId: 'h', sujet: { skill: { id: 'chevaucher' } }, requireSL: coeur === '5e' ? 0 : 5 });
    expect(c.b()).toMatchObject({ acted, moveSnapshot: null });
    const avant = [c.ici('h').wounds.current, c.ici('cheval').wounds.current];
    jeter(c, -2);
    expect([c.ici('cheval').pos!.x, c.ici('cheval').pos!.z ?? 0]).toEqual([BORD + 1, 0]);
    expect([c.ici('h').mountId, c.ici('h').pos!.z ?? 0], 'À Terre au fond, à côté de sa monture').toEqual([undefined, 0]); // AA 69 l.19
    expect(c.ici('h').wounds.current).toBeLessThan(avant[0]);
    expect(c.ici('cheval').wounds.current).toBeLessThan(avant[1]);
  });

  it('5e : l’Action prise n’ôte pas le saut au cavalier', () => {
    const c = enSelle('5e', 1);
    c.banc.setState({ battle: { ...c.b(), acted: true } });
    expect(offre(c)).toEqual({ ok: true });
  });

  it('une monture de deux cases de côté saute de son empreinte', () => {
    const c = enSelle('5e', 2, { size: 'grande', pos: { x: BORD - 1, y: 3, z: 1 } });
    expect(zone(c)).toEqual({ [`${BORD + 3},3,1`]: 4 });
  });
});

describe('en exploration', () => {
  const depart: Pt = { x: BORD, y: 3, z: 1 };
  function groupe(coeur: Coeur, movement: number, scene: Scene): Banc {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUES[coeur], desFixes: true });
    banc.setState({ mode: 'exploration', scene, party: [C('groupe', 'h', BORD, { movement })], partyPos: depart, dialogue: null, battle: null } as never);
    return banc;
  }

  it.each([[1, 0], [2, 3]])('5e : gouffre de %i cases, DR %i exigé', (largeur, requireSL) => {
    const banc = groupe('5e', 4, gouffre(largeur));
    const arrivee = { ...depart, x: BORD + largeur + 1 };
    expect(banc.getState().sauter([depart, arrivee], 1)).toBe(false);
    expect(banc.getState().partyPos).toMatchObject(arrivee);
    expect(testOuvert(banc.getState())).toMatchObject({ requireSL, difficulty: 'intermediaire' });
  });

  it('4e : la même marche franchit sans Test au tiers du Mouvement, et M 4 ne franchit rien', () => {
    const arrivee = { ...depart, x: BORD + 2 };
    expect(groupe('4e', 12, gouffre(1)).getState().sauter([depart, arrivee], 1)).toBe(true);
    const lent = groupe('4e', 4, gouffre(1));
    expect(lent.getState().sauter([depart, arrivee], 1)).toBe(false);
    expect(lent.getState().refus?.raison).toEqual({ motif: 'aucunSautVersLaCase' });
  });

  it.each([[0, 'tombe dans le gouffre'], [5, 'franchit']] as const)('4e, M 8 : un gouffre de 4 m demande 5 DR ; à la réussite, DR %i, il %s (LDB 15 l.76)', (dr, issue) => {
    const banc = groupe('4e', 8, gouffre(1)), arrivee = { ...depart, x: BORD + 2 };
    banc.getState().sauter([depart, arrivee], 1);
    expect(testOuvert(banc.getState())).toMatchObject({ requireSL: 5, difficulty: 'intermediaire' });
    imposer(banc, dr);
    expect(banc.getState().partyPos).toMatchObject(issue === 'franchit' ? arrivee : { x: BORD + 1, y: 3, z: 0 });
  });

  it('5e : un passage à pied se prend avant le saut ; sans lui, le chemin saute ; sans fond, il n’y en a pas', () => {
    const but = { ...depart, x: BORD + 2 };
    const chemin = (scene: Scene) => cheminsDuGroupe(scene, depart, [C('groupe', 'h', BORD)], CATALOGUES['5e']).vers(but);
    const pont = gouffre(1);
    pont.layers[1].tiles[BORD + 1] = 'plancher';
    pont.layers[1].height![BORD + 1] = 4;
    expect(chemin(pont)!.length).toBeGreaterThan(3);
    expect(chemin(gouffre(1))).toHaveLength(2);
    expect(chemin(gouffre(1, true))).toBeNull();
  });
});

describe('l’IA saute par le geste du joueur', () => {
  /** Le tour de l'ennemi `e`, en `x`, le héros `h` loin de l'autre côté d'un gouffre d'une case : `e` à son premier geste,
   *  puis où il finit. */
  function tour(coeur: Coeur, over: object, x = BORD, scene = gouffre(1), graine?: number, autres: Combatant[] = []) {
    const c = champ(coeur, [C('ennemis', 'e', x, over), C('groupe', 'h', L - 1, { aiControlled: true }), ...autres], scene);
    if (graine !== undefined) seedBattleRng(graine);
    c.banc.setState({ facing: { h: 'O' } });
    runEnemyAI(c.banc.getState as never, c.banc.setState as never, 'e');
    const premier = { x: c.ici('e').pos!.x, acted: c.b().acted }, tombe = c.ici('e').pos!.z !== 1;
    c.banc.jusquA((s) => s.battle!.turn !== 0);
    return { premier, tombe, x: c.ici('e').pos!.x };
  }
  const AGILE = { characteristics: { ...CHARS, agilite: 95 } };

  it.each([['5e', 4, 'au Test'], ['4e', 12, 'sans Test']] as const)('au %s, M %i : au bord, elle franchit %s', (coeur, movement, comment) => {
    const { premier, x } = tour(coeur, { ...AGILE, movement });
    expect(premier).toEqual({ x: BORD + 2, acted: comment === 'au Test' });
    expect(x).toBeGreaterThanOrEqual(BORD + 2);
  });

  it('au 5e : loin du bord, elle s’en approche ; au-dessus d’un gouffre sans fond, elle reste de son côté', () => {
    expect(tour('5e', AGILE, 0).x).toBeGreaterThan(0);
    expect(tour('5e', AGILE, BORD, gouffre(1, true)).x).toBeLessThanOrEqual(BORD);
  });

  it('au 5e : de Bond, elle franchit le gouffre qu’un mur barre (CRB 115 l.37)', () => {
    const mure: Scene = { ...gouffre(1), walls: Array.from({ length: H }, (_, y) => ({ x: BORD, y, side: 'E' as const, z: 1 })) };
    expect(tour('5e', { ...AGILE, traits: [{ id: BOND }] }, BORD, mure).x).toBeGreaterThanOrEqual(BORD + 2);
    expect(tour('5e', AGILE, BORD, mure).x).toBeLessThanOrEqual(BORD);
  });

  it('au 5e : un des siens au contact peut la rattraper (CRB 032 l.21)', () => {
    const complice = (agilite: number) => () => [C('ennemis', 'f', BORD, { pos: { x: BORD, y: 2, z: 1, h: 4 }, aiControlled: true, characteristics: { ...CHARS, agilite } })];
    const graines = Array.from({ length: 20 }, (_, i) => i + 1);
    const chutes = (autres: () => Combatant[]) => graines.filter((g) => tour('5e', { characteristics: { ...CHARS, agilite: 60 } }, BORD, gouffre(1), g, autres()).tombe);
    const seule = chutes(() => []), aidee = chutes(complice(95)), malAidee = chutes(complice(5));
    expect(seule.length).toBeGreaterThan(0);
    expect(aidee.length).toBeLessThan(seule.length);
    expect(malAidee.length, 'le Test du complice se jette').toBeGreaterThan(aidee.length);
  });

  it.each([4, 6])('au 4e, M %i : la réussite seule n’en couvre aucun, elle reste de son côté', (movement) => {
    expect(tour('4e', { ...AGILE, movement }).x).toBeLessThanOrEqual(BORD);
  });
});
