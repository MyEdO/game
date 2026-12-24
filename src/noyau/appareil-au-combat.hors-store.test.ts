/**
 * L'appareil de la voie aérienne en bataille : décoller, se poser, rester au sol, encaisser au contact, tenir la portée.
 * DPG 28 l.23 ; DPG 29 l.21, l.58 ; #7421
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { recomputeLoadout } from '../engine/items';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import { M, maison, villeDe } from '../scenes/fixtures/villeDEssai.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { offresDeLActif } from './actionRegistry';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { humanizeRefus } from './codex/refus';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { runEnemyAI } from './combatFlow';
import { cliquerSurLeCombattant } from './combatOrParty';
import { arena } from './mapSpec';
import { avecRencontres, type AuthoredEnemy } from './monde/encounterAuthoring';
import { distanceDeCombat } from './monde/lineOfSight';
import { translaterFormation } from './monde/shipPostes';
import { spawnEnemy } from './monde/spawn';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { decalage } from './translationDeLaScene';

const COQUE = 'enemy-e-0', PILOTE = 'enemy-e-1', SERVANT = 'enemy-e-2', VOISIN = 'enemy-e-3';
const PILOTAGE = 60;
const DECOLLAGE = PILOTAGE + 20;

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const heros = () => g().battle!.combatants.find((c) => c.id === g().party[0].id)!;
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const altitudes = () => [COQUE, PILOTE, SERVANT].map((id) => lu(id).altitude);
const offertes = () => {
  const s = g();
  const active = s.battle!.combatants.find((c) => c.id === s.battle!.order[s.battle!.turn])!;
  return offresDeLActif({ scene: s.scene, active, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).filter((o) => o.gate.ok).map((o) => o.actionId).filter((id) => id === 'decollage' || id === 'atterrissage');
};
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** Le soldat du groupe face à `vehicule` authoré à `altitude`, un pilote et un arbalétrier à bord, un voisin au sol. */
function lancer({ vehicule = 'dirigeable-moyen', altitude, side = 'ennemi', x = 20 }: { vehicule?: string; altitude?: number; side?: AuthoredEnemy['side']; x?: number } = {}): void {
  const marin = (skills: object[], pos: { x: number; y: number }, plus: object = {}) => ({
    statblock: { type: 'statblock', label: 'Aérostier', char: { initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 40 }, skills, traits: [{ id: 'a-distance', arg: 'arbalete', value: 8, range: 60 }] },
    pos, side, ...plus,
  });
  const scene = avecRencontres(arena({ id: 'champ', label: 'Champ', w: 60, h: 20, heroStart: { x: 40, y: 8 } }), [{
    id: 'e', enemies: [
      { vehicule: { id: vehicule }, label: 'Appareil', pos: { x, y: 8 }, facing: 'E', side, crewIds: [PILOTE, SERVANT], ...(altitude ? { altitude } : {}) },
      marin([{ id: 'voile', spec: 'aeronef', value: PILOTAGE }, { id: 'savoir', spec: 'ingenierie', value: 40 }], { x, y: 8 }, { station: { id: 'pont' } }),
      marin([], { x, y: 8 }, { station: { id: 'pont' } }),
      marin([], { x: 34, y: 14 }),
      marin([], { x: 58, y: 18 }, { side: 'ennemi' }),
    ] as never,
  }]);
  banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
  recomputeLoadout(g().party[0]);
  g().lancerLaScene(scene);
  g().lancerLeCombat('e');
  lancerLeRoundDu(banc);
  banc.abandonner();
}
/** Joue `geste`, chaque d100 à `d100`. */
const jouer = (d100: number, geste: () => void): void => lesDesA(1, d100, () => { geste(); draineCascade(banc.getState); });

