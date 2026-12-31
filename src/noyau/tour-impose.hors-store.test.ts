/** Ce qu'un effet impose au tour de son porteur (op `tourImpose`), au joueur comme à l'IA : l'attaque du plus proche, l'errance,
 *  la marche vers une créature ; et les refus qui le nomment. LDB 21 l.33 ; AA 40 l.69 ; PDTC 27 l.192, l.383 ; VDM 51 l.107-108 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findSpellById, type SpellData } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { setCadence } from '../engine/cadence';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { peutPrendrePourCible, projeterLesEtats } from '../engine/conditions';
import type { Flow } from '../engine/flowCore';
import type { CastResult } from '../engine/magic';
import { nomDe } from '../engine/nom';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { distanceEntre } from '../engine/grid';
import { rangeeDeDispersion } from '../engine/scatter';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { ACTION_GATES } from './gestesOfferts';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { auContact } from './monde/footprint';
import { tileFromKey } from './monde/path';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { accorderLAttaqueGratuite } from './combat/suiteDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { maybeRunEnemyTurn } from './combat/passageDuTour';
import { buildAiInput } from './combat/vueIA';
import { checkBattleOver } from './combat/finDeCombat';
import { casesDuMouvement, computeMoveReach, resolveMovement } from './combat/deplacement';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { combatReduit, donnerUnTourNeuf, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { refusDuPrixDeLEmpoignade } from './effetsDeManoeuvre';
import { initialNet } from './etat';
import { chooseEnemyAction } from './monde/ai';
import { consumeAiRanking, setAiTrace } from './monde/ai/candidats';
import { terrainsFermesA } from './monde/passages';
import { aiDriven, controlsCombatant, pilotedByHuman } from './netOwnership';
import { ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { voileDuLieu } from './meteoDuLieu';
import { cibleImposee, refusDeCharge, refusDeCourse, refusDuMouvementImpose } from './refusDuTour';
import { jetSurfaced } from './sieges';
import { applySummon } from './summonFlow';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { poserLesBlessures } from '../engine/characteristics';

const ops = (...o: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } }) as Flow;
const sort = (id: string, rounds: number, ...o: GameOp[]): SpellData =>
  ({ ...findSpellById('alerte')!, id, label: id, duration: { kind: 'rounds', value: rounds }, effects: ops(...o) }) as never;
const interdire = (interdit: string[]): GameOp => ({ op: 'restriction', gating: { interdit } }) as GameOp;
const IMPIE = { kind: 'has', who: 'target', what: 'group', ref: { id: 'mort-vivant' } };
const SORTS = [
  sort('rage-aveugle', 5, { op: 'tourImpose', geste: 'attaquer', parmi: 'tous' }),
  sort('provocation', 5, { op: 'tourImpose', geste: 'attaquer', parmi: 'adversaires' }),
  sort('egarement', 5, { op: 'tourImpose', geste: 'errer' }),
  sort('attraction', 5, { op: 'tourImpose', geste: 'rejoindre', who: 'plusProche' }),
  sort('appel', 5, { op: 'tourImpose', geste: 'rejoindre', who: 'lanceur' }),
  sort('repulsion', 5, { op: 'tourImpose', geste: 'fuir' }),
  { ...sort('refuge', 5), range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 8 }, effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [
    { op: 'zone', shape: 'disc', who: { kind: 'not', of: IMPIE }, passive: [{ op: 'inattaquable', groupes: ['mort-vivant'] }] },
    { op: 'zone', shape: 'disc', who: IMPIE, barriere: {}, passive: [{ op: 'tourImpose', geste: 'fuir' }] },
  ] } } } as never as SpellData,
  sort('paix', 5, interdire(['all'])),
  sort('main-close', 5, interdire(['melee'])),
  sort('paralysie', 5, { op: 'restriction', gating: { action: 'none' } }),
  sort('reptation', 5, { op: 'restriction', gating: { movement: 'crawl' } }),
  sort('second-souffle', 5, { op: 'gesteOffert', flow: { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire' }, reussite: ops({ op: 'heal', amount: 90 }), echec: ops() } } as never),
  sort('emprise-breve', 1, { op: 'allegeance', conduite: 'soi' }),
  { ...sort('trait-noir', 0, { op: 'wounds', amount: 5, type: 'magique' } as never), range: { kind: 'distance', value: 48, unite: 'm' }, target: { kind: 'count', value: 1 } } as never as SpellData,
];
const CAT = catalogueAvec({ 'spells.json': SORTS });
const CAT_5E = catalogueAvec({ 'spells.json': SORTS }, JEU_DE_TEST_5E.composition);

let banc: Banc;
let e1: string;
let e2: string;
const s = () => banc.getState();
const lu = (id: string): Combatant => garanti(s().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const lancer = (id: string, sur: string, de = 'h2'): void => {
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(banc.getState, banc.setState, PASSE, lu(de), [lu(sur)], garanti(SORTS.find((x) => x.id === id), id, 'Sort du banc'), res, false, undefined, {});
};
const places = (p: Record<string, [number, number]>) => { for (const [id, [x, y]] of Object.entries(p)) lu(id).pos = { x, y }; };
const refusDuClic = (cible: string): unknown => {
  banc.setState({ refus: null, pendingCascade: null });
  s().cliquerLeCombattant(cible, { confirm: true });
  return s().refus?.raison;
};
/** Le tour de `id` s'ouvre après celui d'un autre, le dé de direction posé à `de`. */
const ouvrir = (id: string, de = 5): string[] => {
  ouvrirLeTourSuivant(banc, id === 'h1' ? e2 : 'h1', id);
  const genres = (s().pendingCascade?.participants ?? []).map((x) => x.kind);
  draineCascade(banc.getState, 50, (e) => (e.kind === 'dispersionDe' && !e.de?.result ? de : undefined));
  return genres;
};
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  seedBattleRng(2);
  const party = ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id }));
  [e1, e2] = combatReduit(banc, testScene(), party, 2).E.map((c) => c.id);
  for (const c of s().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.weapons = [{ ...MELEE, uid: 'epee' }]; c.traits = []; }
});
afterEach(() => setCadence('manuel'));

