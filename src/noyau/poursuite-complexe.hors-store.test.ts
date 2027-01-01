/**
 * LA POURSUITE COMPLEXE (MyEdO/game#451), sur la règle du livre : la position de chaque coureur, les Obstacles de sa route,
 * le rattrapage, l'Obstacle créé, l'épuisement, l'entrave et la rupture du combat. AA 83 l.3-48, AA 83 l.50-123 ; EDOC 043 l.41-47
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { resserrerLEtreinte } from '../engine/pionsDEtat';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { spellOps } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { VerdictDePoursuite } from '../engine/pursuit';
import type { Possession } from '../engine/possession';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { vehicleCombatant } from '../engine/vehicle';
import { garanti } from '../lib/garanti';
import { naitreLAttelageLoue } from './attelage';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, deAuDR, draineEtapes, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { porteurParId } from './monde/combatants';
import type { CascadeStep } from './pendings/cascade';
import type { CourseEnPoints, DepartDuPlateau } from './courseEnPoints';
import { courseEnPointsOf, ecartAuPlusProche } from './etapesDeLaPoursuite';
import { distanceDeLaCourse } from './poursuiteComplexe';
import { adversaireDeCourse } from './pursuit.testkit';
import { ouvrirLaPoursuite } from './pursuitFlow';
import type { WorldMap } from './worldMap';
import { COND } from '../engine/etatsNommes';

const catalogue = catalogueDuBanc({ 'poursuite-complexe': true });
const REGLE = garanti(entreeDe('regles', 'poursuite', catalogue)?.courseComplexe, 'poursuite', 'course complexe');

/** Les Vapeurs. VDM 75 l.211 */
const VAPEURS = { op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp;

/** Les graines que joue chaque milieu. */
const GRAINES = Number(process.env.GRAINES ?? 2);

let banc: Banc;
let verdicts: VerdictDePoursuite[];
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  verdicts = [];
  banc.setState({ lancerLeCombat: (_id: string, _suite: undefined, opts: { poursuite: VerdictDePoursuite }) => { verdicts.push(opts.poursuite); } } as never);
});

const heros = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', movement: 4, characteristics: { ...combattantDeTest({ id: 'x' }).characteristics, agilite: 25, force: 45, endurance: 45, initiative: 45 }, ...over });

const carte = (milieu: string): WorldMap => ({
  id: 'w', label: 'W', routes: [], regions: [{ id: 'r', label: 'Région', milieux: [milieu] }], places: [{ id: 'l', label: 'Lieu', region: { id: 'r' }, services: [] }],
} as never);

const course = (): CourseEnPoints => garanti(courseEnPointsOf(banc.getState()), 'poursuite', 'course en cours');
const acteur = (id: string): Combatant => garanti([...banc.getState().party, ...(course().fiches ?? [])].find((c) => c.id === id), id, 'coureur');
const etape = (): CascadeStep | undefined => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };

interface Ouverture { adversaires?: Combatant[]; milieu?: string; distance?: number; plateau?: DepartDuPlateau; champs?: Partial<CourseEnPoints> }

/** Ouvre la poursuite de `party` au rôle `role`, sa route sans Obstacle, et réécrit ce que `champs` change de sa course. */
function ouvrir(role: RoleDansLaPoursuite, party: Combatant[], { adversaires = [adversaireDeCourse('x', 'x')], milieu, distance = 5, plateau, champs }: Ouverture = {}): void {
  banc.setState({ party, ...(milieu ? { worldMap: carte(milieu), compagnies: banc.getState().compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, position: { lieu: 'l' } } : c)) } : {}) } as never);
  const groupe = party.map(({ id }) => ({ id }));
  const autres = adversaires.map(({ id }) => ({ id }));
  const [fuyards, poursuivants] = role === 'fleeing' ? [groupe, autres] : [autres, groupe];
  ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards, poursuivants, fiches: adversaires, distance, ...(plateau ? { plateau } : {}), suite: { verbe: 'ouvrirLaRencontre', encounter: 'enc' } });
  tirerLaRoute();
  if (champs) ecrire({ obstacles: [], ...champs });
}
/** Joue les dés de la route, au hasard, jusqu'à la course. */
function tirerLaRoute(): void {
  for (let i = 0; i < 4 && courseEnPointsOf(banc.getState())?.phase === 'tirage'; i++) avanceEtapeCascade(banc.getState);
}
function ecrire(champs: Partial<CourseEnPoints>): void {
  const sequence = banc.getState().sequence as never as { chargeUtile: CourseEnPoints };
  banc.setState({ sequence: { ...sequence, chargeUtile: { ...sequence.chargeUtile, ...champs } } } as never);
}
const pose = (rangee: string, position: number, passes: string[] = [], uid = 90) => ({ uid, rangee, position, passes });

/** Joue la fenêtre ouverte jusqu'au Round suivant ou à la fin : `dr`, le DR de chaque Test que le groupe jette ; `adverse`, celui
 *  de chaque adversaire à la course ; `de`, le dé nu ou celui de l'étape. Rend les étapes vues. */
