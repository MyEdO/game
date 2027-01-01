/**
 * Au déplacement libre (#7456), la Ligne de Vue, le couvert, les zones, la Dispersion et ce que le groupe voit se lisent au
 * bâti, en formes exactes. LDB 13 l.114 ; LDB 14 l.72-86, l.140-149 ; LDB 48 l.284 ; LDB 85 l.331
 */
import { positionPosee } from './monde/poseDuCorps';
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { scatter } from '../engine/scatter';
import type { Combatant } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { bus, EVT } from './bus';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyZoneCrossings } from './combatPlacement';
import type { BattleState } from './etatDeBataille';
import { moveEnv } from './monde/combatGeometry';
import { bornesDeLaScene, espaceDeLaScene, pointDeChute } from './monde/espaceDeLaScene';
import {
  corpsInterposes,
  couvertDuCoup,
  lineOfSightCover,
  pointVise,
  SANS_VOILE,
  smokeZone,
} from './monde/lineOfSight';
import { baieDeLaPorte, cat, en, M, maison, villeDe } from '../scenes/fixtures/villeDEssai.testkit';
import { basculerLaPorteBatie } from './monde/gestesDePorte';
import { type Scene, type SceneEntity } from './monde/scene';
import { casesCouvrent, casesDeLaZdE, clampZoneTiles, discTiles, wallTiles, zoneTraversee, type BattleZone } from './monde/zones';
import { connaissanceDuGroupe, corpsEnVue } from './visionDuGroupe';
import { surLOccupant, traverseeGardee } from './monde/zones.testkit';
import { computeStateVisible, exploreAvec, type VisionInput } from './visionState';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const libre = (s: Scene): Scene => ({ ...s, deplacement: 'libre', encounters: testScene().encounters });
const bati = (...args: Parameters<typeof villeDe>) => libre(villeDe(...args));
type Lieu = { x: number; y: number; z?: number };
const vue = (scene: Scene, de: Lieu, vers: Lieu, corps: Lieu[] = []) => lineOfSightCover(scene, de, vers, corps, SANS_VOILE, cat);
const vues = (scene: Scene, de: Lieu, ...vers: Lieu[]) => vers.map((v) => { const { blocked, cover } = vue(scene, de, v); return blocked ? 'cachée' : cover; });
const decor = (id: string, p: Lieu): SceneEntity => ({ id: `d-${id}`, kind: 'prop', pos: { x: p.x, y: p.y }, decor: { id } }) as SceneEntity;
const pose = (scene: Scene, p: Lieu, over: Partial<Combatant> = {}): Combatant => combattantDeTest({ ...over, pos: positionPosee(scene, p, cat) } as Partial<Combatant>);

const M_10_20 = [10, 10, 20, 16];