describe('l’attaque imposée (`attaquer`)', () => {
  beforeEach(() => places({ h1: [10, 10], h2: [10, 11], [e1]: [12, 10], [e2]: [15, 10] }));

  it('parmi tous : la barre refuse toute cible sauf le plus proche, un allié, et nomme le sort', () => {
    lancer('rage-aveugle', 'h1', e1);
    donnerUnTourNeuf(banc, 'h1');
    expect(refusDuClic(e1)).toEqual({ motif: 'attaqueImposee', qui: nomDe(lu('h1')), cible: nomDe(lu('h2')), source: 'rage-aveugle' });
    expect([refusDuClic('h2'), attaqueEnCours(s())?.targetId]).toEqual([undefined, 'h2']);
  });

  it('parmi tous : l’IA frappe la même cible, son allié', () => {
    places({ [e1]: [12, 10], [e2]: [12, 11], h1: [14, 10] });
    lancer('rage-aveugle', e1);
    donnerUnTourNeuf(banc, e1);
    expect(cibleImposee(s(), () => voileDuLieu(s(), lu(e1)), lu(e1), CAT)?.id).toBe(e2);
    expect(chooseEnemyAction(buildAiInput(lu(e1), banc.getState))).toMatchObject({ kind: 'melee', targetId: e2 });
    maybeRunEnemyTurn(banc.getState, banc.setState);
    banc.jusquA((x) => !!attaqueEnCours(x) || !!defenseEnCours(x) || x.battle!.order[x.battle!.turn] !== e1 || x.battle!.acted, 60);
    expect(s().refus).toBeNull();
    expect(lu(e1).engagedWith).toContain(e2);
  });

  it('parmi les adversaires : l’allié n’est pas visé, le plus proche ennemi l’est', () => {
    lancer('provocation', 'h1', e1);
    donnerUnTourNeuf(banc, 'h1');
    expect(cibleImposee(s(), () => voileDuLieu(s(), lu('h1')), lu('h1'), CAT)?.id).toBe(e1);
    expect(refusDuClic(e2)).toMatchObject({ motif: 'attaqueImposee', cible: nomDe(lu(e1)), source: 'provocation' });
  });

  it('les autres Actions se ferment, la case qui éloigne aussi, le sort nommé ; sans personne en vue, tout se rouvre', () => {
    lancer('provocation', 'h1', e1);
    donnerUnTourNeuf(banc, 'h1');
    const porte = () => ACTION_GATES['action-libre-hors-frenesie']({ active: lu('h1'), battle: s().battle!, scene: s().scene, netMode: 'solo', gameTime: 0, state: s() } as never);
    expect(porte()).toMatchObject({ ok: false, reason: { motif: 'attaqueImposee', source: 'provocation' } });
    expect(resolveMovement(banc.getState, { x: 9, y: 10 }, { courseArmee: false })).toEqual({ status: 'bloque', reason: 'cibleImposee' });
    banc.setState({ refus: null });
    s().cliquerLaCase({ x: 9, y: 10 }, undefined, { confirm: true });
    expect(s().refus?.raison).toMatchObject({ motif: 'attaqueImposee', source: 'provocation' });
    for (const e of [e1, e2]) lu(e).dead = true;
    expect(porte()).toEqual({ ok: true });
  });

  it('la Frénésie garde ses mots et ses seuls adversaires', () => {
    (lu('h1').psychState ??= []).push({ type: 'frenesie' });
    donnerUnTourNeuf(banc, 'h1');
    expect(cibleImposee(s(), () => voileDuLieu(s(), lu('h1')), lu('h1'), CAT)?.id).toBe(e1);
    expect(refusDuClic(e2)).toEqual({ motif: 'frenzyMustAttack', qui: nomDe(lu('h1')), cible: nomDe(lu(e1)) });
  });

  it('Brisé : la fuite passe avant l’effet (LDB 16 l.52)', () => {
    lancer('provocation', 'h1', e1);
    projeterLesEtats(lu('h1'), [{ id: 'brise', value: 1 }]);
    expect(cibleImposee(s(), () => voileDuLieu(s(), lu('h1')), lu('h1'), CAT)).toBeNull();
  });
});

