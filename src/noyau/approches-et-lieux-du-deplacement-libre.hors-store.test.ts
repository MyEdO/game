/**
 * Au déplacement libre (#7456), ce que l'IA ferme vers sa cible, la chute, les déclencheurs et les sièges suivent l'espace
 * de la ville, sur la rue du n° 48. LDB 15 l.12, l.35-41 ; LDB 62 l.161-162
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { makeRNG } from '../engine/dice';
import type { Combatant } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { boiteDe } from '../geometry/indexDeBoites';
import { testScene } from '../scenes/scene.testkit';
import { scenario as rueDu48 } from '../scenes/test-scenarios/rue-du-48';
import { ouvrirLeBanc } from './banc.testkit';
import { buildAiInput } from './combat/vueIA';
import { resolveMovement } from './combat/deplacement';
import { effetsDeLAppel } from './effetsDeLAppel';
import { sourcesPoseesDeLaScene } from './lumiereDeLaScene';
import { chooseEnemyAction } from './monde/ai';
import { movementRemaining } from './mount';
import { capacitesDuPas } from './aretes';
import { ebauchesDesCoins, grapheDesChemins, semerLesEbauches } from './monde/cheminsLibres';
import { entreDansLaZone, moveEnv } from './monde/combatGeometry';
import type { BattleState } from './etatDeBataille';
import { batiDeLaScene, espaceDeLaScene } from './monde/espaceDeLaScene';
import { corpsSolideEn } from './monde/exploreNav';
import { distanceDeContact } from './monde/footprint';
import { distanceDeCombat } from './monde/lineOfSight';
import { approcheUtile, distancesDeMarcheVers, distancesDeTirVers, manhattan, placesAPortee, reachable, tileFromKey, tileKey, type Pt } from './monde/path';
import { ouvrirLesPortesBaties } from './monde/gestesDePorte';
import { type Scene, type SceneEntity } from './monde/scene';
import { seatIsOccupiable, seatSlotsOf } from './monde/seating';
import { positionPosee } from './monde/poseDuCorps';
import { toucheLeBati } from './monde/volume/partsDesCases';
import { casesCouvrent, discTiles } from './monde/zones';

const cat = catalogueDuProcessus();
const M = 2;
let n = 0;
const fermee: Scene = rueDu48.construire(() => `e${n++}`, cat).scene;
const portesDuGreffe = espaceDeLaScene(fermee, cat).bati.portes.filter((p) => p.emprise === 'greffe-sud');
/** La rue, la porte du greffe et celles de ses pièces grandes ouvertes. */
const rue = ouvrirLesPortesBaties(fermee, portesDuGreffe);
const HOMME = espaceDeLaScene(rue, cat).pour(0.36);

const RUE = { x: 29.7, y: 41 }, PLUS_LOIN = { x: 34, y: 41 };
/** La chambre du deuxième étage du greffe, et le bord de la trémie de sa volée. */
const CHAMBRE = { x: 30.313, y: 38.733, z: 2 }, PRES_DE_LA_TREMIE = { x: 31.625, y: 36, z: 2 };
const cle = (p: Pt) => tileKey(p.x, p.y, p.z ?? 0);
const corps = (id: string, p: Pt, over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, ...over, pos: positionPosee(rue, p, cat) } as Partial<Combatant>);
const envDe = (mobile: Combatant, ...autres: Combatant[]) => moveEnv(rue, { combatants: [mobile, ...autres], zones: [] } as unknown as BattleState, mobile, cat);