function round({ dr = () => 0, adverse = () => 0, de, choisir }: { dr?: (e: CascadeStep, id: string) => number; adverse?: (id: string) => number; de?: number | ((e: CascadeStep) => number); choisir?: ChoisitCle } = {}): CascadeStep[] {
  const vues: CascadeStep[] = [];
  const debut = courseEnPointsOf(banc.getState())?.round;
  const poser: PoseDe = (e, rangee) => (e.table || e.de ? (typeof de === 'function' ? de(e) : de) : Math.min(100, deAuDR(rangee ?? e, dr(e, rangee?.id ?? String(e.meta?.coureur)))));
  for (let i = 0; i < 80 && etape() && courseEnPointsOf(banc.getState())?.round === debut; i++) {
    const e = etape()!;
    if (e.kind === 'courseRound' && e.participants) {
      const p = banc.getState().pendingCascade!;
      const rangees = e.participants.map((r) => (r.interactive ? r : { ...r, result: { ...r.result!, sl: drFixe(adverse(r.id)), success: verdictFixe(adverse(r.id) >= 0) } }));
      banc.setState({ pendingCascade: { ...p, participants: p.participants.map((x) => (x.id === e.id ? { ...x, participants: rangees } : x)) } } as never);
    }
    vues.push(e);
    avanceEtapeCascade(banc.getState, poser, choisir);
  }
  tirerLaRoute();
  return vues;
}
const genres = (vues: CascadeStep[]) => vues.map((e) => e.kind);

describe('l’ouverture (AA 83 l.3-26)', () => {
  it.each([['ville', 3], ['foret', 5], ['village', 7], ['prairie', 10], ['desert', 13], [undefined, 10]] as const)('au milieu %s, on sème à %i points', (milieu, evasion) => {
    ouvrir('fleeing', [heros('a')], { milieu });
    expect(course().evasion).toBe(evasion);
  });

  it('sans plateau, la Distance de départ garde sa proportion ; un Obstacle attend devant la proie', () => {
    ouvrir('fleeing', [heros('a'), heros('b')], { distance: 5 });
    const p = course();
    expect([p.positions, distanceDeLaCourse(p)]).toEqual([{ a: 5, b: 5, x: 0 }, 5]);
    expect(p.obstacles).toHaveLength(1);
    expect(p.obstacles[0].position).toBeGreaterThan(5);
    expect(p.obstacles[0].position).toBeLessThanOrEqual(15);
  });

  it('au plateau, dix mètres font un point, et qui se tient à plus de seize mètres du groupe part de sa propre distance', () => {
    ouvrir('fleeing', [heros('a'), heros('b'), heros('c')], { adversaires: [adversaireDeCourse('x', 'x'), adversaireDeCourse('y', 'y')], plateau: { metres: { a: 20, b: 34, c: 60, x: 20, y: 60 } } });
    expect(course().positions).toEqual({ a: 2, b: 2, c: 6, x: 0, y: -4 });
  });

  it.each([[{ voie: 'avantage', depense: 2 }, 1], [{ voie: 'avantage', depense: 3 }, 2], [{ voie: 'esquive' }, 1]] as const)('rompu par %j, l’avance est de %i', (rupture, avance) => {
    ouvrir('fleeing', [heros('a')], { plateau: { metres: { a: 0, x: 0 }, rompu: { id: 'a', rupture } } });
    expect(course().positions.a).toBe(avance);
  });

  it.each([[true, 0], [false, 2]] as const)('la Fuite se teste ; sans coup : %s, le Test porte %i DR de plus (AA 83 l.123)', (sansCoup, plus) => {
    ouvrir('fleeing', [heros('a')], { plateau: { metres: { a: 0, x: 0 }, rompu: { id: 'a', rupture: { voie: 'fuite', sansCoup } } } });
    const e = etape()!;
    expect([e.kind, (e.modsDR ?? []).reduce((n, m) => n + m.dr, 0)]).toEqual(['courseRupture', plus]);
    avanceEtapeCascade(banc.getState, (x) => deAuDR(x, 4));
    expect(course().positions.a).toBe(2);
  });

  it('un Test de Fuite raté que le coup reçu porte à +1 DR donne l’avance de +1 (AA 83 l.123)', () => {
    ouvrir('fleeing', [heros('a')], { plateau: { metres: { a: 0, x: 0 }, rompu: { id: 'a', rupture: { voie: 'fuite', sansCoup: false } } } });
    avanceEtapeCascade(banc.getState, (x) => x.target! + 10);
    expect(course().positions.a).toBe(1);
    expect(etape()?.kind, 'la route se tire avant la course').toBe('courseObstacle');
  });
});