describe('l’errance (`errer`)', () => {
  beforeEach(() => places({ h1: [10, 6], h2: [2, 2], [e1]: [20, 14], [e2]: [20, 12] }));
  const rangee = (dx: number, dy: number) => garanti([1, 2, 3, 4, 5, 6, 7, 8].find((de) => rangeeDeDispersion(de, CAT).dx === dx && rangeeDeDispersion(de, CAT).dy === dy), 'rangee', 'rangée de Dispersion');

  it('à l’ouverture du tour, il marche dans la direction du dé, et n’a plus de Mouvement', () => {
    lancer('egarement', 'h1');
    const libre = (() => { donnerUnTourNeuf(banc, 'h1'); return computeMoveReach(banc.getState).size; })();
    expect(libre).toBeGreaterThan(0);
    expect(ouvrir('h1', rangee(1, 0))).toEqual(['dispersionDe']);
    const { x, y } = lu('h1').pos!;
    expect([x > 10, y, distanceEntre(2, lu('h1').pos!, { x: 10, y: 6 })]).toEqual([true, 6, lu('h1').movement]);
    expect([s().battle!.order[s().battle!.turn], computeMoveReach(banc.getState).size, s().battle!.acted]).toEqual(['h1', 0, false]);
    s().cliquerLaCase({ x: x + 1, y }, undefined, { confirm: true });
    expect(s().refus?.raison).toEqual({ motif: 'mouvementImpose', qui: nomDe(lu('h1')), source: 'egarement' });
    expect(refusDeCourse(s().scene, s().battle!, lu('h1'), CAT)).toMatchObject({ motif: 'mouvementImpose' });
    expect(refusDeCharge(s().scene, s().battle!, lu('h1'), CAT)).toMatchObject({ motif: 'mouvementImpose' });
    expect(s().battle!.log.some((l) => JSON.stringify(l.entree).includes('subirLeMouvement'))).toBe(true);
  });

  it('il s’arrête au mur', () => {
    lancer('egarement', 'h1');
    const scene = s().scene!;
    banc.setState({ scene: { ...scene, walls: [...(scene.walls ?? []), { x: 11, y: 6, side: 'E', material: { id: 'pierre' } } as never] } });
    ouvrir('h1', rangee(1, 0));
    expect([lu('h1').pos, computeMoveReach(banc.getState).size]).toEqual([expect.objectContaining({ x: 11, y: 6 }), 0]);
  });

  it('il s’arrête à l’occupant', () => {
    lancer('egarement', 'h1');
    places({ [e1]: [12, 6] });
    ouvrir('h1', rangee(1, 0));
    expect(lu('h1').pos).toMatchObject({ x: 11, y: 6 });
  });

  it('au déplacement libre, il marche de tout son Mouvement et s’arrête à l’occupant', () => {
    lancer('egarement', 'h1');
    const scene = { ...s().scene!, deplacement: 'libre' as const };
    banc.setState({ scene });
    ouvrir('h1', rangee(1, 0));
    expect([lu('h1').pos!.x - 10, lu('h1').pos!.y]).toEqual([expect.closeTo(lu('h1').movement, 3), expect.closeTo(6, 3)]);
    places({ h1: [10, 6], [e1]: [13, 6] });
    ouvrir('h1', rangee(1, 0));
    expect([lu('h1').pos!.x > 10.5, lu('h1').pos!.x < 13]).toEqual([true, true]);
  });

  it('la rangée sans direction se rejette, l’ennemi erre de même', () => {
    lancer('egarement', e1);
    let n = 0;
    ouvrirLeTourSuivant(banc, 'h1', e1);
    draineCascade(banc.getState, 50, (e) => (e.kind === 'dispersionDe' && !e.de?.result ? (n++ ? rangee(-1, 0) : 10) : undefined));
    expect([n, lu(e1).pos!.x < 20, lu(e1).pos!.y]).toEqual([2, true, 14]);
  });

  it('Engagé, il ne bouge pas et perd son Mouvement ; Brisé, c’est la fuite qui commande', () => {
    lancer('egarement', 'h1');
    places({ [e1]: [11, 6] });
    lu('h1').engagedWith = [e1]; lu(e1).engagedWith = ['h1'];
    expect(ouvrir('h1')).toEqual([]);
    expect([lu('h1').pos, s().battle!.movementUsed > 0]).toEqual([expect.objectContaining({ x: 10, y: 6 }), true]);
    lu('h1').engagedWith = []; lu(e1).engagedWith = [];
    projeterLesEtats(lu('h1'), [{ id: 'brise', value: 1 }]);
    expect(ouvrir('h1')).not.toContain('dispersionDe');
    expect(s().battle!.movementUsed).toBe(0);
  });
});

