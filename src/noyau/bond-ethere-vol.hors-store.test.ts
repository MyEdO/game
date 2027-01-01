/**
 * Bond, Éthéré et le Vol aux deux cœurs, sur des Traits et des règles de fixture : où va le corps, ce que l'IA en lit, le
 * tir sur qui vole et de qui vole, la chute de qui ne peut plus voler, la save relue en vol.
 * LDB 85 l.63, l.134, l.433-439 ; CRB 115 l.37, l.100, l.108-110 ; #7378
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { faitsDe } from '../engine/faits';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../engine/types';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { drainPendingLog } from './effets/journal';
import { desarconner } from './combat/desarconnement';
import { checkBattleOver } from './combat/finDeCombat';
import { computeMoveReach, computeRunReach } from './combat/deplacement';
import { attackEnv } from './combat/environnement';
import { runEnemyAI } from './combat/tourDeLIA';
import { actionGate } from './actionRegistry';
import { marquesDuCombattant } from './marquesDesEtats';
import { moveEnv } from './monde/combatGeometry';
import { lineOfSightCover } from './monde/lineOfSight';
import { reachable } from './monde/path';
import { type Scene } from './monde/scene';
import { mountMovement } from './mount';
import { refusDeCourse } from './refusDuTour';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { poserLEtat } from '../engine/poseDesEtats';
import { emptyScene } from './monde/sceneNeuve';
import { testScene } from '../scenes/scene.testkit';

const COEURS = ['4e', '5e'] as const satisfies readonly Coeur[];
const QUAND_5E = { when: { coeur: '5e' }, source: sourceDuCoeur('5e') } as const;
const trait = (id: string, capabilities: object) => ({ id, type: 'traits', label: id, desc: '', source: sourceDuCoeur('4e'), capabilities });
/** Des fiches de fixture, de forme libre. */
const fiches = (...f: ({ id: string } & Record<string, unknown>)[]) => f;
const LIVRE = {
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', fiches(
    { id: 'tir-en-vol', type: 'regles', label: 'Tir en vol de fixture', desc: '', source: sourceDuCoeur('4e'),
      rangees: [{ id: 'tir-en-vol', label: 'En vol', famille: 'circonstance', value: -20 }],
      variants: [{ ...QUAND_5E, rangees: [{ id: 'tir-en-vol', label: 'En vol', famille: 'circonstance', dr: -2 }] }] },
  )),
  'traits.json': [...(BIBLIOTHEQUE['traits.json'] as readonly unknown[]),
    trait('bond-de-fixture', { leap: true }), trait('ethere-de-fixture', { traverseLesSolides: true }), trait('vol-de-fixture', { fly: true })],
};
const REGLES = { 'hauteur-de-vol': 6 };
const CATALOGUES: Record<Coeur, Catalogue> = {
  '4e': composer(LIVRE, { regles: REGLES }), '5e': composer(LIVRE, { ...JEU_DE_TEST_5E.composition, regles: { ...JEU_DE_TEST_5E.composition.regles, ...REGLES } }),
};
const BOND = { traits: [{ id: 'bond-de-fixture' }] };
const ETHERE = { traits: [{ id: 'ethere-de-fixture' }] };
const VOL = { traits: [{ id: 'vol-de-fixture', value: 20 }] };

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 20, qualities: [] } as unknown as Weapon;
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const C = (camp: 'groupe' | 'ennemis', id: string, x: number, over: object = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos: { x, y: 10 }, movement: 4, characteristics: CHARS,
  weapons: [EPEE], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(20), advantage: elanFixe(0), engagedWith: [], psychState: [], ...over,
}) as unknown as Combatant);
/** Une plaine de 2 m par case, coupée d'un mur plein en colonne `mur`, ou d'un autre `terrain`. */
function plaine(mur?: number, terrain: 'mur' | 'eau' = 'mur'): Scene {
  const s = emptyScene('plaine', 40, 21);
  if (mur !== undefined) s.layers[0].tiles = s.layers[0].tiles.map((t, i) => (i % 40 === mur ? terrain : t));
  return s;
}