describe('ce qui reste à fermer', () => {
  const mobile = corps('mobile', RUE);

  it('vaut le chemin au plus proche des buts, le même que cherché de chacun', () => {
    const buts = [PLUS_LOIN, CHAMBRE], reste = distancesDeMarcheVers(rue, buts, envDe(mobile), cat);
    const departs: Pt[] = [RUE, { x: 31.5, y: 37 }, { x: 31.5, y: 37, z: 1 }, { x: 33.5, y: 41.5 }, { x: 36, y: 42 }];
    for (const p of departs) {
      const couts = buts.map((b) => HOMME.cheminsDepuis(b).cout(p)! / M);
      expect(reste.vers(cle(p))).toBeCloseTo(Math.min(...couts), 6);
    }
    expect(departs.map((p) => reste.vers(cle(p))! < HOMME.cheminsDepuis(PLUS_LOIN).cout(p)! / M - 1e-6)).toEqual([false, false, true, false, false]);
  });

  it('vaut où qu’on le demande, quel que soit le premier point demandé', () => {
    const blocs = [0, 1, 2, 3].flatMap((i) => [0, 1, 2].map((j) => [[0, 0], [5 + i, 0], [5 + i, 4 + j], [0, 4 + j]].map(([x, y]) => ({ x: 9 * i + 2 * j + x, y: 8 * j + i + y }))));
    const passe = (a: { x: number; y: number }, b = a) => !blocs.some((c) => toucheLeBati(c, 0.36 ** 2, a, b));
    const graphe = grapheDesChemins({ rayonM: 0.36, tenir: (p) => (passe(p) ? { ...p, h: 0 } : null), droit: passe, monter: passe, enPente: () => false },
      semerLesEbauches(blocs.map((c) => [boiteDe(c, 1), () => ebauchesDesCoins(c, 0.36)] as const)));
    const points = [-2, 4.5, 7, 12.8, 21, 27].flatMap((y) => [-3, 7.5, 17, 26, 45].map((x) => ({ x, y, h: 0 }))).filter((p) => passe(p));
    const de = { x: 20, y: 30, h: 0 }, seul = graphe.cheminsDepuis([de]), coutDe = (p: typeof de) => { for (const pas = seul.vers(p); ;) { const { done, value } = pas.next(); if (done) return value!.cout; } };
    const vrais = points.map(coutDe);
    for (const cap of [0, points.length - 1]) {
      const onde = graphe.cheminsDepuis([de]);
      onde.coutVers(points[cap]);
      points.forEach((p, k) => expect(onde.coutVers(p)).toBeCloseTo(vrais[k], 6));
    }
  });

  it('se redemande sous le même environnement sans se confondre, et le départ n’y est qu’une fois', () => {
    const env = envDe(mobile), portee = (de: Pt, range: number) => reachable(rue, de, range, env, cat);
    expect(portee(RUE, 4)).toBe(portee(RUE, 4));
    expect([portee(RUE, 1).has(cle(PLUS_LOIN)), portee(RUE, 5).has(cle(PLUS_LOIN)), portee({ x: 27, y: 41 }, 5).has(cle(PLUS_LOIN))]).toEqual([false, true, false]);
    expect([PLUS_LOIN, { x: 32, y: 41 }].map((but) => distancesDeMarcheVers(rue, [but], env, cat).vers(cle(RUE))!)).toEqual([expect.closeTo(4.3, 6), expect.closeTo(2.3, 6)]);
    const depart = { x: 34.274092462769254, y: 43.64374678968566 };
    expect([...portee(depart, 2).keys()].filter((k) => manhattan(tileFromKey(k), depart, echelleDe(rue)) < 0.005)).toEqual([cle(depart)]);
  });

  it('contourne les corps, et n’est rien là où l’on ne va pas', () => {
    const garde = corps('garde', { x: 32, y: 41 }), droit = distancesDeMarcheVers(rue, [PLUS_LOIN], envDe(mobile), cat).vers(cle(RUE))!;
    expect(droit).toBeCloseTo(PLUS_LOIN.x - RUE.x, 6);
    expect(distancesDeMarcheVers(rue, [PLUS_LOIN], envDe(mobile, garde), cat).vers(cle(RUE))!).toBeGreaterThan(droit + 0.01);
    const enferme = distancesDeMarcheVers(fermee, [PRES_DE_LA_TREMIE], envDe(mobile), cat);
    expect([RUE, PLUS_LOIN, { x: 32.5, y: 36, z: 1 }].map((p) => enferme.vers(cle(p)) === undefined)).toEqual([true, true, false]);
  });

  it('les places d’où frapper entourent la cible, à l’Allonge et pas au-delà', () => {
    const cible = corps('cible', PLUS_LOIN);
    for (const portee of [1, 2]) {
      const places = placesAPortee(rue, mobile, { ...cible, pos: cible.pos! }, portee, cat).filter((p) => HOMME.tient(p));
      expect(places.length).toBeGreaterThan(8);
      const ecarts = places.map((p) => distanceDeContact(rue, { ...mobile, pos: positionPosee(rue, p, cat) }, cible, cat)).filter(Number.isFinite);
      expect(Math.max(...ecarts)).toBeLessThanOrEqual(portee);
      expect(Math.min(...ecarts)).toBeGreaterThan(portee - 0.01);
    }
  });

  it('un tireur d’étage descend par la volée ; sans route, ou sur une grille, il compte la ligne droite', () => {
    const contacts = () => [PLUS_LOIN], [ici, bas] = [CHAMBRE, { x: 31.5, y: 37 }].map(cle);
    const route = distancesDeTirVers(rue, PLUS_LOIN, contacts, envDe(mobile), cat), clos = distancesDeTirVers(fermee, PLUS_LOIN, contacts, envDe(mobile), cat);
    const droite = Math.hypot(PLUS_LOIN.x - CHAMBRE.x, PLUS_LOIN.y - CHAMBRE.y);
    expect(route.vers(ici)!).toBeGreaterThan(2 * droite);
    expect(route.vers(bas)!).toBeLessThan(route.vers(ici)! - 4);
    expect(clos.vers(ici)).toBeCloseTo(droite, 6);
    const grille = testScene();
    expect(distancesDeTirVers(grille, { x: 5, y: 6 }, () => { throw new Error('une grille ne cherche pas de route'); }, { blocked: new Set() }, cat).vers('1,2,0')).toBe(8);
    expect(manhattan({ x: 1, y: 2 }, { x: 5, y: 5 }, echelleDe(rue))).toBe(5);
  });

  it('une approche ferme plus d’un centimètre, une case de grille compte toujours', () => {
    const libre = echelleDe(rue), grille = echelleDe(testScene());
    expect([[4, 4], [4, 4.1], [4, 3.996], [4, 3.99], [undefined, 9]].map(([ici, reste]) => approcheUtile(libre, ici, reste!))).toEqual([false, false, false, true, true]);
    expect(approcheUtile(grille, 4, 5)).toBe(true);
  });
});

