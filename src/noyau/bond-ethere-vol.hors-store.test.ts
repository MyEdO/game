/**
 * Bond, Éthéré et le Vol aux deux cœurs, sur des Traits et des règles de fixture : où va le corps, ce que l'IA en lit, le
 * tir sur qui vole et de qui vole, la chute de qui ne peut plus voler, la save relue en vol.
 * LDB 85 l.63, l.134, l.433-439 ; CRB 115 l.37, l.100, l.108-110 ; #7378
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeBandId } from '../engine/combat';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/conditions';
import { elanFixe } from '../engine/elan.testkit';
import { faitsDe } from '../engine/faits';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../engine/types';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { drainPendingLog } from './combatEffects';
import { desarconner } from './combat/desarconnement';
import { attackEnv, checkBattleOver, computeMoveReach, computeRunReach, runEnemyAI } from './combatFlow';
import { moveEnv } from './monde/combatGeometry';
import { lineOfSightCover } from './monde/lineOfSight';
import { reachable } from './monde/path';
import { emptyScene, type Scene } from './monde/scene';
import { mountMovement } from './mount';
import { refusDeCourse } from './refusDuTour';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { testScene } from '../scenes/test-fixture';

const COEURS = ['4e', '5e'] as const satisfies readonly Coeur[];
const QUAND_5E = { when: { coeur: '5e' }, source: sourceDuCoeur('5e') } as const;
const trait = (id: string, capabilities: object) => ({ id, type: 'traits', label: id, desc: '', source: sourceDuCoeur('4e'), capabilities });
/** Des fiches de fixture, de forme libre. */
const fiches = (...f: ({ id: string } & Record<string, unknown>)[]) => f;
const LIVRE = {
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', fiches(
    { id: 'tir-en-vol', type: 'regles', label: 'Tir en vol de fixture', desc: '', source: sourceDuCoeur('4e'),
      rangees: [{ id: 'tir-en-vol', label: 'En vol', famille: 'circonstance', valeur: -20 }],
      variants: [{ ...QUAND_5E, rangees: [{ id: 'tir-en-vol', label: 'En vol', famille: 'circonstance', dr: -2 }] }] },
  )),
  'traits.json': [...(BIBLIOTHEQUE['traits.json'] as readonly unknown[]),
    trait('bond-de-fixture', { leap: true }), trait('ethere-de-fixture', { traverseLesSolides: true }), trait('vol-de-fixture', { fly: true })],
};
const REGLES = { 'vol-hauteur-de-chute': 6 };
const CATALOGUES: Record<Coeur, Catalogue> = {
  '4e': composer(LIVRE, { regles: REGLES }), '5e': composer(LIVRE, { ...JEU_DE_TEST_5E.composition, regles: { ...JEU_DE_TEST_5E.composition.regles, ...REGLES } }),
};
const BOND = { traits: [{ id: 'bond-de-fixture' }] };
const ETHERE = { traits: [{ id: 'ethere-de-fixture' }] };
const VOL = { traits: [{ id: 'vol-de-fixture', value: 20 }] };

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 20, qualities: [] } as unknown as Weapon;
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const C = (kind: 'heros' | 'ennemi', id: string, x: number, over: object = {}): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, kind, ...(kind === 'heros' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos: { x, y: 10 }, movement: 4, characteristics: CHARS,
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
  banc.setState({ mode: 'battle', scene, party: combattants.filter((c) => c.kind === 'heros'), pendingCascade: null,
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
    const c = champ(coeur, [C('heros', 'h', 5, BOND), C('ennemi', 'e', 10)], plaine(8));
    const marche = computeMoveReach(c.banc.getState as never), course = computeRunReach(c.banc.getState as never);
    expect(['9,10', '11,10'].map((k) => marche.has(k))).toEqual([false, false]);
    expect(['8,10', '9,10', '10,10', '11,10'].map((k) => course.has(k))).toEqual([false, true, false, true]);
  });
  it('sans le Trait, la Course bute sur le mur', () => {
    const c = champ(coeur, [C('heros', 'h', 5)], plaine(8));
    expect(computeRunReach(c.banc.getState as never).has('9,10')).toBe(false);
  });
  it('la Charge de l’IA passe la rivière et frappe', () => {
    const c = champ(coeur, [C('ennemi', 'e', 5, BOND), C('heros', 'h', 11, { aiControlled: true })], plaine(8, 'eau'));
    tourDeLIA(c, 'e');
    expect(c.ici('e').pos).toMatchObject({ x: 10 });
    expect(c.b().log.filter((l) => l.actorId === 'e' && l.kind === 'charge')).toHaveLength(1);
  });
});