interface Champ { banc: Banc; cat: Catalogue; b: () => NonNullable<ReturnType<Banc['getState']>['battle']>; ici: (id: string) => Combatant }
/** Un combat ouvert au cœur `coeur`, au tour du premier de `combattants`. */
function champ(coeur: Coeur, combattants: Combatant[], scene: Scene = plaine()): Champ {
  const cat = CATALOGUES[coeur];
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ mode: 'battle', scene, party: combattants.filter((c) => c.camp === 'groupe'), pendingCascade: null,
    battle: { combatants: combattants, order: combattants.map((c) => c.id), baseOrder: combattants.map((c) => c.id), turn: 0, round: 1, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map(), acted: false, movementUsed: 0, movedPreAction: false, zones: [] } as never });
  seedBattleRng(3);
  const b = () => banc.getState().battle!;
  return { banc, cat, b, ici: (id) => b().combatants.find((c) => c.id === id)! };
}
/** Les chutes dites de la rencontre, leurs dés joués : qui, et de combien de mètres. */
function chutesDe({ banc, b }: Champ): (string | number)[][] {
  const file = () => drainPendingLog(banc.getState, banc.setState).map((e) => e.entree);
  const avant = file();
  draineCascade(banc.getState);
  return faitsDe([...b().log.map((l) => l.entree), ...avant, ...file()]).flatMap((f) => (f.genre === 'chute' ? [[f.cible, f.valeur as number]] : []));
}
const marcher = ({ banc }: Champ, x: number): void => banc.getState().cliquerLaCase({ x, y: 10 }, undefined, { confirm: true });
/** Joue le tour de l'IA `id` jusqu'à ce que la main la quitte. */
function tourDeLIA(c: Champ, id: string): void {
  runEnemyAI(c.banc.getState as never, c.banc.setState as never, id);
  c.banc.jusquA((s) => s.battle!.turn !== 0);
}

describe.each(COEURS)('Bond, au cœur %s (LDB 85 l.63 ; CRB 115 l.37)', (coeur) => {
  it('la Course passe le mur et les corps, sans arrêt dessus ; la Marche s’y arrête', () => {
    const c = champ(coeur, [C('groupe', 'h', 5, BOND), C('ennemis', 'e', 10)], plaine(8));
    const marche = computeMoveReach(c.banc.getState as never), course = computeRunReach(c.banc.getState as never);
    expect(['9,10', '11,10'].map((k) => marche.has(k))).toEqual([false, false]);
    expect(['8,10', '9,10', '10,10', '11,10'].map((k) => course.has(k))).toEqual([false, true, false, true]);
  });
  it('sans le Trait, la Course bute sur le mur', () => {
    const c = champ(coeur, [C('groupe', 'h', 5)], plaine(8));
    expect(computeRunReach(c.banc.getState as never).has('9,10')).toBe(false);
  });
  it('la Charge de l’IA passe la rivière et frappe', () => {
    const c = champ(coeur, [C('ennemis', 'e', 5, BOND), C('groupe', 'h', 11, { aiControlled: true, characteristics: { ...CHARS, 'force-mentale': 95 } })], plaine(8, 'eau'));
    tourDeLIA(c, 'e');
    expect(c.ici('e').pos).toMatchObject({ x: 10 });
    expect(c.b().log.filter((l) => l.actorId === 'e' && l.kind === 'charge')).toHaveLength(1);
  });
});

describe.each(COEURS)('Éthéré, au cœur %s (LDB 85 l.134 ; CRB 115 l.100)', (coeur) => {
  it('il marche au travers du mur sans s’y arrêter, la vue restant coupée', () => {
    const c = champ(coeur, [C('groupe', 'h', 6, ETHERE), C('ennemis', 'e', 12)], plaine(8));
    const portee = computeMoveReach(c.banc.getState as never);
    expect(['8,10', '9,10'].map((k) => portee.has(k))).toEqual([false, true]);
    marcher(c, 9);
    expect(c.ici('h').pos).toMatchObject({ x: 9 });
    expect(lineOfSightCover(c.banc.getState().scene!, { x: 6, y: 10 }, { x: 12, y: 10 }, [], { fumee: [] }, c.cat).blocked).toBe(true);
    const corporel = champ(coeur, [C('groupe', 'h', 6)], plaine(8));
    expect(computeMoveReach(corporel.banc.getState as never).has('9,10')).toBe(false);
  });
  it('l’IA éthérée rejoint le héros de l’autre côté du mur et rend la main', () => {
    const c = champ(coeur, [C('ennemis', 'e', 6, ETHERE), C('groupe', 'h', 10, { aiControlled: true })], plaine(8));
    tourDeLIA(c, 'e');
    expect(c.ici('e').pos!.x).toBe(9);
  });
});

/** 6 m, en pieds. */
const EN_L_AIR = 20;