describe('le Round de course (AA 83 l.25-42)', () => {
  it.each([[4, 2], [0, 1], [-1, 0], [-3, 0]] as const)('à %i DR, un coureur au Mouvement 4 avance de %i point', (dr, points) => {
    ouvrir('fleeing', [heros('a')], { champs: { positions: { a: 5, x: 0 } } });
    round({ dr: () => dr, adverse: () => -3 });
    expect(course().positions).toEqual({ a: 5 + points, x: 0 });
  });

  /** MUTATION : `entrepris` ôté de `courseRound` ou d'`auTest`, ou `subi` de `carte` (`poursuiteComplexe.ts`) : rouge. */
  it.each([['pursuing', 1, 2, 2], ['pursuing', -2, 1, 0], ['fleeing', -2, 0, 2]] as const)('sous les Vapeurs, le coureur %s, ses Calmes à %i DR : %i Calmes, il avance de %i devant une charrette (VDM 75 l.211)', (role, calme, calmes, points) => {
    const h = heros('a');
    applyOps(h, [VAPEURS], { idNeuf: idsDeTest, auteurId: null });
    ouvrir(role, [h], { champs: { positions: role === 'fleeing' ? { a: 5, x: 0 } : { x: 9, a: 0 } } });
    const depart = course().positions.a;
    ecrire({ obstacles: [pose('charrette', depart + 1)] });
    const duCalme = (e: CascadeStep) => e.teste?.skill?.id === 'calme';
    const vues = round({ dr: (e) => (duCalme(e) ? calme : 4), adverse: () => -3 });
    expect([vues.filter(duCalme).length, course().positions.a - depart]).toEqual([calmes, points]);
  });

  it('à −5 DR, à pied, il tombe ; le Round suivant, il se relève au lieu de courir', () => {
    ouvrir('fleeing', [heros('a')], { champs: { positions: { a: 5, x: 0 } } });
    round({ dr: () => -5, adverse: () => -3 });
    expect(hasCondition(acteur('a'), COND.aTerre, catalogue)).toBe(true);
    const vues = round({ adverse: () => -3 });
    expect(genres(vues)).toEqual(['courseRelevement', 'courseRound', 'courseCreer']);
    expect(vues[1].participants?.map((r) => r.id)).toEqual(['x']);
    expect([hasCondition(acteur('a'), COND.aTerre, catalogue), course().positions.a]).toEqual([false, 5]);
  });

  it.each([[4, 'accessible'], [3, 'intermediaire'], [2, 'difficile'], [1, 'tresDifficile']] as const)('au Mouvement %i, la course se teste en Difficulté %s', (movement, difficulty) => {
    ouvrir('fleeing', [heros('a', { movement })]);
    expect(etape()!.participants!.find((r) => r.id === 'a')!.difficulty).toBe(difficulty);
  });

  it('la Distance d’évasion atteinte, la proie échappe ; l’autre court encore', () => {
    ouvrir('fleeing', [heros('a'), heros('b')], { champs: { positions: { a: 9, b: 3, x: 0 } } });
    round({ adverse: () => -3 });
    expect(course()).toMatchObject({ fuyards: [{ id: 'b' }], abandonnes: [{ id: 'a' }] });
    ecrire({ positions: { ...course().positions, b: 9 } });
    round({ adverse: () => -3 });
    expect([courseEnPointsOf(banc.getState()), verdicts]).toEqual([undefined, []]);
  });

  it('Sonné, il ne court pas et reprend ses esprits, un pion par Round ; hors d’une bataille, rien de la course ne lui reste (LDB 16 l.125)', () => {
    ouvrir('fleeing', [heros('a')], { champs: { positions: { a: 5, x: 0 } } });
    poserLEtat(acteur('a'), COND.sonne, 2, catalogue);
    round({ dr: () => -1, adverse: () => -5 });
    ecrire({ positions: { a: 5, x: 0 }, obstacles: [] });
    expect(genres(round({ adverse: () => -5 }))).toContain('courseRelevement');
    expect([course().positions.a, acteur('a').conditions.find((c) => c.id === COND.sonne)?.value]).toEqual([5, 1]);
    poserLEtat(acteur('a'), COND.aTerre, 1, catalogue);
    ecrire({ positions: { a: 60, x: 0 }, obstacles: [] });
    round({ adverse: () => -5 });
    expect([courseEnPointsOf(banc.getState()), hasCondition(banc.getState().party[0], COND.aTerre, catalogue)]).toEqual([undefined, false]);
  });

  it.each([[undefined, true], [{ action: 'none' }, false], [{ movement: 'none' }, false], [{ movement: 'crawl' }, false]] as const)('privé par un effet de %o, le poursuivant court : %s (AA 83 l.47-49)', (gating, court) => {
    const activeEffects = gating ? [{ label: 'Entrave', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [{ op: 'restriction', gating }] }] : [];
    ouvrir('pursuing', [heros('a', { activeEffects } as never)]);
    expect(courseEnPointsOf(banc.getState()) !== undefined).toBe(court);
  });

  it('Empêtré, le coureur lutte contre l’entrave au lieu de courir', () => {
    ouvrir('fleeing', [heros('a')], { champs: { positions: { a: 5, x: 0 } } });
    round({ adverse: () => -3 });
    poserLEtat(acteur('a'), COND.empetre, 1, catalogue, { pose: { escapeStrength: 1 } });
    ecrire({ obstacles: [] });
    round({ adverse: () => -3 });
    const vues = round({ dr: () => 4, adverse: () => -3 });
    expect(genres(vues)[0]).toBe('courseLiberation');
    expect(hasCondition(acteur('a'), COND.empetre, catalogue)).toBe(false);
  });
});