describe('décoller et se poser', () => {
  it.each([['le pilote', PILOTE], ['la coque', COQUE]])('%s décolle à l’altitude de croisière, au Test réussi, de son Mouvement', (_, qui) => {
    lancer({ side: 'allie' });
    aLui(qui);
    expect(offertes()).toEqual(['decollage']);
    jouer(DECOLLAGE - 10, () => g().decoller());
    expect(altitudes()).toEqual([100, 100, 100]);
    expect(g().battle).toMatchObject({ acted: false });
    expect(g().battle!.movementUsed).toBeGreaterThan(0);
    jouer(1, () => g().sePoser());
    expect(altitudes(), 'le Mouvement est pris').toEqual([100, 100, 100]);
  });

  it('raté, il reste au sol, le Mouvement pris', () => {
    lancer({ side: 'allie' });
    aLui(PILOTE);
    jouer(DECOLLAGE + 1, () => g().decoller());
    expect(altitudes()).toEqual([undefined, undefined, undefined]);
    expect(g().battle!.movementUsed).toBeGreaterThan(0);
  });

  it('se pose au Test réussi, reste en vol au Test raté', () => {
    lancer({ side: 'allie', altitude: 60 });
    expect(altitudes(), 'posé en vol par son auteur').toEqual([60, 60, 60]);
    aLui(PILOTE);
    expect(offertes()).toEqual(['atterrissage']);
    jouer(DECOLLAGE + 1, () => g().sePoser());
    expect(altitudes()).toEqual([60, 60, 60]);
    aLui(PILOTE);
    jouer(DECOLLAGE - 10, () => g().sePoser());
    expect(altitudes()).toEqual([undefined, undefined, undefined]);
  });

  it('une case tenue au sol refuse l’atterrissage, rien n’est dépensé', () => {
    lancer({ side: 'allie', altitude: 60 });
    lu(VOISIN).pos = { ...lu(COQUE).pos! };
    aLui(PILOTE);
    jouer(1, () => g().sePoser());
    expect(g().refus?.raison).toEqual({ motif: 'pose', pose: 'occupee', navire: 'Appareil' });
    expect([altitudes(), g().battle!.movementUsed]).toEqual([[60, 60, 60], 0]);
  });

  it('ni qui ne sait pas piloter, ni l’équipage d’un navire', () => {
    lancer({ side: 'allie' });
    aLui(SERVANT);
    expect(offertes()).toEqual([]);
    lancer({ side: 'allie', vehicule: 'cogue' });
    aLui(PILOTE);
    expect(offertes()).toEqual([]);
  });

  it('au sol, il ne manœuvre ni n’avance, et le dit ; en vol, il manœuvre', () => {
    lancer({ side: 'allie' });
    aLui(PILOTE);
    g().manoeuvrerLeNavire(PILOTE);
    const raison = { motif: 'auSol', qui: 'Appareil' } as const;
    expect([g().refus?.raison, g().pendingShipManeuver]).toEqual([raison, null]);
    expect(humanizeRefus(raison as never, g().catalogue)).toContain('au sol');
    expect([g().avancerLeNavire(COQUE, 3), lu(COQUE).pos!.x]).toEqual([0, 20]);
    aLui(PILOTE);
    jouer(1, () => g().decoller());
    g().manoeuvrerLeNavire(PILOTE);
    expect(g().pendingShipManeuver?.shipId).toBe(COQUE);
    expect(g().avancerLeNavire(COQUE, 3)).toBe(3);
    expect([COQUE, PILOTE].map((id) => lu(id).pos!.x)).toEqual([23, 23]);
  });
});

describe('en vol, l’appareil ne rencontre que ce qui est à son altitude', () => {
  /** La coque à x = 20, taille 3, cap E ; une cogue du large à x = 26, à `altitude` pieds. */
  const face = (altitude?: number) => {
    lancer({ side: 'allie', altitude: 60 });
    g().battle!.combatants.push({ ...spawnEnemy({ vehicule: 'cogue' }, 'autre', { x: 26, y: 8 }), ...(altitude ? { altitude } : {}) });
    lu(VOISIN).pos = { x: 24, y: 8 };
  };
  /** La ville d'essai, au déplacement libre, une maison sur la route de la coque. */
  const enVille = () => banc.setState({ scene: { ...villeDe([maison('m', [24 * M, 4 * M, 29 * M, 13 * M])]), deplacement: 'libre' } });
  const avancer = (n: number) => [g().avancerLeNavire(COQUE, n), lu(COQUE).pos!.x];

  it('il survole coque, corps et vide du sol ; à la même altitude, il percute', () => {
    face();
    const pv = lu('autre').wounds.current;
    expect(avancer(6)).toEqual([6, 26]);
    expect([lu(PILOTE).pos!.x, lu('autre').wounds.current]).toEqual([26, pv]);
    face();
    const scene = g().scene!;
    banc.setState({ scene: { ...scene, layers: scene.layers.map((l) => ({ ...l, tiles: l.tiles.map(() => 'vide') })) } });
    expect(avancer(3), 'aucune case au sol').toEqual([3, 23]);
    face(60);
    expect(avancer(6), 'bord à bord').toEqual([3, 23]);
    expect(lu('autre').wounds.current).toBeLessThan(pv);
  });

  it('au déplacement libre, il survole les corps et le bâti, s’arrête à qui vole avec lui', () => {
    face();
    enVille();
    expect(avancer(4)).toEqual([4, 24]);
    face();
    enVille();
    lu(VOISIN).pos = { x: 2, y: 2 };
    for (const c of [COQUE, PILOTE, SERVANT]) delete lu(c).altitude;
    expect(translaterFormation(g().battle!.combatants, g().scene, [COQUE, PILOTE, SERVANT], decalage(4, 0)), 'au sol, la maison l’arrête').toBeNull();
    face();
    enVille();
    lu(VOISIN).altitude = 60;
    expect(avancer(4)[0]).toBeLessThan(4);
  });
});