it('un décor sans corps ne refait pas le bâti, un décor plein si', () => {
  const avec = (id: string): Scene => ({ ...rue, entities: [...rue.entities, { id: `pose-${id}`, kind: 'prop', decor: { id }, pos: { x: 29.5, y: 41.5 } } as SceneEntity] });
  const bati = batiDeLaScene(rue, cat);
  expect(batiDeLaScene(avec('bourse'), cat)).toBe(bati);
  expect([corpsSolideEn(avec('bourse'), { x: 29.6, y: 41.5 }, cat), corpsSolideEn(avec('chaise'), { x: 29.6, y: 41.5 }, cat), corpsSolideEn(avec('chaise'), { x: 30.5, y: 41.5 }, cat)]).toEqual([false, true, false]);
});

it('la chute se juge au corps qui tombe', () => {
  const vers = { x: PRES_DE_LA_TREMIE.x, y: PRES_DE_LA_TREMIE.y - 0.5 };
  const chute = (corpsQui?: Partial<Combatant>) => capacitesDuPas(rue, PRES_DE_LA_TREMIE, vers, undefined, corpsQui);
  expect(chute()).toEqual(chute({ size: 'moyenne' }));
  expect([chute(), chute({ size: 'enorme' })]).toEqual([['chute'], []]);
});