describe('les Obstacles (AA 83 l.50-96)', () => {
  /** `a` court vers l'Obstacle `rangee`, à un point devant lui, `x` loin derrière. */
  const vers = (rangee: string, over: Partial<Combatant> = {}, milieu?: string) =>
    ouvrir('fleeing', [heros('a', over)], { milieu, champs: { evasion: 13, positions: { a: 6, x: 0 }, obstacles: [pose(rangee, 7)] } });

  it('négocié, il se passe et la course continue', () => {
    vers('charrette');
    const vues = round({ dr: (e) => (e.kind === 'courseRound' ? 4 : 0), adverse: () => -3 });
    expect(genres(vues)).toEqual(['courseRound', 'courseDevantLObstacle', 'courseFranchir', 'courseCreer']);
    expect(course().positions.a, 'un point avant l’Obstacle, un point après').toBe(8);
  });

  it('raté, il arrête le coureur jusqu’au Round suivant quand il barre la route', () => {
    vers('charrette');
    round({ dr: (e) => (e.kind === 'courseRound' ? 4 : -1), adverse: () => -3 });
    expect(course()).toMatchObject({ positions: { a: 7 }, arretes: [], round: 2 });
    const vues = round({ dr: () => 0, adverse: () => -3 });
    expect(genres(vues)).toEqual(['courseRound', 'courseDevantLObstacle', 'courseFranchir', 'courseCreer']);
    expect(course().positions.a).toBe(8);
  });

  it('raté, il inflige ses conséquences', () => {
    vers('caisses-de-marchandises');
    const vues = round({ dr: (e) => (e.kind === 'courseRound' ? 0 : -1), adverse: () => -3, de: 11 });
    expect(genres(vues)).toContain('courseCasse');
    expect(hasCondition(acteur('a'), COND.aTerre, catalogue)).toBe(true);
    expect(banc.getState().journal.some((e) => e.sorte === 'compte' && e.compte.flux === 'poursuite' && e.compte.quoi === 'casse')).toBe(true);
  });

  it('éclaboussé, il perd deux DR en Sociabilité jusqu’à sa toilette ; au nid-de-poule, il se tord la cheville', () => {
    const rater = () => round({ dr: (e) => (e.kind === 'courseRound' ? 0 : -1), adverse: () => -3 });
    vers('flaque-d-eau-sale');
    rater();
    const souille = () => (acteur('a').activeEffects ?? []).filter((e) => e.effectId === 'souille').length;
    expect(souille()).toBe(1);
    applyOps(acteur('a'), spellOps(garanti(entreeDe('spells', 'toilette', catalogue), 'toilette', 'sort').effects, 'target'), { auteurId: null, idNeuf: idsDeTest, catalogue });
    expect(souille()).toBe(0);
    vers('nid-de-poule');
    rater();
    expect([acteur('a').criticalWounds, banc.getState().journal.some((e) => JSON.stringify(e).includes('cheville-tordue'))]).toEqual([1, true]);
  });

  it('il se contourne dès sept points d’évasion, au prix du reste du Round, ou s’attend', () => {
    vers('charrette');
    round({ dr: () => 4, adverse: () => -3, choisir: (e) => (e.kind === 'courseDevantLObstacle' ? 'contourner' : undefined) });
    expect(course().positions.a).toBe(7);
    ecrire({ evasion: 5, positions: { a: 6, x: 4 }, obstacles: [pose('charrette', 7)] });
    const [, choix] = round({ adverse: () => -3, choisir: (e) => (e.kind === 'courseDevantLObstacle' ? 'arreter' : undefined) });
    expect(choix.options?.map((o) => o.key)).toEqual(['negocier', 'arreter']);
    expect(course().positions.a).toBe(7);
  });

  it('inaperçu, il ne se choisit pas et se négocie plus durement', () => {
    vers('nid-de-poule');
    const vues = round({ dr: (e) => (e.kind === 'coursePerception' ? -1 : 0), adverse: () => -3 });
    expect(genres(vues)).toEqual(['courseRound', 'coursePerception', 'courseFranchir', 'courseCreer']);
    expect(vues[2].difficulty).toBe('difficile');
  });

  it('la charrette de choux renversée laisse deux Obstacles, la charrette et les choux', () => {
    vers('charrette-de-choux');
    round({ dr: (e) => (e.kind === 'courseRound' ? 0 : -1), adverse: () => -3 });
    expect(course().obstacles.map((o) => o.rangee).filter((r) => r.startsWith('ch'))).toEqual(['charrette', 'choux-eparpilles']);
    expect(hasCondition(acteur('a'), COND.surpris, catalogue)).toBe(true);
  });

  it('le seau renversé laisse sa flaque derrière le coureur', () => {
    vers('seau-d-entrailles-de-poisson');
    round({ dr: (e) => (e.kind === 'courseRound' ? 0 : -1), adverse: () => -3 });
    expect(course().obstacles).toEqual(expect.arrayContaining([expect.objectContaining({ rangee: 'flaque-d-entrailles-de-poisson', passes: ['a'] })]));
  });

  it('l’ouvrier teste sa propre chute', () => {
    vers('ouvrier-sur-une-echelle');
    round({ dr: (e) => (e.kind === 'courseRound' ? 0 : -1), adverse: () => -3 });
    const [passant] = course().figurants;
    expect(course().fiches?.find((f) => f.id === passant)?.creatureId).toBe('jeune-citadin');
    expect(banc.getState().journal.some((e) => e.sorte === 'jet' && e.camp.nom === 'Jeune Citadin')).toBe(true);
  });

  it('les sables mouvants resserrent leur étreinte chaque Round, puis étouffent qui perd son calme', () => {
    vers('sables-mouvants');
    round({ dr: (e) => (e.kind === 'courseRound' ? 0 : -1), adverse: () => -3 });
    expect(course().enlises).toEqual({ a: { rangee: 'sables-mouvants', rounds: 0 } });
    const force = () => acteur('a').conditions.find((c) => c.id === COND.empetre)?.pionsLies?.[0]?.entrave?.escapeStrength ?? 0;
    const avant = force();
    expect(avant).toBeGreaterThanOrEqual(21);
    resserrerLEtreinte(acteur('a'), COND.empetre, 80);
    expect(genres(round({ dr: () => -5, adverse: () => -5, de: 7 }))).toContain('courseEtreinte');
    expect(force()).toBe(avant + 87);
    ecrire({ enlises: { a: { rangee: 'sables-mouvants', rounds: 5 } }, positions: { a: 7, x: 0 } });
    expect(genres(round({ dr: () => -5, adverse: () => -5 }))).toContain('courseNoyade');
    expect(acteur('a').activeEffects?.some((e) => e.suffocates)).toBe(true);
    const blessures = acteur('a').wounds.current;
    round({ dr: () => -5, adverse: () => -5 });
    expect(acteur('a').wounds.current).toBe(blessures - 1);
  });
});