describe('les distances d’une grande coque se prennent de bord à bord', () => {
  it('chacun se tourne vers la coque dont le bord est le plus proche, non vers le corps dont l’ancre l’est', () => {
    lancer({ side: 'allie' });
    const soi = heros();
    const loin = { ...spawnEnemy({ ref: 'humain' }, 'loin', { x: 30, y: 13 }) };
    const coque = spawnEnemy({ vehicule: 'dirigeable-grand' }, 'coque', { x: 23, y: 8 });
    soi.pos = { x: 29, y: 8 };
    banc.setState({ battle: { ...g().battle!, combatants: [soi, loin, coque] } });
    g().orienterLesCombattants();
    expect(g().facing[soi.id]).toBe('O');
  });

  it('l’embuscade en mer arrête l’assaillant à 75 m du bord de sa cible (MDG 12 l.401)', () => {
    const coque = (x: number, side: AuthoredEnemy['side']) => ({ vehicule: { id: 'dirigeable-grand' }, label: 'Coque', pos: { x, y: 8 }, facing: 'N', side });
    const scene = avecRencontres(arena({ id: 'mer', label: 'Mer', w: 60, h: 20, heroStart: { x: 50, y: 18 } }), [{ id: 'e', surprise: 'groupe', enemies: [coque(40, 'ennemi'), coque(5, 'allie')] as never }]);
    scene.metresPerTile = 10;
    banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
    recomputeLoadout(g().party[0]);
    g().lancerLaScene(scene);
    g().lancerLeCombat('e');
    draineCascade(banc.getState);
    expect(distanceDeCombat(g().scene, lu(COQUE), lu(PILOTE), g().catalogue)).toBe(8);
  });

  it('l’embuscade en mer emmène l’équipage de l’assaillant avec sa coque', () => {
    const coque = (x: number, side: AuthoredEnemy['side'], plus: object = {}) => ({ vehicule: { id: 'cogue' }, label: 'Coque', pos: { x, y: 8 }, facing: 'N', side, ...plus });
    const marin = { statblock: { type: 'statblock', label: 'Marin', char: { initiative: 30 } }, pos: { x: 41, y: 9 }, side: 'ennemi' };
    const scene = avecRencontres(arena({ id: 'mer', label: 'Mer', w: 60, h: 20, heroStart: { x: 50, y: 18 } }), [{ id: 'e', surprise: 'groupe', enemies: [coque(40, 'ennemi', { crewIds: [PILOTE] }), marin, coque(5, 'allie')] as never }]);
    scene.metresPerTile = 10;
    banc.setState({ party: groupeDeScenario(idsDeTest, 'soldat') });
    recomputeLoadout(g().party[0]);
    g().lancerLaScene(scene);
    g().lancerLeCombat('e');
    draineCascade(banc.getState);
    expect([COQUE, PILOTE].map((id) => lu(id).pos)).toEqual([{ x: 15, y: 8 }, { x: 16, y: 9 }].map((p) => expect.objectContaining(p)));
  });
});