describe('la marche imposée (`rejoindre`)', () => {
  beforeEach(() => places({ h1: [10, 6], h2: [3, 6], [e1]: [14, 6], [e2]: [20, 12] }));

  it('va au contact du plus proche, s’arrête à lui, et n’a plus de Mouvement', () => {
    lancer('attraction', 'h1');
    expect(ouvrir('h1')).toEqual([]);
    expect(distanceEntre(2, lu('h1').pos!, lu(e1).pos!)).toBe(1);
    expect([computeMoveReach(banc.getState).size, s().battle!.acted]).toEqual([0, false]);
  });

  it('va vers son lanceur à sa vitesse maximale, la distance de Course (PDTC 27 l.192 ; LDB 15 l.68)', () => {
    places({ h1: [19, 10], h2: [3, 10], [e1]: [20, 3], [e2]: [22, 3] });
    lancer('appel', 'h1', 'h2');
    ouvrir('h1');
    expect([lu('h1').pos!.x, s().battle!.acted, computeMoveReach(banc.getState).size]).toEqual([19 - 2 * lu('h1').movement, false, 0]);
  });

  it('au déplacement libre, il court de même et s’arrête au contact', () => {
    banc.setState((x) => ({ scene: { ...x.scene!, deplacement: 'libre' } }));
    places({ h1: [19, 10], h2: [3, 10], [e1]: [20, 3], [e2]: [22, 3] });
    lancer('appel', 'h1', 'h2');
    ouvrir('h1');
    const parcouru = 19 - lu('h1').pos!.x;
    expect([parcouru > lu('h1').movement, parcouru <= 2 * lu('h1').movement + 1e-6]).toEqual([true, true]);
    places({ h1: [10, 10] });
    ouvrir('h1');
    expect(auContact(s().scene!, lu('h1'), lu('h2'), CAT)).toBe(true);
  });
});