describe('le rattrapage (AA 83 l.42 ; LDB 15 l.94)', () => {
  it('le poursuivant charge une proie, ou la dépasse pour une plus lointaine', () => {
    ouvrir('pursuing', [heros('a'), heros('b')], { adversaires: [adversaireDeCourse('x', 'x'), adversaireDeCourse('y', 'y')], champs: { positions: { x: 1, y: 4, a: 0, b: 0 } } });
    const vues = round({ adverse: () => -3, choisir: (e) => (e.meta?.coureur === 'a' ? 'charger:x' : 'depasser') });
    expect(vues.filter((e) => e.kind === 'courseRattrapage').map((e) => e.options?.map((o) => o.key))).toEqual([['charger:x', 'depasser'], ['charger:x', 'depasser']]);
    expect(course()).toMatchObject({ fuyards: [{ id: 'y' }], poursuivants: [{ id: 'b' }], abandonnes: [{ id: 'x', face: 'a' }] });
    ecrire({ positions: { ...course().positions, y: 1, b: 0 }, obstacles: [] });
    round({ adverse: () => -3 });
    expect(verdicts).toMatchObject([{ rejoints: true, abandonnes: [] }]);
    expect([...verdicts[0].fuyards].sort()).toEqual(['x', 'y']);
    expect([...verdicts[0].poursuivants].sort()).toEqual(['a', 'b']);
  });

  it('une proie dépassée de tous échappe', () => {
    ouvrir('pursuing', [heros('a')], { adversaires: [adversaireDeCourse('x', 'x'), adversaireDeCourse('y', 'y')], champs: { positions: { x: 1, y: 6, a: 0 } } });
    round({ adverse: () => -3, choisir: (e) => (e.kind === 'courseRattrapage' ? 'depasser' : undefined) });
    expect(course()).toMatchObject({ fuyards: [{ id: 'y' }], abandonnes: [{ id: 'x' }] });
    expect(ecartAuPlusProche(course(), 'x')).toBe(Infinity);
  });

  it('un adversaire charge la proie qu’il rejoint : la rencontre s’ouvre', () => {
    ouvrir('fleeing', [heros('a')], { champs: { positions: { a: 1, x: 0 } } });
    round({ dr: () => -3, adverse: () => 0 });
    expect(verdicts).toMatchObject([{ rejoints: true, fuyards: ['a'], poursuivants: ['x'] }]);
  });
});

describe('créer un Obstacle (AA 83 l.60-69)', () => {
  it('trouvé et déployé, il barre la route des poursuivants seuls', () => {
    ouvrir('fleeing', [heros('a')], { milieu: 'village', champs: { positions: { a: 4, x: 0 } } });
    const vues = round({ dr: () => 0, adverse: () => -3, choisir: (e) => (e.kind === 'courseCreer' ? 'chercher:a' : undefined) });
    expect(genres(vues)).toEqual(['courseRound', 'courseCreer', 'courseChercher', 'courseTrouver', 'coursePoser']);
    expect(vues[2].difficulty).toBe('intermediaire');
    expect(course().obstacles).toEqual(expect.arrayContaining([expect.objectContaining({ position: 5, passes: ['a'] })]));
  });

  it('raté, il coûte un point ; impressionnant, il Empêtre', () => {
    ouvrir('fleeing', [heros('a')], { milieu: 'village', champs: { positions: { a: 4, x: 0 } } });
    round({ dr: (e) => (e.kind === 'coursePoser' ? -4 : 0), adverse: () => -3, choisir: (e) => (e.kind === 'courseCreer' ? 'chercher:a' : undefined) });
    expect([course().positions.a, hasCondition(acteur('a'), COND.empetre, catalogue)]).toEqual([4, true]);
  });

  it('raté à un point du poursuivant, il se paie aussitôt : la proie est rejointe dans le Round', () => {
    ouvrir('fleeing', [heros('a')], { milieu: 'village', champs: { positions: { a: 0, x: 0 } } });
    const vues = round({ dr: (e) => (e.kind === 'coursePoser' ? -1 : 0), adverse: () => -2, choisir: (e) => (e.kind === 'courseCreer' ? 'chercher:a' : undefined) });
    expect([genres(vues).includes('coursePoser'), verdicts.length]).toEqual([true, 1]);
  });

  it('un objet lâché dont la règle fait un Obstacle se dépense', () => {
    const [objet] = REGLE.obstacles.find((o) => o.objets)!.objets!;
    const a = heros('a', { items: [{ uid: 'i1', trappingId: objet, label: objet, qty: 2, kind: 'autre', qualities: [] }] as never });
    ouvrir('fleeing', [a], { milieu: 'desert', champs: { positions: { a: 4, x: 0 } } });
    const vues = round({ dr: () => 0, adverse: () => -3, choisir: (e) => (e.kind === 'courseCreer' ? 'lacher:a:i1' : undefined) });
    expect(vues.find((e) => e.kind === 'courseCreer')?.options?.map((o) => o.key), 'le désert n’offre rien d’autre').toEqual(['rien', 'lacher:a:i1']);
    expect(acteur('a').items?.[0].qty).toBe(1);
    expect(course().obstacles.some((o) => REGLE.obstacles.find((x) => x.id === o.rangee)?.objets?.includes(objet))).toBe(true);
  });
});