describe.each(COEURS)('Éthéré, au cœur %s (LDB 85 l.134 ; CRB 115 l.100)', (coeur) => {
  it('il marche au travers du mur sans s’y arrêter, la vue restant coupée', () => {
    const c = champ(coeur, [C('heros', 'h', 6, ETHERE), C('ennemi', 'e', 12)], plaine(8));
    const portee = computeMoveReach(c.banc.getState as never);
    expect(['8,10', '9,10'].map((k) => portee.has(k))).toEqual([false, true]);
    marcher(c, 9);
    expect(c.ici('h').pos).toMatchObject({ x: 9 });
    expect(lineOfSightCover(c.banc.getState().scene!, { x: 6, y: 10 }, { x: 12, y: 10 }, [], [], c.cat).blocked).toBe(true);
    const corporel = champ(coeur, [C('heros', 'h', 6)], plaine(8));
    expect(computeMoveReach(corporel.banc.getState as never).has('9,10')).toBe(false);
  });
  it('l’IA éthérée rejoint le héros de l’autre côté du mur et rend la main', () => {
    const c = champ(coeur, [C('ennemi', 'e', 6, ETHERE), C('heros', 'h', 10, { aiControlled: true })], plaine(8));
    tourDeLIA(c, 'e');
    expect(c.ici('e').pos!.x).toBe(9);
  });
});