describe('la fuite imposée (`fuir`) et le refuge (MSR 54 l.183)', () => {
  const ecart = (id: string) => distanceEntre(2, lu(id).pos!, lu('h2').pos!);
  beforeEach(() => places({ h1: [12, 10], h2: [10, 10], [e1]: [13, 10], [e2]: [20, 3] }));

  it('s’éloigne du lanceur de toute sa Course, et n’a plus de Mouvement', () => {
    lancer('repulsion', 'h1', 'h2');
    places({ [e1]: [2, 2] });
    const avant = ecart('h1');
    ouvrir('h1');
    expect([ecart('h1') - avant, computeMoveReach(banc.getState).size]).toEqual([2 * lu('h1').movement, 0]);
  });

  it('un mort-vivant quitte le refuge, n’y rentre pas, et n’y attaque personne ; un vivant y attaque', () => {
    lu(e1).groups = ['mort-vivant'];
    lancer('refuge', 'h2');
    donnerUnTourNeuf(banc, e1);
    expect([e1, e2].map((id) => peutPrendrePourCible(lu(id), lu('h1'), CAT))).toEqual([false, true]);
    expect(castTargetBlock(banc.getState, lu(e1), garanti(SORTS.find((x) => (x.id as string) === 'trait-noir'), 'trait-noir', 'Sort du banc'), lu('h1'))?.refus).toMatchObject({ motif: 'cibleInattaquable' });
    ouvrir(e1);
    expect(ecart(e1)).toBeGreaterThan(4);
    donnerUnTourNeuf(banc, e1);
    expect(refusDuMouvementImpose(s().battle!, lu(e1), CAT)).toBeNull();
    const atteintes = [...casesDuMouvement(s().scene!, s().battle!, lu(e1), CAT).keys()].map(tileFromKey);
    expect([atteintes.length > 0, atteintes.every((p) => distanceEntre(2, p, lu('h2').pos!) > 4)]).toEqual([true, true]);
  });
});

describe('les refus nomment le sort', () => {
  it('l’interdit de toute attaque ferme le sort hostile et « Au contact », pas l’interdit de mêlée', () => {
    const noir = garanti(SORTS.find((x) => (x.id as string) === 'trait-noir'), 'trait-noir', 'Sort du banc');
    const contact = () => { banc.setState({ refus: null }); donnerUnTourNeuf(banc, 'h1'); s().ouvrirLAuContact(e1); return s().refus?.raison; };
    lancer('main-close', 'h1');
    expect([refusDIncanter(s(), lu('h1'), noir, undefined), (contact() as { motif?: string } | undefined)?.motif === 'attaqueInterdite']).toEqual([null, false]);
    lancer('paix', 'h1');
    const refus = { motif: 'attaqueInterdite', qui: nomDe(lu('h1')), portee: 'all', source: 'paix' };
    expect([refusDIncanter(s(), lu('h1'), noir, undefined), contact()]).toEqual([refus, refus]);
  });

  it('l’interdit de mêlée ferme l’Empoignade', () => {
    donnerUnTourNeuf(banc, 'h1');
    const refus = () => refusDuPrixDeLEmpoignade(s().scene, s().battle!, lu('h1'), lu(e1), undefined, CAT);
    expect(refus()).toBeNull();
    lancer('main-close', 'h1');
    expect(refus()).toEqual({ motif: 'attaqueInterdite', qui: nomDe(lu('h1')), portee: 'melee', source: 'main-close' });
  });

  it('l’IA empoignée n’est pas forcée au Test que l’interdit de mêlée ferme', () => {
    lu('h1').grapplingWith = [e1]; lu(e1).grapplingWith = ['h1'];
    donnerUnTourNeuf(banc, e1);
    const decision = () => chooseEnemyAction(buildAiInput(lu(e1), banc.getState)).kind;
    expect(decision()).toBe('empoignade');
    lancer('main-close', e1);
    expect(decision()).not.toBe('empoignade');
  });

  it('l’Action fermée nomme le sort', () => {
    lancer('paralysie', 'h1');
    donnerUnTourNeuf(banc, 'h1');
    s().prendreLaDefensive();
    expect(s().refus?.raison).toEqual({ motif: 'actionInterdite', qui: nomDe(lu('h1')), source: 'paralysie' });
  });

  it('l’effet qui ne laisse que ramper ouvre le passage étroit comme l’État À Terre (LDB 16 l.35)', () => {
    lu('h1').size = 'grande';
    const debout = terrainsFermesA(lu('h1'), CAT)?.size ?? 0;
    lancer('reptation', 'h1');
    const parLEffet = terrainsFermesA(lu('h1'), CAT)?.size ?? 0;
    expect([debout > parLEffet, parLEffet]).toEqual([true, terrainsFermesA(lu('h1'), CAT, true)?.size ?? 0]);
  });

  it('la gratuite au pistolet de l’autre main attend que rien n’interdise aucune des deux armes (CRB 036 l.209)', () => {
    banc.recomposer(CAT_5E);
    lu('h1').fate = 0;
    places({ h1: [10, 10], [e1]: [11, 10] });
    const pistolet = { label: 'Pistolet', type: 'distance', range: 20, uid: 'pistolet', hand: 'secondaire', damage: { flat: 8 }, qualities: [{ id: 'pistolet' }], loaded: true };
    lu('h1').weapons = [{ ...MELEE, uid: 'epee', hand: 'main' }, pistolet] as never;
    const prises = () => { accorderLAttaqueGratuite(banc.getState, banc.setState, lu('h1'), { op: 'grantFreeAttack', when: 'immediate', weapon: 'autreMain' } as never, { key: 'seconde', cap: 9, targetId: e1, apresLeCoup: { armeUid: 'epee', touche: true } } as never, {}); banc.setState({ pendingCascade: null }); return lu('h1').freeAttacksThisRound?.seconde ?? 0; };
    expect(prises()).toBe(1);
    expect(prises()).toBe(2);
    lancer('main-close', 'h1');
    expect(prises()).toBe(2);
  });
});