describe('l’épuisement (AA 83 l.72-112)', () => {
  it('au dixième Round couru d’affilée, à pied, une Résistance ratée exténue ; s’arrêter remet le compte à zéro', () => {
    ouvrir('fleeing', [heros('a')], { champs: { positions: { a: 5, x: 0 }, foulees: { a: 9 } } });
    const vues = round({ dr: (e) => (e.kind === 'courseEpuisement' ? -1 : 0), adverse: () => -5 });
    expect(vues.find((e) => e.kind === 'courseEpuisement')?.difficulty).toBe('tresFacile');
    expect(hasCondition(acteur('a'), COND.extenue, catalogue)).toBe(true);
    poserLEtat(acteur('a'), COND.aTerre, 1, catalogue);
    ecrire({ positions: { a: 5, x: 0 }, obstacles: [] });
    round({ adverse: () => -5 });
    round({ adverse: () => -5 });
    expect(course().foulees.a ?? 0).toBeLessThanOrEqual(1);
  });

  it('passé le vingt-sixième, le dernier Test se répète', () => {
    ouvrir('fleeing', [heros('a')], { champs: { positions: { a: 5, x: 0 }, foulees: { a: 30 } } });
    const e = round({ adverse: () => -5 }).find((x) => x.kind === 'courseEpuisement');
    expect([e?.difficulty, e?.mods?.some((m) => m.value === -10)]).toEqual(['impossible', true]);
  });
});

describe('en selle (AA 83 l.25, AA 83 l.76 ; EDOC 043 l.41-47, EDOC 044 l.72)', () => {
  const cheval = (ownerId: string): Possession => ({ uid: 'pos-cheval', nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'cheval-de-monte' } });
  const bete = () => garanti(porteurParId(banc.getState(), 'pos-cheval'), 'pos-cheval', 'monture');
  const cavalier = (champs: Partial<CourseEnPoints> = {}) => {
    banc.setState({ possessions: [cheval('a')] } as never);
    ouvrir('fleeing', [heros('a', { skills: [{ id: 'chevaucher', advances: 1 }] as never })], { champs: { evasion: 13, positions: { a: 5, x: 0 }, ...champs } });
  };

  it('le Mouvement et l’épuisement sont ceux de la bête, la Compétence celle du cavalier', () => {
    cavalier({ foulees: { a: 23 } });
    const vues = round({ dr: (e) => (e.kind === 'courseEpuisement' ? -4 : e.kind === 'courseRelancer' ? -1 : 0), adverse: () => -3 });
    expect(vues[0].participants?.find((r) => r.id === 'a')?.teste).toEqual({ skill: { id: 'chevaucher' } });
    expect(course().positions.a).toBe(5 + Math.floor((bete().movement * 4) / 10));
    expect(genres(vues)).toEqual(expect.arrayContaining(['courseEpuisement', 'courseRelancer']));
    expect(bete().conditions.find((c) => c.id === COND.extenue)?.value).toBe(2);
    expect(course().auPas).toEqual(['a']);
  });

  it('désarçonné sur un Échec Stupéfiant, le pied peut rester pris : la bête le traîne, puis il tire trois DR pour l’en dégager', () => {
    cavalier();
    const vues = round({ dr: () => -6, adverse: () => -3 });
    const pied = () => acteur('a').conditions.find((c) => c.id === 'pied-dans-l-etrier');
    expect(vues.map((e) => e.teste)).toContainEqual({ skill: { id: 'esquive' } });
    expect(pied()).toBeDefined();
    expect(acteur('a').wounds.current).toBeLessThan(acteur('a').wounds.max);
    expect(genres(round({ dr: () => 1, adverse: () => -3 }))[0]).toBe('courseLiberation');
    expect(pied()?.drCumule).toBeGreaterThan(0);
    for (let i = 0; i < 3 && pied(); i++) round({ dr: () => 1, adverse: () => -3 });
    expect(pied()).toBeUndefined();
    expect(genres(round({ adverse: () => -3 }))[0]).toBe('courseRelevement');
  });
});