describe('le regard', () => {
  it('au coin d’un mur, voit, voit à couvert, puis ne voit plus', () => {
    const scene = bati([maison('m', M_10_20)]), oeil = en(5, 17);
    expect(vues(scene, oeil, en(9, 9), en(12.3, 15), en(9.3, 5), en(15, 8))).toEqual(['none', 'cachée', 'none', 'cachée']);
    // De (8, 5) vers le sud, le long du mur ouest à x = 10, la maison prend la silhouette par degrés.
    const rasant = [9.2, 10.1, 10.5, 11].map((x) => vues(scene, en(8, 5), en(x, 18))[0]);
    expect(rasant).toEqual(['none', 'none', 'totale', 'cachée']);
  });

  it('passe une porte ouverte, pas la porte fermée ; à 0,3 m du montant, voit encore dedans', () => {
    const scene = bati([maison('m', [10, 10, 22, 20], [0])]), { porte, x } = baieDeLaPorte(scene), ouverte = basculerLaPorteBatie(scene, porte);
    const dedans = en(x, 13);
    expect([scene, ouverte].map((s) => vues(s, en(x, 7), dedans)[0])).toEqual(['cachée', 'none']);
    const montant = x - porte.largeur / 2;
    // L'œil à 0,3 m en deçà du montant, contre la façade : il voit la moitié du battant ouverte, et rien de l'autre côté du mur.
    expect(vues(ouverte, en(montant - 0.3, 9), en(x + 0.5, 12), en(montant - 1.5, 12))).toEqual(['none', 'cachée']);
  });

  it('passe une vitre à hauteur d’œil, à couvert de l’allège', () => {
    const m = maison('m', [10, 10, 22, 20]), scene = bati([{ ...m, batisseur: { ...m.batisseur!, sansFenetres: undefined } as typeof m.batisseur }]);
    const vitres = espaceDeLaScene(scene, cat).bati.vitres.get('m')!, rez = vitres.filter((v) => v.bas < 1.7 && v.haut > 1.7 && Math.abs(v.a.y - 10) < 0.3 && Math.abs(v.b.y - 10) < 0.3);
    expect(rez.length).toBeGreaterThan(0);
    const { a, b, bas } = rez[0], x = (a.x + b.x) / 2;
    expect(bas).toBeGreaterThan(0.86);
    expect(vues(scene, en(x, 8.5), en(x, 11.5))).toEqual(['totale']);
    const sansVitre = bati([m]);
    expect(vues(sansVitre, en(x, 8.5), en(x, 11.5))).toEqual(['cachée']);
  });

  it('un plancher cache, sauf par sa trémie, et l’allège d’une fenêtre d’étage cache la rue', () => {
    const scene = bati([maison('m', [10, 10, 22, 20])]), [trou] = espaceDeLaScene(scene, cat).bati.plans[0].planchers[1].trous;
    const tremie = { x: trou.reduce((s, p) => s + p.x, 0) / trou.length, y: trou.reduce((s, p) => s + p.y, 0) / trou.length };
    expect(vues(scene, en(18, 15, 1), en(18, 14.5), en(18, 13.6, 1), en(18, 6))).toEqual(['cachée', 'none', 'cachée']);
    expect(vues(scene, en(tremie.x, tremie.y, 1), en(tremie.x, tremie.y))).toEqual(['none']);
  });

  it('du chemin de ronde, voit la rue par-dessus le parapet, qui y couvre', () => {
    const tour = (id: string, contour: number[], plus: object = {}) => {
      const e = maison(id, contour, [2]);
      return { ...e, batisseur: { ...e.batisseur!, floors: 3, story: 3.4, h: 10.2, ...plus } as typeof e.batisseur };
    };
    const scene = bati([tour('ouest', [10, 10, 17, 17], { courtines: [{ vers: 'est' }] }), tour('est', [35, 10, 42, 17])]);
    const ronde = en(26, 12.4, 2), pres = en(26, 4), rue = en(26, 1), derriere = en(26, 20);
    expect(vues(scene, ronde, rue, pres, derriere)).toEqual(['none', 'moyenne', 'cachée']);
    expect(vue(scene, rue, ronde)).toEqual({ blocked: false, cover: 'totale' });
    // Qui ne se sert pas de la Structure n'en a pas le couvert, et elle arrête toujours le tir. AA 76 l.15
    const nu = (de: Lieu, vers: Lieu) => lineOfSightCover(scene, de, vers, [], SANS_VOILE, cat, true);
    expect(nu(rue, ronde)).toEqual({ blocked: false, cover: 'none' });
    expect(nu(rue, derriere).blocked).toBe(true);
    // La courtine porte la ronde : au sol, on ne voit pas au travers.
    expect(vues(scene, rue, derriere)).toEqual(['cachée']);
  });

  it('un décor couvre selon son sommet et sa matière, un décor plein plus haut qu’un homme cache', () => {
    const nue = bati([]), avec = (id: string) => ({ ...nue, entities: [...nue.entities, decor(id, en(20, 20))] });
    const [de, vers] = [en(16, 20), en(22, 20)];
    expect(['tonneau', 'haie-vive', 'statue', 'four-a-pain'].map((id) => vues(avec(id), de, vers)[0])).toEqual(['none', 'imparfaite', 'totale', 'cachée']);
    expect(lineOfSightCover(avec('statue'), de, vers, [], SANS_VOILE, cat, true), 'un décor n’est pas une Structure').toEqual({ blocked: false, cover: 'totale' });
    // La caisse a 0,92 m : de loin, elle cache la taille de qui est derrière ; de près, l'œil passe au-dessus.
    expect([en(8, 20), en(16, 20)].map((oeil) => vues(avec('caisse'), oeil, en(20.8, 20))[0])).toEqual(['moyenne', 'none']);
    // Un décor posé en route, qu'un corps traverse, couvre aussitôt.
    expect([nue, avec('tas-foin')].map((scene) => vues(scene, en(8, 20), en(20.8, 20))[0])).toEqual(['none', 'imparfaite']);
    expect(espaceDeLaScene(avec('caisse'), cat).separe({ ...en(19, 20), h: 0 }, { ...en(21, 20), h: 0 })).toBe(false);
  });

  it('un corps interposé couvre sans arrêter, ni celui qui se tient là', () => {
    const scene = bati([]), de = en(5, 5), vers = en(15, 5);
    const corps = (x: number, y: number) => corpsInterposes([pose(scene, en(x, y))]);
    expect([corps(14, 5), corps(14, 6), corps(15, 5), corps(5, 5)].map((c) => vue(scene, de, vers, c))).toEqual([
      { blocked: false, cover: 'imparfaite' }, { blocked: false, cover: 'none' }, { blocked: false, cover: 'none' }, { blocked: false, cover: 'none' },
    ]);
  });

  it('vise le corps à sa Taille, et juge de même le coup', () => {
    const scene = bati([maison('m', M_10_20)]), geant = pose(scene, en(12, 8.8), { size: 'monstrueuse' });
    const voit = () => true;
    expect(pointVise(scene, { ...en(5, 5), size: 'moyenne' }, geant, voit, cat)).toMatchObject({ size: 'monstrueuse' });
    const homme = pose(scene, en(9.4, 9.4)), derriere = pose(scene, en(10.7, 9.6));
    expect(couvertDuCoup(scene, { pos: homme.pos! }, { pos: derriere.pos! }, false, cat)).toBe('none');
    expect(couvertDuCoup(scene, { pos: pose(scene, en(9.6, 11)).pos! }, { pos: pose(scene, en(10.5, 9.6)).pos! }, false, cat)).toBe('totale');
  });

  it('s’arrête à la fumée, traversée, dedans ou devant', () => {
    const scene = bati([]), nuage = smokeZone(en(10, 5), en(20, 5), 1.5, true, echelleDe(scene));
    const los = (de: Lieu, vers: Lieu) => lineOfSightCover(scene, de, vers, [], { fumee: nuage }, cat).blocked;
    expect([los(en(20, 0), en(20, 10)), los(en(20, 5), en(20, 10)), los(en(20, 10), en(20, 5)), los(en(15, 0), en(15, 10)), los(en(25, 0), en(25, 10)), los(en(8, 0), en(8, 10))])
      .toEqual([true, true, true, true, false, false]);
  });
});