describe.each(COEURS)('Le Vol, au cœur %s (LDB 85 l.433-439 ; CRB 115 l.108-110)', (coeur) => {
  /** `h` tient l'air depuis le Tour d'avant : le Tour de `p` se finit, le sien s'ouvre. */
  function auTourDuVolant(over: object, ...autres: Combatant[]): Champ {
    const c = champ(coeur, [C('groupe', 'p', 20), C('groupe', 'h', 5, { altitude: EN_L_AIR, ...over }), ...autres, C('ennemis', 'e', 35)]);
    c.b().acted = true;
    c.banc.getState().terminerLeTour();
    return c;
  }
  const course = (c: Champ, id = 'h') => refusDeCourse(c.banc.getState().scene, c.b(), c.ici(id), c.cat)?.motif;

  it('au terme de son Mouvement le volant reste en l’air ou se pose ; sans Mouvement, il ne prend pas l’air', () => {
    const c = champ(coeur, [C('groupe', 'h', 5, VOL), C('ennemis', 'e', 35)], plaine(8));
    c.banc.getState().basculerLeVol();
    expect(c.ici('h').altitude).toBeUndefined();
    expect(c.banc.getState().refus?.raison).toEqual({ motif: 'pasEnVol', qui: 'h' });
    const marqueDuVol = () => marquesDuCombattant(c.ici('h'), c.b(), () => undefined, c.cat).filter((m) => m.id.kind === 'trait' && m.id.id === 'vol').length;
    marcher(c, 12);
    expect(c.ici('h')).toMatchObject({ pos: { x: 12 } });
    expect(marqueDuVol()).toBe(0);
    c.banc.getState().basculerLeVol();
    expect(c.ici('h').altitude).toBe(EN_L_AIR);
    expect(marqueDuVol()).toBe(1);
    expect([computeMoveReach(c.banc.getState as never).size, course(c)]).toEqual([0, 'enVol']);
    c.banc.getState().basculerLeVol();
    expect([c.ici('h').altitude, computeMoveReach(c.banc.getState as never).size]).toEqual([undefined, 0]);
  });
  it('il redescend à l’ouverture de son tour, ne s’y déplace qu’au Vol, ne court ni ne saute ; au Tour d’après, il marche', () => {
    const c = auTourDuVolant({ movement: 8, traits: [{ id: 'vol-de-fixture', value: 6 }] });
    expect([c.ici('h').altitude, c.b().partiEnVol]).toEqual([undefined, 'h']);
    expect([mountMovement(c.b(), c.ici('h'), 2, c.cat), course(c)]).toEqual([3, 'enVol']);
    expect(mountMovement({ ...c.b(), partiEnVol: undefined }, c.ici('h'), 2, c.cat)).toBeGreaterThan(3);
    c.b().acted = true;
    c.banc.getState().terminerLeTour();
    expect(c.b().partiEnVol).toBeUndefined();
  });
  it('parti en vol, il peut y rester sans bouger, ou se poser : posé, il n’a plus ni marche ni Course', () => {
    const c = auTourDuVolant(VOL);
    c.banc.getState().basculerLeVol();
    expect(c.ici('h').altitude).toBe(EN_L_AIR);
    c.banc.getState().basculerLeVol();
    expect([c.ici('h').altitude, computeMoveReach(c.banc.getState as never).size, course(c), c.b().acted]).toEqual([undefined, 0, 'enVol', false]);
  });
  it('un autre a pris sa place au sol : il se pose à côté', () => {
    const c = auTourDuVolant(VOL, C('groupe', 'dessous', 5));
    expect(c.ici('h').pos).not.toMatchObject({ x: 5, y: 10 });
    expect(c.ici('dessous').pos).toMatchObject({ x: 5, y: 10 });
  });
  it('Engagé, il ne reprend pas l’air', () => {
    const c = champ(coeur, [C('groupe', 'h', 5, VOL), C('ennemis', 'e', 13, { engagedWith: ['h'] })]);
    marcher(c, 12);
    c.ici('h').engagedWith = ['e'];
    c.banc.getState().basculerLeVol();
    expect(c.ici('h').altitude).toBeUndefined();
  });
  it('désarçonné d’une monture en vol, le cavalier tombe une fois, de la hauteur du vol ; la monture vole encore', () => {
    const c = champ(coeur, [C('groupe', 'p', 20), C('groupe', 'h', 5, { mountId: 'm', altitude: EN_L_AIR }), C('groupe', 'm', 5, { ...VOL, riderId: 'h', altitude: EN_L_AIR, mountable: true }), C('ennemis', 'e', 35)]);
    desarconner(c.banc.getState as never, c.banc.setState as never, c.ici('h'), 'monture');
    expect([c.ici('h').altitude, c.ici('h').mountId, c.ici('m').altitude]).toEqual([undefined, undefined, EN_L_AIR]);
    expect(chutesDe(c)).toEqual([['h', 6]]);
    c.b().acted = true;
    c.banc.getState().terminerLeTour();
    expect(c.b().log.filter((l) => (l.entree as { geste?: { verbe: string } }).geste?.verbe === 'tomberDuCiel')).toEqual([]);
    expect(chutesDe(c)).toHaveLength(1);
  });
  it('la monture abattue en vol sans mourir lâche son cavalier, puis reste à l’ordre pour y tomber', () => {
    const c = champ(coeur, [C('groupe', 'p', 20), C('groupe', 'h', 5, { mountId: 'm', altitude: EN_L_AIR }), C('groupe', 'm', 5, { ...VOL, riderId: 'h', altitude: EN_L_AIR, mountable: true }), C('ennemis', 'e', 35)]);
    c.b().order = ['p', 'h', 'e'];
    poserLEtat(c.ici('m'), 'inconscient', 1, c.cat, { auteur: null });
    checkBattleOver(c.banc.getState as never, c.banc.setState as never);
    expect([c.ici('h').mountId, c.ici('m').altitude, c.b().order.includes('m')]).toEqual([undefined, EN_L_AIR, true]);
  });
  it('en l’air, il ne se met pas en selle au sol, ni un cavalier ne quitte sa monture', () => {
    const c = champ(coeur, [C('groupe', 'h', 5, { ...VOL, altitude: EN_L_AIR }), C('groupe', 'm', 6, { mountable: true, size: 'grande' }), C('ennemis', 'e', 35)]);
    c.banc.getState().monterEnSelle('m');
    expect(c.ici('h').mountId).toBeUndefined();
    const enSelle = champ(coeur, [C('groupe', 'h', 5, { mountId: 'm', altitude: EN_L_AIR }), C('groupe', 'm', 5, { ...VOL, riderId: 'h', altitude: EN_L_AIR, mountable: true, size: 'grande' }), C('ennemis', 'e', 35)]);
    expect(actionGate('pied-a-terre', { active: enSelle.ici('h'), battle: enSelle.b(), scene: enSelle.banc.getState().scene, gameTime: 0, catalogue: enSelle.cat })).toEqual({ ok: false, reason: { motif: 'enVol', qui: 'h' } });
  });
  it('même immobile, son tir en vol prend le malus, celui d’un volant posé non', () => {
    const c = champ(coeur, [C('groupe', 'h', 5, { ...VOL, altitude: EN_L_AIR, weapons: [ARC] }), C('ennemis', 'e', 10)]);
    const ligne = () => attackEnv(c.banc.getState as never, c.ici('h'), c.ici('e'), ARC, { tirImmobile: true }).env.find((l) => l.ref?.id === 'tir-en-vol');
    expect(ligne()).toMatchObject(coeur === '5e' ? { dr: -2 } : { value: -20 });
    delete c.ici('h').altitude;
    expect(ligne()).toBeUndefined();
  });
  it.each(['inconscient', 'empetre'])('au début de son tour, qui ne peut plus voler (%s) tombe de la hauteur réglée', (etat) => {
    const c = champ(coeur, [C('groupe', 'p', 20), C('groupe', 'h', 5, { ...VOL, altitude: EN_L_AIR }), C('ennemis', 'e', 35)]);
    poserLEtat(c.ici('h'), etat, 1, c.cat, { auteur: null });
    c.b().acted = true;
    c.banc.getState().terminerLeTour();
    expect(c.ici('h').altitude).toBeUndefined();
    expect(c.b().log.map((l) => l.entree)).toContainEqual(expect.objectContaining({ geste: { verbe: 'tomberDuCiel', metres: 6 } }));
  });
  it('l’IA volante joue son tour et reste en l’air face à un archer, se pose sinon', () => {
    for (const [weapons, altitude] of [[[ARC], EN_L_AIR], [[EPEE], undefined]] as const) {
      const c = champ(coeur, [C('ennemis', 'e', 5, VOL), C('groupe', 'h', 30, { aiControlled: true, weapons })], plaine(8));
      tourDeLIA(c, 'e');
      expect(c.ici('e').pos!.x).toBeGreaterThan(8);
      expect(c.ici('e').altitude).toBe(altitude);
    }
  });
  it('la même portée pour l’aperçu et pour l’IA', () => {
    const c = champ(coeur, [C('groupe', 'h', 5, VOL)], plaine(8));
    const h = c.ici('h');
    const lue = reachable(c.banc.getState().scene!, h.pos!, mountMovement(c.b(), h, 2, c.cat), moveEnv(c.banc.getState().scene, c.b(), h, c.cat), c.cat);
    expect([...computeMoveReach(c.banc.getState as never)].sort()).toEqual([...lue].sort());
  });
});

it('la save relue garde le vol et l’eau de ses combattants (#7378)', () => {
  const banc = ouvrirLeBanc({ etat: { party: ['h', 'n'].map((id) => combattantDeTest({ id, camp: 'groupe' })) } });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  const de = (id: string) => banc.getState().battle!.combatants.find((x) => x.id === id)!;
  Object.assign(de('h'), { altitude: EN_L_AIR });
  Object.assign(de('n'), { dansLEau: true });
  const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-12-24T00:00:00.000Z')), null);
  if (typeof lue === 'string') throw new Error(lue);
  const lire = (id: string) => chargerLaSave(lue).etat.battle!.combatants.find((x) => x.id === id);
  expect([lire('h')?.altitude, lire('n')?.dansLEau]).toEqual([EN_L_AIR, true]);
});