describe('à l’attelage (AA 83 l.25 ; EDOC 044 l.72-105)', () => {
  /** La diligence du groupe en course, aux rênes de « a » sauf `auChoix`. */
  const cocher = ({ vehicule = true, auChoix = false } = {}) => {
    const diligence = garanti(entreeDe('vehicles', 'diligence', catalogue), 'diligence', 'véhicule');
    banc.setState({ travelPlan: { routeId: 'r1', fromPlaceId: 'pa', toPlaceId: 'pb', mode: 'diligence', hoursPerDay: 6, km: 12, kmDone: 0, interrupted: false, attelage: naitreLAttelageLoue('diligence', catalogue), ...(vehicule ? { vehicle: { ...vehicleCombatant(diligence)!, camp: 'groupe' } } : {}) } } as never);
    const party = [heros('a', { skills: [{ id: 'conduite-d-attelage', advances: 1 }] as never }), heros('b')];
    banc.setState({ party } as never);
    ouvrirLaPoursuite(banc.getState, banc.setState, {
      fuyards: party.map(({ id }) => ({ id })), poursuivants: [{ id: 'x' }], fiches: [adversaireDeCourse('x', 'x')], distance: 5, skill: 'conduite-d-attelage', suite: { verbe: 'ouvrirLaRencontre', encounter: 'enc' },
    });
    if (auChoix) return;
    avanceEtapeCascade(banc.getState, undefined, () => 'a');
    tirerLaRoute();
    ecrire({ obstacles: [] });
  };

  it('le cocher court pour tous, au Mouvement du véhicule ; rejoint, chacun de ses passagers l’est', () => {
    cocher();
    expect(course()).toMatchObject({ fuyards: [{ id: 'a' }], attelage: { cocher: 'a', betes: ['attelage-1', 'attelage-2'], passagers: ['b'] } });
    ecrire({ positions: { a: 1, x: 0 } });
    round({ dr: () => -3, adverse: () => 0 });
    expect(verdicts).toMatchObject([{ rejoints: true, fuyards: ['a', 'b'] }]);
    expect(verdicts[0].fiches?.map((f) => f.id)).toEqual(['x']);
  });

  it('deux savent mener l’attelage : le groupe choisit qui prend les rênes, le meilleur proposé (LDB 12 l.189)', () => {
    cocher({ auChoix: true });
    const e = etape()!;
    expect([e.kind, e.defaultChoice, e.options?.map((o) => o.key).sort()]).toEqual(['courseAttelage', 'a', ['a', 'b']]);
    avanceEtapeCascade(banc.getState, undefined, () => 'b');
    expect(course().attelage).toMatchObject({ cocher: 'b', passagers: ['a'] });
  });

  it('un Échec Stupéfiant tire un Problème de véhicule ; hors d’usage, il laisse ses occupants à pied', () => {
    cocher();
    ecrire({ evasion: 13 });
    const vues = round({ dr: () => -7, adverse: () => -3, de: (e) => (e.table ? 100 : 2) });
    expect(genres(vues)).toContain('courseVehicule');
    expect(vues.filter((e) => e.de).map((e) => e.actorId), 'les Blessures de chacun à la porte').toEqual(expect.arrayContaining(['a', 'b']));
    expect(course()).toMatchObject({ fuyards: [{ id: 'a' }, { id: 'b' }], aPied: ['a', 'b'] });
    expect([course().attelage, course().positions.b]).toEqual([undefined, course().positions.a]);
    expect(hasCondition(acteur('a'), COND.aTerre, catalogue), 'le cocher tombe aussi').toBe(true);
    expect(banc.getState().travelPlan?.mode, 'le trajet finit à pied').toBe('pied');
  });

  /** La diligence endommagée, au premier Round de sa course. */
  const cocherEndommage = () => {
    cocher();
    poserLEtat(vehicule(), 'vehicule-endommage', 1, catalogue);
    ecrire({ evasion: 40, positions: { a: 5, x: 0 } });
    round({ dr: () => 0, adverse: () => -5 });
    ecrire({ obstacles: [pose(REGLE.obstacles[0].id, 1000)] });
  };
  const vehicule = (): Combatant => garanti(banc.getState().travelPlan?.vehicle, 'diligence', 'véhicule du trajet');
  const etats = () => vehicule().conditions.map((c) => [c.id, c.roundsLeft]);

  it('au pas, un élément cassé n’est pas un Accident (EDOC 044 l.95-103)', () => {
    cocherEndommage();
    const vues = round({ dr: (e) => (e.kind === 'courseRound' ? -7 : 0), adverse: () => -3, de: (e) => (e.table ? 85 : 1) });
    expect(acteur('b').wounds.max - acteur('b').wounds.current, 'une Blessure à chaque occupant').toBe(1);
    expect(vues.filter((e) => e.kind === 'testDeclencheEnBande').map((e) => e.participants!.map((r) => [r.id, r.teste, r.difficulty])), 'le cocher seul tâche de ne pas tomber (EDOC 044 l.91)')
      .toEqual([[['a', { skill: { id: 'athletisme' } }, 'intermediaire']]]);
  });

  it('endommagé, il va au pas tant que son cocher ne choisit pas de le forcer, choix rouvert à chaque Round (EDOC 044 l.99)', () => {
    cocherEndommage();
    const avant = course().positions.a;
    const [choix] = round({ adverse: () => -5 });
    expect([choix.kind, choix.defaultChoice, choix.options?.map((o) => o.key)]).toEqual(['courseAllure', 'pas', ['pas', 'forcer']]);
    expect(choix.options![1].label).toContain('1d10 Rounds');
    expect([course().positions.a - avant, etats()]).toEqual([1, [['vehicule-endommage', undefined]]]);
    expect(etape()?.kind).toBe('courseAllure');
  });

  it('forcé, il court à pleine vitesse et se brise au Round que dit le dé, sans plus rien demander (EDOC 044 l.99)', () => {
    cocherEndommage();
    const avant = course().positions.a;
    const vues = round({ adverse: () => -5, de: (e) => (e.de?.spec.sides === 10 ? 2 : 1), choisir: (e) => (e.kind === 'courseAllure' ? 'forcer' : undefined) });
    expect(genres(vues)[0]).toBe('courseAllure');
    expect(course().positions.a - avant).toBe(2);
    expect(etats()).toEqual([['vehicule-endommage', undefined], ['vehicule-force', 1]]);
    const casse = round({ adverse: () => -5, de: 1 });
    expect(genres(casse)).not.toContain('courseAllure');
    expect(lances(casse), 'lancé plus vite que la marche, Cassé est un Accident (l.276)').toEqual(ACCIDENT);
    expect([course().attelage, course().aPied]).toEqual([undefined, ['a', 'b']]);
    expect(banc.getState().travelPlan?.mode, 'le trajet finit à pied').toBe('pied');
  });

  /** Les dés de monde d'un Round, dans l'ordre où ils tombent. */
  const lances = (vues: CascadeStep[]) => vues.flatMap((e) => (e.table ? ['table'] : e.de ? [`${e.de.spec.n}d${e.de.spec.sides}`] : []));
  /** Les dés d'un Accident : le véhicule et ses deux occupants. EDOC 044 l.85-87 */
  const ACCIDENT = ['2d10', '2d10', '2d10'];
  const FORCER = (e: CascadeStep) => (e.kind === 'courseAllure' ? 'forcer' : undefined);

  it('le véhicule que son délai brise ne tire pas en plus le Problème de l’Échec Stupéfiant du même Round (EDOC 044 l.72, l.99)', () => {
    cocherEndommage();
    const vues = round({ dr: (e) => (e.kind === 'courseRound' ? -7 : 0), adverse: () => -3, de: 1, choisir: FORCER });
    expect(genres(vues)).not.toContain('courseVehicule');
    expect(lances(vues).filter((d) => d === '2d10')).toEqual(ACCIDENT);
  });

  it('semé avant l’échéance, le délai court encore en route, et le véhicule casse au pas (EDOC 044 l.93, l.99)', () => {
    cocherEndommage();
    ecrire({ evasion: 7 });
    round({ adverse: () => -5, de: 9, choisir: FORCER });
    expect([courseEnPointsOf(banc.getState()), etats()]).toEqual([undefined, [['vehicule-endommage', undefined], ['vehicule-force', 8]]]);
    banc.setState({ battle: null } as never);
    banc.getState().avancerLeTemps(10);
    draineEtapes(banc.getState, 40, () => 1);
    expect(etats().map(([id]) => id)).toContain('vehicule-hors-d-usage');
    expect(banc.getState().travelPlan?.mode).toBe('pied');
  });

  it('les Rounds passés en route sortent du délai que garde le véhicule possédé (EDOC 044 l.99)', () => {
    cocher();
    poserLEtat(vehicule(), 'vehicule-force', 1, catalogue, { duree: { roundsLeft: 8 } });
    const possede = { uid: vehicule().id, ownerId: 'a', nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] } satisfies Possession;
    banc.setState({ battle: null, possessions: [possede] });
    banc.getState().avancerLeTemps(3);
    expect(banc.getState().possessions).toMatchObject([{ conditions: [{ id: 'vehicule-force', roundsLeft: 5 }] }]);
    expect(etats()).toEqual([['vehicule-force', 5]]);
  });

  it('chaque bête de l’attelage passe son Test de Résistance, et porte son Exténué au trajet (AA 83 l.74-76)', () => {
    cocher();
    ecrire({ foulees: { a: 30 }, positions: { a: 5, x: 0 }, evasion: 13 });
    const vues = round({ dr: (e) => (e.kind === 'courseEpuisement' ? -1 : 0), adverse: () => -3 });
    expect(vues.filter((e) => e.kind === 'courseEpuisement').map((e) => e.actorId)).toEqual(['attelage-1', 'attelage-2']);
    expect(banc.getState().travelPlan!.attelage!.map((b) => hasCondition(b, COND.extenue, catalogue))).toEqual([true, true]);
  });

  it('le poursuivant à pied court et s’épuise à pied', () => {
    cocher();
    ecrire({ foulees: { x: 9 }, positions: { a: 5, x: 0 } });
    expect(etape()?.participants?.map((r) => [r.id, r.teste && 'skill' in r.teste && r.teste.skill?.id])).toEqual(expect.arrayContaining([['a', 'conduite-d-attelage'], ['x', 'athletisme']]));
  });
});

describe('jusqu’au bout, au hasard des dés et des choix', () => {
  it.each(['ville', 'foret', 'village', 'marais', 'prairie', 'desert'])('au milieu %s, chaque course trouve son issue', (milieu) => {
    for (const role of ['fleeing', 'pursuing'] as const) for (let graine = 1; graine <= GRAINES; graine++) {
      banc.setState({ journal: [], sequence: null, pendingCascade: null, suspendedCascades: [] } as never);
      banc.getState().ensemencerLeTirage(graine);
      ouvrir(role, [heros('a'), heros('b', { movement: 3 })], { adversaires: [adversaireDeCourse('x', 'x'), adversaireDeCourse('y', 'y', 5)], milieu });
      let n = graine;
      draineEtapes(banc.getState, 3000, undefined, (e) => e.options?.[(n = (n * 31 + 7) % 101) % e.options.length].key);
      expect([role, graine, banc.getState().sequence]).toEqual([role, graine, null]);
      expect(banc.getState().journal.some((e) => e.sorte === 'jalon' && e.jalon.flux === 'poursuite' && e.jalon.moment === 'cloture')).toBe(true);
    }
  });
});