const zone = (tiles: BattleZone['tiles'], over: Partial<BattleZone> = {}): BattleZone => ({ label: 'z', tiles, duration: { scale: 'rounds', left: 3 }, ...over });
describe('les zones', () => {
  const scene = bati([maison('m', M_10_20)]), echelle = echelleDe(scene);
  it('un disque ne prend pas la diagonale de son carré, ni l’étage du dessus', () => {
    const cases = casesDeLaZdE({ kind: 'disque', rayon: 1.5 }, en(0, 0), en(15, 13), undefined, scene);
    const dans = (p: Lieu) => casesCouvrent(cases, { pos: p }, scene, cat);
    expect([en(18, 13), en(18.01, 13), en(17, 15), en(17.2, 15.2), en(15, 13, 1)].map(dans)).toEqual([true, false, true, false, false]);
    expect(discTiles({ x: 0, y: 0 }, 1)).toHaveLength(9);
    expect(clampZoneTiles(discTiles(en(-20, -20), 1, 0, echelle), scene.dimensions)).toHaveLength(1);
  });

  it('une ligne a la largeur et la longueur de son sort, et part devant le lanceur', () => {
    const cases = casesDeLaZdE({ kind: 'ligne', longueur: 5, largeur: 1 }, en(0, 5), en(3, 5), undefined, scene);
    expect([en(0, 5), en(1, 5.9), en(1, 6.1), en(10, 5), en(10.1, 5)].map((p) => casesCouvrent(cases, { pos: p }, scene, cat))).toEqual([false, true, false, true, false]);
  });

  it('le mur de feu, épais d’un mètre, brûle qui le traverse sans s’y arrêter', () => {
    const mur = zone(wallTiles(en(0, 5), en(5, 5), 2, undefined, echelle));
    expect([en(5, 5), en(5.4, 6.9), en(5.6, 5), en(5, 7.1)].map((p) => casesCouvrent(mur.tiles, { pos: p }, scene, cat))).toEqual([true, true, false, false]);
    const traverse = (...path: Lieu[]) => zoneTraversee(mur, {}, path, scene, cat);
    expect([traverse(en(3, 5), en(7, 5)), traverse(en(3, 8), en(7, 8)), traverse(en(3, 4), en(3, 6)), traverse(en(7, 5))]).toEqual([true, false, false, false]);
    // De biais, le mur reste d'équerre sur l'axe du lanceur.
    const biais = wallTiles(en(0, 0), en(6, 3), 2, undefined, echelle);
    expect([en(6 - 0.8, 3 + 1.6), en(6 + 0.8, 3 + 1.6)].map((p) => casesCouvrent(biais, { pos: p }, scene, cat))).toEqual([true, false]);
  });

  it('un grand corps est pris quand son bord y est, à l’arrêt comme en chemin, jamais au départ de sa propre ligne (LDB 47 l.28)', () => {
    // Un corps monstrueux dépasse celui d'un homme de 1,84 m.
    const [homme, geant] = [{}, { size: 'monstrueuse' }] as const;
    const pris = (tiles: BattleZone['tiles'], ...p: Lieu[]) => p.map((pos) => [homme, geant].map((c) => casesCouvrent(tiles, { ...c, pos }, scene, cat)));
    expect(pris(discTiles(en(5, 5), 1, 0, echelle), en(6.9, 5), en(8.8, 5), en(8.9, 5))).toEqual([[true, true], [false, true], [false, false]]);
    const ligne = casesDeLaZdE({ kind: 'ligne', longueur: 5, largeur: 1 }, en(5, 5), en(8, 5), undefined, scene);
    expect(pris(ligne, en(5, 5), en(4, 5), en(10, 7.8), en(10, 7.9), en(16.8, 5), en(16.8, 7.8)))
      .toEqual([[false, false], [false, true], [false, true], [false, false], [false, true], [false, false]]);
    const mur = zone(wallTiles(en(0, 5), en(5, 5), 2, undefined, echelle)), disque = zone(discTiles(en(5, 5), 1, 0, echelle));
    const longe = (z: BattleZone, y: number) => [homme, geant].map((c) => zoneTraversee(z, c, [en(-5, y), en(15, y)], scene, cat));
    expect([longe(mur, 8), longe(mur, 9), longe(disque, 8.8), longe(disque, 8.9)]).toEqual([[false, true], [false, false], [false, true], [false, false]]);
  });

  it('un trajet au pied des marches traverse deux murs sans s’y arrêter : il subit l’un et teste l’autre', () => {
    const banc = ouvrirLeBanc(), mur = wallTiles(en(0, 5), en(5, 5), 2, undefined, echelle), e = pose(scene, en(7, 5), { id: 'e', camp: 'ennemis' });
    banc.setState({ scene, mode: 'battle', battle: {
      combatants: [e], order: ['e'], baseOrder: ['e'], turn: 0, round: 1, reachable: new Map(), log: [], over: null,
      zones: [zone(mur, { onCross: surLOccupant({ op: 'condition', id: { id: 'empoisonne' } }) }), zone(mur, { onCross: traverseeGardee({ characteristic: 'agilite', difficulty: 'intermediaire' }) })],
    } as unknown as BattleState });
    applyZoneCrossings(banc.getState, banc.setState, banc.getState().battle!.combatants[0], en(3, 5), [en(3, 5), en(7, 5)].map((p) => ({ ...p, z: 1, h: 0.2 })));
    draineEtapes(banc.getState, 20, poseSurDeNonTombe(4));
    const { combatants, log } = banc.getState().battle!;
    expect(hasCondition(combatants[0], 'empoisonne')).toBe(true);
    expect(log.filter((l) => l.entree.sorte === 'jet')).toHaveLength(1);
  });

  it('une barrière arrête le centre du corps, en disque', () => {
    const c = pose(scene, en(0, 0), { id: 'a' }), battle = { combatants: [c], zones: [zone(discTiles(en(5, 5), 1, 0, echelle), { barriere: {} })] } as unknown as BattleState;
    const env = moveEnv(scene, battle, c, cat);
    expect(env.blocked.size).toBe(0);
    expect(env.corps).toEqual([{ p: expect.objectContaining({ x: 5 / M, y: 5 / M }), rayonM: 2 - 0.36 }]);
  });
});