describe('un déclencheur d’exploration', () => {
  const zone = { x: 32, y: 41, w: 1, h: 1 };

  it('part du segment qui le traverse, à son étage, et pas du pas qui en sort', () => {
    const essais: [Pt, Pt | undefined][] = [
      [PLUS_LOIN, RUE], [PLUS_LOIN, undefined], [{ x: 32.4, y: 41.4 }, RUE], [{ x: 32.6, y: 41 }, undefined],
      [PLUS_LOIN, { x: 32, y: 41 }], [{ x: 34, y: 42 }, { x: 30, y: 42 }], [{ ...PLUS_LOIN, z: 1 }, { ...RUE, z: 1 }],
    ];
    expect(essais.map(([p, de]) => entreDansLaZone(rue, zone, p, de, cat))).toEqual([true, false, true, false, false, false, false]);
    expect(entreDansLaZone(testScene(), { x: 3, y: 1, w: 1, h: 1 }, { x: 5, y: 1 }, { x: 1, y: 1 }, cat)).toBe(false);
  });

  it('se joue dans la marche du groupe, une fois', () => {
    const banc = ouvrirLeBanc({ catalogue: cat }), g = banc.getState;
    const trigger = { id: 'guet', once: true, rect: zone, flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'vu', value: true } } } as unknown as Scene['triggers'][number];
    const heros = combattantDeTest({ id: 'heros', camp: 'groupe' } as Partial<Combatant>);
    banc.setState({ scene: { ...rue, triggers: [trigger] }, mode: 'exploration', party: [heros], partyPos: RUE, battle: null });
    const marques = () => Object.keys(g().flags).filter((f) => f.includes('guet'));
    expect(marques()).toEqual([]);
    g().deplacerLeGroupe({ x: 31, y: 41 });
    expect(marques()).toEqual([]);
    g().deplacerLeGroupe(PLUS_LOIN);
    expect([g().partyPos, marques()]).toEqual([expect.objectContaining(PLUS_LOIN), ['__trigger_guet']]);
  });
});

it('un siège se prend de là où un homme tient, sans mur entre eux', () => {
  const table = (pos: Pt): Scene => ({ ...rue, entities: [...rue.entities, { id: 'table', kind: 'prop', decor: { id: 'table-ronde-4-tabourets' }, pos: { x: pos.x, y: pos.y }, z: pos.z, facing: 'S' } as SceneEntity] });
  const places = (pos: Pt) => {
    const scene = table(pos), marche = espaceDeLaScene(scene, cat).pour(0.36);
    return seatSlotsOf(scene, 'table', cat).map((place) => ({ place, scene, prise: seatIsOccupiable(scene, place, cat), debout: marche.tient({ ...place.approach, z: pos.z ?? 0 }) }));
  };
  const dehors = places({ x: 34, y: 42 });
  expect(dehors.map(({ prise, debout }) => [prise, debout])).toEqual(Array.from({ length: 4 }, () => [true, true]));
  const { scene, place } = dehors[0];
  expect(seatIsOccupiable(scene, { ...place, approach: { x: 31, y: 36 } }, cat)).toBe(false);
  const etage = places({ x: 31.2, y: 37.2, z: 1 });
  expect(etage.some((p) => p.prise)).toBe(true);
  for (const { prise, debout } of etage) expect(!prise || debout).toBe(true);
});

it('deux corps se mesurent pareil de l’un à l’autre : contact, tir et zone', () => {
  const de = makeRNG(48), tailles = ['petite', 'moyenne', 'grande', 'enorme'] as const, libre = echelleDe(rue);
  /** Un corps sur le bâti ou dans la rue, à portée de tous les autres. */
  const auHasard = (id: string) => corps(id, { x: de.int(270, 350) / 10, y: de.int(350, 430) / 10, z: de.int(0, 2) }, { size: tailles[de.int(0, 3)] });
  const vus = { contact: 0, separes: 0, couverts: 0, hors: 0 };
  for (let i = 0; i < 1000; i++) {
    const a = auHasard('a'), b = auHasard('b'), contact = distanceDeContact(rue, a, b, cat), rayon = de.int(1, 40) / 10;
    expect(distanceDeContact(rue, b, a, cat)).toBe(contact);
    expect(distanceDeCombat(rue, b, a, cat)).toBe(distanceDeCombat(rue, a, b, cat));
    const [deA, deB] = [[a, b], [b, a]].map(([centre, vise]) => casesCouvrent(discTiles(centre.pos!, rayon, centre.pos!.z, libre), { pos: vise.pos }, rue, cat));
    expect(deB).toBe(deA);
    vus[Number.isFinite(contact) ? 'contact' : 'separes']++;
    vus[deA ? 'couverts' : 'hors']++;
  }
  expect(Math.min(...Object.values(vus))).toBeGreaterThan(20);
});