describe.each(COEURS)('Le Vol, au cœur %s (LDB 85 l.433-439 ; CRB 115 l.108-110)', (coeur) => {
  it('au terme de son Mouvement le volant reste en l’air ou se pose ; sans Mouvement, il ne prend pas l’air', () => {
    const c = champ(coeur, [C('heros', 'h', 5, VOL), C('ennemi', 'e', 35)], plaine(8));
    c.banc.getState().basculerLeVol();
    expect(c.ici('h').enVol).toBeUndefined();
    expect(c.banc.getState().refus?.raison).toEqual({ motif: 'pasEnVol', qui: 'h' });
    marcher(c, 12);
    expect(c.ici('h')).toMatchObject({ pos: { x: 12 } });
    c.banc.getState().basculerLeVol();
    expect(c.ici('h').enVol).toBe(true);
    c.banc.getState().basculerLeVol();
    expect(c.ici('h').enVol).toBeUndefined();
  });
  it.each([[8, 6], [4, 20]])('qui commence en vol et se pose sur place a fini son Mouvement : ni marche, ni Course, ni nouvel envol (Mouvement %i, Vol %i)', (movement, value) => {
    const c = champ(coeur, [C('heros', 'h', 5, { movement, traits: [{ id: 'vol-de-fixture', value }], enVol: true }), C('ennemi', 'e', 35)]);
    const course = () => refusDeCourse(c.banc.getState().scene, c.b(), c.ici('h'), c.cat);
    c.banc.getState().basculerLeVol();
    expect(c.ici('h').enVol).toBeUndefined();
    expect([computeMoveReach(c.banc.getState as never).size, course()]).toEqual([0, { motif: 'mouvementEpuise', qui: 'h' }]);
    expect(c.b().acted).toBe(false);
    c.banc.getState().basculerLeVol();
    expect(computeMoveReach(c.banc.getState as never).size).toBe(0);
    c.b().acted = true;
    c.banc.getState().terminerLeTour();
    expect(c.b().atterri).toBeUndefined();
  });
  it('en vol, qui vole puis se pose ne marche ni ne court du reste', () => {
    const c = champ(coeur, [C('heros', 'h', 5, { ...VOL, enVol: true }), C('ennemi', 'e', 35)]);
    marcher(c, 7);
    c.banc.getState().basculerLeVol();
    expect([c.ici('h').enVol, computeMoveReach(c.banc.getState as never).size, refusDeCourse(c.banc.getState().scene, c.b(), c.ici('h'), c.cat)?.motif]).toEqual([undefined, 0, 'mouvementEpuise']);
  });
  it('désarçonné d’une monture en vol, le cavalier tombe une fois, de la hauteur du vol ; la monture vole encore', () => {
    const c = champ(coeur, [C('heros', 'p', 20), C('heros', 'h', 5, { mountId: 'm', enVol: true }), C('heros', 'm', 5, { ...VOL, riderId: 'h', enVol: true, mountable: true }), C('ennemi', 'e', 35)]);
    desarconner(c.banc.getState as never, c.banc.setState as never, c.ici('h'), 'monture');
    expect([c.ici('h').enVol, c.ici('h').mountId, c.ici('m').enVol]).toEqual([undefined, undefined, true]);
    expect(chutesDe(c)).toEqual([['h', 6]]);
    c.b().acted = true;
    c.banc.getState().terminerLeTour();
    expect(c.b().log.filter((l) => (l.entree as { geste?: { verbe: string } }).geste?.verbe === 'tomberDuCiel')).toEqual([]);
    expect(chutesDe(c)).toHaveLength(1);
  });
  it('la monture abattue en vol sans mourir lâche son cavalier, puis tombe à son tour', () => {
    const c = champ(coeur, [C('heros', 'p', 20), C('heros', 'h', 5, { mountId: 'm', enVol: true }), C('heros', 'm', 5, { ...VOL, riderId: 'h', enVol: true, mountable: true }), C('ennemi', 'e', 35)]);
    c.b().order = ['p', 'h', 'e'];
    poserLEtat(c.ici('m'), 'inconscient', 1, c.cat, { auteur: null });
    checkBattleOver(c.banc.getState as never, c.banc.setState as never);
    expect([c.ici('h').mountId, c.ici('m').enVol, c.b().order.includes('m')]).toEqual([undefined, true, true]);
  });
  it('en l’air, ni l’un ni l’autre ne se met en selle', () => {
    const c = champ(coeur, [C('heros', 'h', 5, { ...VOL, enVol: true }), C('heros', 'm', 6, { mountable: true, size: 'grande' }), C('ennemi', 'e', 35)]);
    c.banc.getState().monterEnSelle('m');
    expect([c.ici('h').mountId, c.banc.getState().refus?.raison]).toEqual([undefined, { motif: 'enVol', qui: 'h' }]);
  });
  it('qui commence en vol n’a que son Vol pour Mouvement', () => {
    const lent = { movement: 8, traits: [{ id: 'vol-de-fixture', value: 6 }] };
    const c = champ(coeur, [C('heros', 'sol', 5, lent), C('heros', 'air', 6, { ...lent, enVol: true })]);
    expect(mountMovement(c.b(), c.ici('air'), 2, c.cat)).toBe(3);
    expect(mountMovement(c.b(), c.ici('sol'), 2, c.cat)).toBeGreaterThan(3);
  });
  it('sa cible en vol recule d’une bande, et l’Extrême devient hors d’atteinte', () => {
    const { cat } = champ(coeur, [C('heros', 'h', 5)]);
    const bande = (m: number, enVol?: true) => rangeBandId(m, 20, 1, cat, undefined, { enVol });
    expect([bande(15), bande(15, true)]).toEqual(['moyenne', 'longue']);
    expect([bande(30), bande(30, true)]).toEqual(['longue', 'extreme']);
    expect([bande(50), bande(50, true)]).toEqual(['extreme', null]);
  });
  it('son tir en vol prend le malus, celui d’un volant posé non', () => {
    const c = champ(coeur, [C('heros', 'h', 5, { ...VOL, enVol: true, weapons: [ARC] }), C('ennemi', 'e', 10)]);
    const ligne = () => attackEnv(c.banc.getState as never, c.ici('h'), c.ici('e'), ARC).env.find((l) => l.ref?.id === 'tir-en-vol');
    expect(ligne()).toMatchObject(coeur === '5e' ? { dr: -2 } : { value: -20 });
    delete c.ici('h').enVol;
    expect(ligne()).toBeUndefined();
  });
  it.each(['inconscient', 'empetre'])('au début de son tour, qui ne peut plus voler (%s) tombe de la hauteur réglée', (etat) => {
    const c = champ(coeur, [C('heros', 'p', 20), C('heros', 'h', 5, { ...VOL, enVol: true }), C('ennemi', 'e', 35)]);
    poserLEtat(c.ici('h'), etat, 1, c.cat, { auteur: null });
    c.b().acted = true;
    c.banc.getState().terminerLeTour();
    expect(c.ici('h').enVol).toBeUndefined();
    expect(c.b().log.map((l) => l.entree)).toContainEqual(expect.objectContaining({ geste: { verbe: 'tomberDuCiel', metres: 6 } }));
  });
  it('l’IA volante joue son tour et reste en l’air face à un archer, se pose sinon', () => {
    for (const [weapons, enVol] of [[[ARC], true], [[EPEE], undefined]] as const) {
      const c = champ(coeur, [C('ennemi', 'e', 5, VOL), C('heros', 'h', 30, { aiControlled: true, weapons })], plaine(8));
      tourDeLIA(c, 'e');
      expect(c.ici('e').pos!.x).toBeGreaterThan(8);
      expect(c.ici('e').enVol).toBe(enVol);
    }
  });
  it('la même portée pour l’aperçu et pour l’IA', () => {
    const c = champ(coeur, [C('heros', 'h', 5, VOL)], plaine(8));
    const h = c.ici('h');
    const lue = reachable(c.banc.getState().scene!, h.pos!, mountMovement(c.b(), h, 2, c.cat), moveEnv(c.banc.getState().scene, c.b(), h, c.cat), c.cat);
    expect([...computeMoveReach(c.banc.getState as never)].sort()).toEqual([...lue].sort());
  });
});

it('la save relue garde le vol, l’escalade et l’eau de ses combattants (#7378)', () => {
  const banc = ouvrirLeBanc({ etat: { party: ['h', 'g', 'n'].map((id) => combattantDeTest({ id, kind: 'heros' })) } });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  const de = (id: string) => banc.getState().battle!.combatants.find((x) => x.id === id)!;
  Object.assign(de('h'), { enVol: true });
  Object.assign(de('g'), { escalade: { vers: { x: 7, y: 9 }, metres: 1.5 } });
  Object.assign(de('n'), { dansLEau: true });
  const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-12-24T00:00:00.000Z')), null);
  if (typeof lue === 'string') throw new Error(lue);
  const lire = (id: string) => chargerLaSave(lue).etat.battle!.combatants.find((x) => x.id === id);
  expect([lire('h')?.enVol, lire('g')?.escalade, lire('n')?.dansLEau]).toEqual([true, { vers: { x: 7, y: 9 }, metres: 1.5 }, true]);
});