describe('la Dispersion', () => {
  const EST = catalogueDeTest({ 'dispersion.json': { id: 'dispersion', type: 'dispersion', label: 'Vers l’est', die: { n: 1, sides: 1 }, distance: { n: 2, sides: 10 }, entries: [{ id: 'est', min: 1, max: 1, depuis: 'cible', dx: 1, dy: 0 }] } });
  it('va jusqu’aux bornes de la marche, au-delà des dimensions de la scène', () => {
    const scene = bati([maison('m', [200, 10, 220, 20])]), bornes = bornesDeLaScene(scene, cat);
    const tombe = (de: Lieu, m: number) => scatter(de, de, 1, m, echelleDe(scene), bornes, EST).x * M;
    expect(scene.dimensions.w * M).toBe(60);
    expect(tombe(en(190, 5), 7.3)).toBeCloseTo(197.3, 9);
    expect(tombe(en(190, 5), 1000)).toBeCloseTo((bornes.x! + bornes.w) * M, 9);
    expect(bornesDeLaScene({ ...scene, deplacement: undefined }, cat)).toBe(scene.dimensions);
  });

  it('d’une arme lancée, la pose près de sa cible, hors des dimensions de la scène', () => {
    const scene = bati([maison('m', [200, 10, 220, 20])]), banc = ouvrirLeBanc(), chutes: Lieu[] = [];
    const arme = weaponFromItem(itemFromTrappingById('hache-de-lancer', idsDeTest)!);
    const [h, e] = [pose(scene, en(180, 5), { id: 'h', camp: 'groupe', weapons: [arme] }), pose(scene, en(190, 5), { id: 'e', camp: 'ennemis' })];
    banc.setState({ scene, mode: 'battle', battle: { combatants: [h, e], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 1, reachable: new Map(), log: [], over: null } as unknown as BattleState });
    const fin = bus.on(EVT.ANIM_FLOAT, ({ pos, kind }) => { if (kind === 'rate' && pos) chutes.push(pos); });
    seedBattleRng(20260627);
    const [lanceur, cible] = banc.getState().battle!.combatants;
    applyAttackResult(banc.getState, banc.setState, lanceur, cible, arme, { hit: false, attackerRoll: 88, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST }, { suite: { passe: PASSE } });
    draineEtapes(banc.getState, 20, poseSurDeNonTombe(4));
    fin();
    expect(chutes).toHaveLength(1);
    expect(Math.hypot(chutes[0].x * M - 190, chutes[0].y * M - 5)).toBeLessThanOrEqual(Math.SQRT2 * 10);
  });

  it('retombe à l’étage d’où l’on lançait, dans la rue au-delà de ses murs', () => {
    const scene = bati([maison('m', M_10_20)]);
    expect([en(16, 12), en(16, 5)].map((p) => pointDeChute(scene, p, en(12, 12, 1), cat).z)).toEqual([1, 0]);
  });

  it('sur une grille aussi : l’étage où il y a un plancher, la case nue du sol au-delà', () => {
    const scene = emptyScene('grille', 6, 6), tiles = scene.layers[0].tiles.map((t, i) => (i % 6 < 3 ? t : 'vide'));
    scene.layers.push({ ...scene.layers[0], z: 1, tiles, height: tiles.map(() => 3) });
    const chute = (x: number, z: number) => pointDeChute(scene, { x, y: 2 }, { x: 1, y: 2, z }, cat);
    expect([chute(2, 1), chute(4, 1), chute(2, 0)]).toEqual([{ x: 2, y: 2, z: 1 }, { x: 4, y: 2 }, { x: 2, y: 2 }]);
  });
});