describe('le tour de l’IA', () => {
  const armes = [{ label: 'Hache', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] as unknown as Combatant['weapons'];
  const PRES = { x: 31.5, y: 41.5 }, DERRIERE = { x: 27.5, y: 42 };
  function enCombat(frenetique: boolean, over: Record<string, unknown> = {}) {
    const banc = ouvrirLeBanc({ catalogue: cat });
    const acteur = corps('acteur', RUE, { camp: 'groupe', weapons: armes, psychState: frenetique ? [{ type: 'frenesie' }] : [] });
    const adverses = [corps('pres', PRES, { camp: 'ennemis', weapons: armes }), corps('loin', PLUS_LOIN, { camp: 'ennemis', weapons: armes })];
    banc.setState({ scene: rue, mode: 'battle', party: [acteur], partyPos: RUE, battle: {
      combatants: [acteur, ...adverses], order: ['acteur', 'pres', 'loin'], baseOrder: ['acteur', 'pres', 'loin'], turn: 0, round: 1, reachable: new Map(), log: [], over: null, action: null, acted: false, movementUsed: 0, zones: [], ...over,
    } as unknown as BattleState });
    return { get: banc.getState, acteur: banc.getState().battle!.combatants[0] };
  }

  it('en Frénésie, vise l’ennemi que la porte du joueur impose, même dans le noir, et n’offre que les pas qu’elle accepte', () => {
    const { get, acteur } = enCombat(true), input = buildAiInput(acteur, get);
    expect(input.cibleImposee?.id).toBe('pres');
    expect(chooseEnemyAction({ ...input, perceived: () => new Set([`${PLUS_LOIN.x},${PLUS_LOIN.y},0`]) })).toMatchObject({ kind: 'deplacement', thenTargetId: 'pres' });
    const verdicts = [PRES, DERRIERE, { x: 30.5, y: 41 }, { x: 29.7, y: 43 }].map((p) => {
      const porte = resolveMovement(get, p, { courseArmee: true });
      return [input.deplacementRetenu!(p), porte.status === 'bloque' && porte.reason === 'cibleImposee'];
    });
    expect(verdicts.slice(1)).toEqual([[true, true], [false, false], [true, true]]);
    expect(buildAiInput(enCombat(false).acteur, get).deplacementRetenu!(DERRIERE)).toBe(false);
  });

  it('garde du Mouvement un reste, jamais l’en-deçà d’un arrêt', () => {
    const { get, acteur } = enCombat(false), libre = echelleDe(rue), plein = movementRemaining(get().battle!, acteur, libre);
    const reste = (de: number, echelle = libre) => movementRemaining({ ...get().battle!, movementUsed: plein - de }, acteur, echelle);
    expect([reste(0.005), reste(0.005 + 1e-14), reste(-1)]).toEqual([0, 0, 0]);
    expect(reste(0.5)).toBeCloseTo(0.5, 9);
  });
});

it('à l’étage, une lampe et un pas sont à la hauteur du plancher', () => {
  const lampe = (z: number): Scene => ({ ...rue, entities: [{ id: 'lampe', kind: 'prop', decor: { id: 'chandelier' }, pos: { x: 31.2, y: 37.2 }, ...(z && { z }) } as SceneEntity] });
  const [bas, haut] = [0, 1].map((z) => sourcesPoseesDeLaScene(lampe(z), cat)[0].hM);
  const plancher = positionPosee(rue, { x: 31.2, y: 37.2, z: 1 }, cat).h!;
  expect(plancher).toBeGreaterThan(2);
  expect(haut - bas).toBeCloseTo(plancher, 6);
  const banc = ouvrirLeBanc({ catalogue: cat }), marcheur = corps('marcheur', { x: 31.5, y: 37, z: 1 }, { camp: 'groupe' });
  banc.setState({ scene: rue, mode: 'battle', party: [marcheur], partyPos: RUE, battle: { combatants: [marcheur], order: ['marcheur'], turn: 0, round: 1, reachable: new Map(), log: [], over: null } as unknown as BattleState });
  const [parcours] = effetsDeLAppel(banc.getState(), [{ type: 'emis', evt: 'anim_move', payload: { id: 'marcheur', path: [{ x: 31.5, y: 37 }, { x: 31.5, y: 37, z: 1 }] } }]);
  expect(parcours).toMatchObject({ quoi: 'deplacement', cases: [{ metres: 0 }, { metres: plancher }] });
});