it('l’IA pèse le geste offert sur soi à la chance de son Test', () => {
  setAiTrace(true);
  try {
    const utilite = (force: number): number => {
      lu(e1).characteristics['force-mentale'] = force;
      poserLesBlessures(lu(e1), { ...lu(e1).wounds, current: 110 });
      donnerUnTourNeuf(banc, e1);
      chooseEnemyAction(buildAiInput(lu(e1), banc.getState));
      return consumeAiRanking().find((c) => c.kind === 'gesteOffert')?.utility ?? 0;
    };
    lancer('second-souffle', e1);
    const [faible, fort] = [utilite(20), utilite(80)];
    expect(faible).toBeGreaterThan(0);
    expect(fort).toBeGreaterThan(2 * faible);
  } finally { setAiTrace(false); }
});

describe('l’issue et la conduite', () => {
  it('tous les héros retournés : le combat continue jusqu’à l’échéance, puis finit', () => {
    setCadence('auto');
    for (const h of ['h1', 'h2']) lancer('emprise-breve', h, e1);
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(false);
    const round = s().battle!.round;
    maybeRunEnemyTurn(banc.getState, banc.setState);
    banc.jusquA((x) => !!x.battle!.over || !x.battle!.combatants.some((c) => c.activeEffects?.some((e) => e.allegeance)), 3000);
    expect([!!s().battle!.over, lu('h1').activeEffects?.some((e) => e.allegeance) ?? false]).toEqual([false, false]);
    expect(s().battle!.round).toBeGreaterThan(round);
    for (const h of ['h1', 'h2']) lu(h).dead = true;
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
  });

  it('retournés sans échéance de Round et sans allié debout : la défaite, le combat ne se fige pas', () => {
    for (const h of ['h1', 'h2']) {
      lancer('emprise-breve', h, e1);
      for (const e of lu(h).activeEffects!) if (e.allegeance) e.duration = { scale: 'permanent' };
    }
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
  });

  it('l’invoqué de l’ennemi qui agit de lui-même est à l’IA, un MJ humain présent', () => {
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: 0, seatNames: { 0: 'Hôte' }, ownership: {}, slots: [0, 0, 0, 0] } });
    const conduite = (id: string) => [aiDriven(s(), lu(id)), controlsCombatant(s(), lu(id)), pilotedByHuman(s(), lu(id)), jetSurfaced(s(), lu(id))];
    expect(conduite(e1)).toEqual([false, true, true, true]);
    applySummon(banc.getState, banc.setState, lu(e1), { creature: { id: 'squelette' }, count: 1, conduite: 'soi' } as never, {} as never);
    const invoque = garanti(s().battle!.combatants.find((c) => c.id.startsWith('summon-')), 'summon', 'invoqué');
    expect(conduite(invoque.id)).toEqual([true, false, false, false]);
  });
});