describe('ce que voit le groupe', () => {
  const scene = bati([maison('m', M_10_20)]);
  const heros = (p: Lieu) => pose(scene, p, { id: 'h', camp: 'groupe' }), ennemi = pose(scene, en(15, 18), { id: 'e', camp: 'ennemis' });
  const etat = (p: Lieu, over: Partial<VisionInput> = {}) => ({
    catalogue: cat, scene, battle: { combatants: [heros(p), ennemi], zones: [] } as unknown as BattleState, party: [heros(p)], meneurChoisi: null, facing: {},
    partyPos: en(p.x, p.y), gameTime: 12 * 60, lightLevel: 1, explored: {}, ...over,
  }) as VisionInput & { explored: Record<string, string[]> };

  it('un ennemi derrière la maison se cache, puis se voit du coin ; les lieux restent connus', () => {
    const cache = etat(en(15, 5)), vu = etat(en(24, 17));
    expect([cache, vu].map((s) => corpsEnVue(s, ennemi))).toEqual([false, true]);
    expect([cache, vu].map((s) => connaissanceDuGroupe(s)(`${ennemi.pos!.x},${ennemi.pos!.y},0`))).toEqual(['explored', 'visible']);
    expect(exploreAvec(cache, computeStateVisible(cache))).toBeNull();
  });

  it('dans le noir, ne se voit que dans le rayon d’une flamme que rien ne cache', () => {
    const noir = (...entites: SceneEntity[]) => etat(en(24, 17), { scene: { ...scene, entities: [...scene.entities, ...entites] }, lightLevel: 0 });
    const lampe = (p: Lieu, radiusM = 8): SceneEntity => ({ ...decor('tonneau', p), light: { radiusM } }) as SceneEntity;
    expect([noir(), noir(lampe(en(17, 20))), noir(lampe(en(17, 28))), noir(lampe(en(15, 9), 12))].map((s) => corpsEnVue(s, ennemi))).toEqual([false, true, false, false]);
  });
});