describe('la mêlée contre un appareil', () => {
  /** Le coup de `qui` sur la coque, son d100 à `jet`. */
  const frapper = (qui: string, jet: number) => {
    aLui(qui);
    cliquerSurLeCombattant(banc.getState, COQUE, { confirm: true });
    if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', COQUE);
    g().jetLancer('attaque');
    g().jetImposerLeResultat('attaque', jet);
    return g().pendingAttack!.result!;
  };
  const auPied = (vehicule: string, altitude?: number) => { lancer({ vehicule, altitude }); heros().pos = { ...lu(COQUE).pos!, x: lu(COQUE).pos!.x - 1 }; };
  const immobile = expect.objectContaining({ label: 'Défenseur immobile (−10 DR)', dr: 10 });

  it.each(['dirigeable-moyen', 'gyrocoptere'])('%s posé compte −10 DR sans jeter, dit au détail ; l’attaque ratée de peu porte', (vehicule) => {
    auPied(vehicule);
    const reussi = frapper(heros().id, 11)!;
    expect(reussi.attackerDetail!.modsDR).toContainEqual(immobile);
    expect([reussi.hit, reussi.defenderRoll]).toEqual([true, undefined]);
    expect(reussi.netSL).toBeGreaterThanOrEqual(10);
    auPied(vehicule);
    expect(frapper(heros().id, 94)).toMatchObject({ hit: true, attackerDetail: { success: false } });
  });

  it.each(['charrette', 'cogue'])('%s garde sa règle : aucune ligne, l’attaque ratée manque', (vehicule) => {
    auPied(vehicule);
    expect(frapper(heros().id, 11)!.attackerDetail!.modsDR ?? []).not.toContainEqual(immobile);
    auPied(vehicule);
    expect(frapper(heros().id, 94)!.hit).toBe(false);
  });

  it('un ennemi monté à bord frappe la coque en vol ; un occupant du même camp non', () => {
    lancer({ altitude: 60, side: 'allie' });
    const intrus = lu(PILOTE);
    aLui(PILOTE);
    cliquerSurLeCombattant(banc.getState, COQUE, { confirm: true });
    expect([g().pendingAttack, g().pendingMountTarget]).toEqual([null, null]);
    lancer({ altitude: 60 });
    const soldat = heros();
    Object.assign(soldat, { pos: { ...lu(COQUE).pos! }, station: intrus.station });
    lu(COQUE).crewIds = [...lu(COQUE).crewIds!, soldat.id];
    soldat.altitude = 60;
    expect(frapper(soldat.id, 11)).toMatchObject({ hit: true, attackerDetail: { modsDR: expect.arrayContaining([immobile]) } });
  });
});

describe('le tour d’un appareil ennemi', () => {
  const tour = (d100 = 1): void => { aLui(COQUE); jouer(d100, () => runEnemyAI(banc.getState, banc.setState, COQUE)); };
  const etat = () => ({ x: lu(COQUE).pos!.x, altitude: lu(COQUE).altitude });

  it('le groupe à portée des arbalètes de son bord : il tient sa place, en vol, et l’arbalétrier tire', () => {
    lancer({ altitude: 60, x: 24 });
    tour();
    expect(etat()).toEqual({ x: 24, altitude: 60 });
    aLui(SERVANT);
    runEnemyAI(banc.getState, banc.setState, SERVANT);
    expect(g().battle!.tourEnCours?.suite?.geste, 'le tir déclaré').toMatchObject({ kind: 'frappe', cibleId: heros().id });
  });

  it('il juge sa portée de bord à bord : à soixante mètres d’une grande coque, il tient sa place', () => {
    const face = (x: number) => {
      lancer({ vehicule: 'dirigeable-grand', altitude: 60, x: 2 });
      heros().pos = { x: 58, y: 2 };
      g().battle!.combatants.push({ ...spawnEnemy({ vehicule: 'dirigeable-grand' }, 'autre', { x, y: 8 }), kind: 'heros', altitude: 60 });
      tour();
      return etat().x;
    };
    expect(face(35)).toBe(2);
    expect(face(37)).toBeGreaterThan(2);
  });

  it('hors de portée, il approche du groupe au sol', () => {
    lancer({ altitude: 60, x: 2 });
    tour();
    expect(etat().x).toBeGreaterThan(2);
    expect(etat().altitude).toBe(60);
  });

  it('au sol et valide, il décolle ; sans plafond, il reste', () => {
    lancer({ x: 24 });
    tour();
    expect(etat()).toEqual({ x: 24, altitude: 100 });
    lancer({ x: 24 });
    lu(COQUE).critEntriesSuffered = Array.from({ length: 20 }, () => 'ballon-aerien');
    tour();
    expect(etat()).toEqual({ x: 24, altitude: undefined });
  });
});
