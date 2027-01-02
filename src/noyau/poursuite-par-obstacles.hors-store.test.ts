/**
 * LA POURSUITE PAR OBSTACLES (MyEdO/game#7389), sur un catalogue de fixture : ses quatre issues pour un groupe poursuivi
 * et un groupe poursuivant, ses Facteurs, ses Obstacles et l'apport des Talents. CRB 032 l.79-141 ; CRB 021
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { FacteurDePoursuite, VerdictDePoursuite } from '../engine/pursuit';
import type { Combatant, LigneDeSource } from '../engine/types';
import { garanti } from '../lib/garanti';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { deAuDR, draineEtapes } from './cascade.testkit';
import { courseDObstaclesOf } from './poursuiteParObstacles';
import { ouvrirLaPoursuite, pursuitOf } from './pursuitFlow';
import { TESTS_DE_LA_POURSUITE, VALEURS_DE_LA_POURSUITE, adversaireDeCourse, avecLesValeursDeLaPoursuite } from './pursuit.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import type { CascadeStep } from './pendings/cascade';
import type { WorldMap } from './worldMap';

const source = { book: 'core-rulebook-5e', page: 158 } as const;
const competence = (id: string, characteristic: 'agilite' | 'force') => ({ type: 'skills' as const, id, label: id, acces: 'base' as const, characteristic, source });
const enjeu = (id: string) => ({ type: 'stakes' as const, id, label: id, cascade: 'combat' as const, source });
const coureurAPied = (id: string, poursuite: object, champs: object = {}) => ({ type: 'talents' as const, id, label: id, max: null, source, combat: { poursuite }, ...champs });
/** Les Vapeurs. VDM 75 l.211 */
const VAPEURS = { op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp;
/** Rangée 1 : deux Tests au choix ; 2 : un Test par rôle ; 3 : celui de l'allure ; 4 : celui que sert la corde. */
const catalogue = catalogueDeTest({
  ...LIVRE_DU_PERSONNAGE,
  coeur: '5e',
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'skills.json': [...['athletisme', 'chevaucher', 'natation', 'escalade'].map((id) => competence(id, 'agilite')), ...['esquive', 'discretion', 'pistage', 'calme'].map((id) => competence(id, 'force')), { ...competence('vol', 'agilite'), acces: 'avancee' as const }],
  'talents.json': [
    coureurAPied('fuyard-ne', { role: 'fleeing', dr: 1 }), coureurAPied('traqueur-ne', { role: 'pursuing', dr: 1 }),
    coureurAPied('nageur-ne', { mouvementPar: { id: 'natation' }, dr: 2 }), coureurAPied('cavalier-ne', { mouvementPar: { id: 'chevaucher' }, movement: 1 }),
    coureurAPied('marcheur-ne', { surSonTerrain: true, dr: 2 }, { specsSource: 'terrainsDElection' }),
  ] as never,
  'trappings.json': [{ type: 'trapping', id: 'corde', label: 'Corde', trappingType: 'trapping', source }] as never,
  'terrains-d-election.json': [{ id: 'bois', milieux: ['foret'] }, { id: 'plaines', milieux: ['plaine'] }].map((t) => ({ type: 'terrains-d-election', label: t.id, source, ...t })) as never,
  'milieux.json': [
    { type: 'milieux', id: 'foret', label: 'Forêt', source, couvert: 'dense' }, { type: 'milieux', id: 'plaine', label: 'Plaine', source, couvert: 'ouvert' },
  ] as never,
  'regles.json': [{
    type: 'regles', id: 'poursuite', label: 'Poursuite', source,
    tests: TESTS_DE_LA_POURSUITE, valeursDeLaPoursuite: VALEURS_DE_LA_POURSUITE,
    obstaclesDePoursuite: { id: 'obstacles-du-banc' },
  }] as never,
  'tables.json': [{
    type: 'tables', kind: 'tiree', id: 'obstacles-du-banc', label: 'Obstacles du banc', source, stake: { key: { dataset: 'combat', kind: 'poursuite-obstacle' } }, die: { n: 1, sides: 4 }, entries: [
      { id: 'chariot', min: 1, max: 1, label: 'Un chariot', ops: [], obstacle: { voies: [{ skill: { id: 'athletisme' } }, { skill: { id: 'esquive' } }] } },
      { id: 'fourre', min: 2, max: 2, label: 'Un fourré', ops: [], obstacle: { voies: [{ skill: { id: 'discretion' }, role: 'fleeing' }, { skill: { id: 'pistage' }, role: 'pursuing' }] } },
      { id: 'decouvert', min: 3, max: 3, label: 'À découvert', ops: [], obstacle: { voies: [{ skill: { id: 'chevaucher' }, mouvementPar: { id: 'chevaucher' } }] } },
      { id: 'mur', min: 4, max: 4, label: 'Un mur', ops: [], obstacle: { voies: [{ skill: { id: 'escalade' }, objet: { id: 'corde' } }] } },
    ],
  }] as never,
  'stakes.json': ['poursuite-oppose', 'poursuite-obstacle', 'poursuite-franchir', 'agir-malgre-effet'].map(enjeu),
});

/** Une carte d'un lieu, où se tient le groupe, dans une région au `milieu`. */
const carte = (milieu: string): WorldMap => ({
  id: 'w', label: 'W', routes: [], regions: [{ id: 'r', label: 'Région', milieux: [milieu] }], places: [{ id: 'l', label: 'Lieu', region: { id: 'r' }, services: [] }],
} as never);

let banc: Banc;
let combats: string[];
let verdicts: VerdictDePoursuite[];
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  combats = [];
  verdicts = [];
  banc.setState({ lancerLeCombat: (id: string, _suite: undefined, opts: { poursuite: VerdictDePoursuite }) => { combats.push(id); verdicts.push(opts.poursuite); } } as never);
});
afterEach(() => { expect(banc.getState().sequence).toBeNull(); });

const caracteristiques = (over: Partial<Combatant['characteristics']>): Combatant['characteristics'] => ({ ...combattantDeTest({ id: 'x' }).characteristics, ...over });
const heros = (id: string, over: Partial<Combatant> = {}) => combattantDeTest({ id, label: id, camp: 'groupe', movement: 4, characteristics: caracteristiques({ agilite: 45, force: 45 }), ...over });
const adversaireDe = (id: string, movement = 4, agilite = 45) => adversaireDeCourse(id, id, movement, agilite);

interface Joue { etapes: CascadeStep[]; facteurs?: readonly FacteurDePoursuite[]; requis?: number; franchis?: number; issue?: string }

/** Joue la poursuite du groupe `party` au rôle `role` : `dr`, le DR visé de chaque jet ; `rangee`, le dé de l'Obstacle.
 *  L'adversaire, que nul siège ne tient, jette à la graine du banc. */
function courir(role: RoleDansLaPoursuite, party: Combatant[], { adversaire = adversaireDe('x'), dr = () => 0, rangee = 1, milieu, skill, choix }: {
  adversaire?: Combatant; dr?: (etape: CascadeStep) => number; rangee?: number; milieu?: string; skill?: string; choix?: 'partir' | 'rester' | readonly string[];
} = {}): Joue {
  banc.setState({ party, ...(milieu ? { worldMap: carte(milieu), compagnies: banc.getState().compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, position: { lieu: 'l' } } : c)) } : {}) } as never);
  banc.getState().ensemencerLeTirage(1);
  const groupe = party.map(({ id }) => ({ id }));
  const [fuyards, poursuivants] = role === 'fleeing' ? [groupe, [{ id: adversaire.id }]] : [[{ id: adversaire.id }], groupe];
  ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards, poursuivants, fiches: [adversaire], distance: 4, ...(skill ? { skill } : {}), suite: { verbe: 'ouvrirLaRencontre', encounter: 'enc' } });
  expect(pursuitOf(banc.getState()), 'la Distance du LDB ne court pas').toBeNull();
  const etapes = draineEtapes(banc.getState, 60, (etape, rang) => (etape.table ? rangee : deAuDR(rang ?? etape, dr(etape))), choix && ((etape) => (typeof choix === 'string' ? [choix] : choix).find((k) => etape.options?.some((o) => o.key === k)) as never));
  const journal = banc.getState().journal;
  const compte = journal.flatMap((e) => (e.sorte === 'compte' && e.compte.flux === 'poursuite' ? [e.compte] : []));
  const facteurs = compte.find((c) => c.quoi === 'facteurs');
  const obstacles = compte.find((c) => c.quoi === 'obstacles');
  const issue = journal.flatMap((e) => (e.sorte === 'jalon' && e.jalon.flux === 'poursuite' && e.jalon.moment === 'cloture' ? [e.jalon.issue] : []))[0];
  return {
    etapes, issue, ...(facteurs?.quoi === 'facteurs' ? { facteurs: facteurs.facteurs, requis: facteurs.requis } : {}),
    ...(obstacles?.quoi === 'obstacles' ? { franchis: obstacles.franchis } : {}),
  };
}

const parGenre = (j: Joue, kind: string) => j.etapes.filter((e) => e.kind === kind);
/** La rangée de `id` au Test opposé. */
const rangeeDe = (j: Joue, id: string) => garanti(parGenre(j, 'poursuiteOppose')[0]?.participants?.find((r) => r.id === id), id, 'rangée du Test opposé');
/** Le DR visé à chaque genre d'étape, 0 par défaut. */
const auxDR = (oppose: number, franchir = 0) => (e: CascadeStep) => (e.kind === 'poursuiteOppose' ? oppose : franchir);

describe('les quatre issues (CRB 032 l.118-126)', () => {
  it.each([
    ['fleeing', 2, 'escaped', []], ['fleeing', -2, 'caught', ['enc']],
    ['pursuing', 2, 'caught', ['enc']], ['pursuing', -2, 'escaped', []],
  ] as const)('le groupe %s, chacun à %i DR à son Obstacle : %s', (role, dr, issue, ouverts) => {
    const j = courir(role, [heros('a'), heros('b')], { dr: auxDR(0, dr) });
    expect([j.issue, combats, parGenre(j, 'poursuiteObstacle').length, parGenre(j, 'poursuiteFranchir').length]).toEqual([issue, ouverts, 2, 2]);
  });
});

describe('qui a franchi son Obstacle quand les siens échouent choisit, hors d’un combat aussi (CRB 032 l.124-126)', () => {
  const seul = (e: CascadeStep) => (e.kind === 'poursuiteFranchir' && e.actorId === 'a' ? 2 : e.kind === 'poursuiteOppose' ? 0 : -2);

  it('poursuivi, il s’échappe et la rencontre s’ouvre aux autres', () => {
    const j = courir('fleeing', ['a', 'b', 'c'].map((id) => heros(id)), { dr: seul, choix: 'partir' });
    expect([j.issue, combats]).toEqual(['caught', ['enc']]);
    expect(verdicts[0]).toMatchObject({ rejoints: true, fuyards: ['b', 'c'], abandonnes: [{ id: 'a' }] });
  });

  it('poursuivant, il rejoint seul le plus lent, ou renonce et la rencontre ne s’ouvre pas', () => {
    const trois = () => ['a', 'b', 'c'].map((id) => heros(id));
    courir('pursuing', trois(), { dr: seul, choix: 'partir' });
    expect(verdicts).toMatchObject([{ rejoints: false, poursuivants: ['b', 'c'], abandonnes: [{ id: 'x', face: 'a' }] }]);
    courir('pursuing', trois(), { dr: seul, choix: 'rester' });
    expect(combats).toEqual(['enc']);
  });
});

describe('à plusieurs d’un même joueur, ceux qui ont franchi le leur répondent d’une voix (CRB 032 l.124-126 ; MyEdO/game#7875)', () => {
  const cinq = () => ['a', 'b', 'c', 'd', 'e'].map((id) => heros(id)), deux = (e: CascadeStep) => (e.kind === 'poursuiteFranchir' && ['a', 'b'].includes(e.actorId!) ? 2 : e.kind === 'poursuiteOppose' ? 0 : -2);

  it('une seule question, et tous deux partent', () => {
    const j = courir('fleeing', cinq(), { dr: deux, choix: 'partir' });
    expect(parGenre(j, 'poursuiteDepart')).toHaveLength(1);
    expect(verdicts[0]).toMatchObject({ rejoints: true, fuyards: ['c', 'd', 'e'], abandonnes: [{ id: 'a' }, { id: 'b' }] });
  });

  it('chacun pour soi, chacun répond', () => {
    const j = courir('fleeing', cinq(), { dr: deux, choix: ['chacun', 'rester'] });
    expect(parGenre(j, 'poursuiteDepart').map((e) => e.actorId)).toEqual(['a', 'a', 'b']);
    expect(verdicts[0]).toMatchObject({ rejoints: true, fuyards: ['a', 'b', 'c', 'd', 'e'] });
  });
});

describe('le Test opposé et la vitesse (CRB 032 l.81-87)', () => {
  it('oppose le plus rapide des poursuivants au plus lent des poursuivis', () => {
    const j = courir('fleeing', [heros('vif', { movement: 5 }), heros('lent', { movement: 4 })]);
    expect(parGenre(j, 'poursuiteOppose')[0].participants?.map((r) => r.id)).toEqual(['x', 'lent']);
    banc.setState({ journal: [] });
    const k = courir('pursuing', [heros('vif', { movement: 5 }), heros('lent', { movement: 4 })]);
    expect(parGenre(k, 'poursuiteOppose')[0].participants?.map((r) => r.id)).toEqual(['vif', 'x']);
  });

  it('six DR d’écart concluent la poursuite, sans Obstacle', () => {
    const j = courir('fleeing', [heros('a', { characteristics: caracteristiques({ agilite: 95 }) })], { adversaire: adversaireDe('x', 4, 1), dr: auxDR(9) });
    expect([j.issue, parGenre(j, 'poursuiteObstacle')]).toEqual(['escaped', []]);
  });

  it('l’écart qui conclut se règle (CRB 032 l.83)', () => {
    banc.recomposer(avecLesValeursDeLaPoursuite(catalogue, { drDecisifs: 5 }));
    const agile = () => [heros('a', { characteristics: caracteristiques({ agilite: 95 }) })];
    const adverse = garanti(rangeeDe(courir('fleeing', agile(), { adversaire: adversaireDe('x', 4, 15) }), 'x').result, 'x', 'jet de l’adversaire').sl;
    expect(parGenre(courir('fleeing', agile(), { adversaire: adversaireDe('x', 4, 15), dr: auxDR(adverse + 5) }), 'poursuiteObstacle')).toEqual([]);
  });

  it.each([[5, 1], [6, 0]] as const)('le groupe qui l’emporte de %i DR : %i Obstacle', (ecart, obstacles) => {
    const agile = () => [heros('a', { characteristics: caracteristiques({ agilite: 95 }) })];
    const adverse = garanti(rangeeDe(courir('fleeing', agile(), { adversaire: adversaireDe('x', 4, 15) }), 'x').result, 'x', 'jet de l’adversaire').sl;
    const j = courir('fleeing', agile(), { adversaire: adversaireDe('x', 4, 15), dr: auxDR(adverse + ecart) });
    expect(parGenre(j, 'poursuiteObstacle')).toHaveLength(obstacles);
  });

  it.each([['a', 'escaped'], ['x', 'caught'], [undefined, 'escaped']] as const)('qui ne peut tenter le Test opposé le perd ; seul « %s » le peut : %s (LDB 09 l.30)', (forme, issue) => {
    const forma = (h: Combatant): Combatant => (h.id === forme ? { ...h, skills: [{ id: 'vol', characteristic: 'agilite', advances: 5 }] } : h);
    const j = courir('fleeing', [forma(heros('a'))], { adversaire: forma(adversaireDe('x')), skill: 'vol' });
    expect([j.issue, parGenre(j, 'poursuiteObstacle')]).toEqual([issue, []]);
  });

  it.each([['fleeing', 8, 4, 'escaped'], ['fleeing', 4, 10, 'caught'], ['pursuing', 8, 4, 'caught']] as const)(
    'le groupe %s de Mouvement %i contre %i : la vitesse conclut sans aucun jet, %s', (role, m, contre, issue) => {
      const j = courir(role, [heros('a', { movement: m }), heros('b', { movement: m + 1 })], { adversaire: adversaireDe('x', contre) });
      expect([j.issue, j.etapes]).toEqual([issue, []]);
    });
});

/** MUTATION : `entrepris` ôté de `poursuiteFranchir`, `subi` de son étape, ou `sansLesGardes` de `poursuiteObstacle`
 *  (`poursuiteParObstacles.ts`) : rouge. */
it.each([['pursuing', 2, 2, 3], ['pursuing', -2, 0, 3], ['fleeing', -2, 2, 0]] as const)(
  'sous les Vapeurs, le groupe %s, ses Calmes à %i DR : %i Obstacles franchis, %i Calmes (VDM 75 l.211)', (role, calme, franchis, calmes) => {
    const ivres = ['a', 'b'].map((id) => { const h = heros(id); applyOps(h, [VAPEURS], { idNeuf: idsDeTest, auteurId: null }); return h; });
    const duCalme = (e: CascadeStep) => e.teste?.skill?.id === 'calme';
    const j = courir(role, ivres, { dr: (e) => (duCalme(e) ? calme : 1) });
    const enjeux = parGenre(j, 'poursuiteFranchir').filter((e) => !duCalme(e)).map((e) => (e.stake && 'values' in e.stake ? e.stake.values?.franchis : undefined));
    expect([j.franchis, j.etapes.filter(duCalme).length, enjeux]).toEqual([franchis, calmes, [0, franchis / 2]]);
  });

describe('les Facteurs (CRB 032 l.89-106)', () => {
  it.each([
    ['fleeing', 'foret', 5, ['terrain', 'allure']], ['fleeing', 'plaine', 4, []],
    ['pursuing', 'plaine', 5, ['terrain', 'allure']], ['pursuing', 'foret', 4, []],
  ] as const)('le groupe %s en %s, Mouvement %i contre 4', (role, milieu, movement, attendus) => {
    const j = courir(role, ['a', 'b', 'c'].map((id) => heros(id, { movement })), { milieu });
    expect(j.facteurs?.filter((f) => f !== 'oppose')).toEqual(attendus);
    expect(j.requis).toBe([3, 2, 2, 1][j.facteurs!.length]);
  });

  it('le Test opposé remporté en est un, et trois Facteurs ne demandent qu’un Obstacle franchi', () => {
    const j = courir('fleeing', ['a', 'b', 'c'].map((id) => heros(id, { movement: 5, characteristics: caracteristiques({ agilite: 45, force: 45 }) })), {
      milieu: 'foret', dr: (e) => (e.kind === 'poursuiteOppose' ? 0 : e.actorId === 'b' ? 1 : -2),
    });
    expect(j).toMatchObject({ facteurs: ['oppose', 'terrain', 'allure'], requis: 1, franchis: 1, issue: 'escaped' });
  });
});

describe('les Obstacles (CRB 032 l.108-141)', () => {
  const franchir = (j: Joue) => parGenre(j, 'poursuiteFranchir').map((e) => (e.voies ? Object.keys(e.voies) : [e.teste?.skill?.id]));

  it('le Test se choisit parmi ceux de la rangée, du rôle, de l’allure ; sans aucun, c’est le Test de Mouvement', () => {
    expect(franchir(courir('fleeing', [heros('a')], { rangee: 1 }))[0]).toHaveLength(2);
    expect(franchir(courir('fleeing', [heros('a')], { rangee: 2 }))).toEqual([['discretion']]);
    expect(franchir(courir('pursuing', [heros('a')], { rangee: 2 }))).toEqual([['pistage']]);
    expect(franchir(courir('fleeing', [heros('a')], { rangee: 3, skill: 'chevaucher' }))).toEqual([['chevaucher']]);
    expect(franchir(courir('fleeing', [heros('a')], { rangee: 3, skill: 'natation' }))).toEqual([['natation']]);
  });

  const avantages = (e: CascadeStep) => ((e as { sources?: LigneDeSource[] }).sources ?? []).map((l) => l.cause);

  it('la corde portée donne l’Avantage à l’Escalade', () => {
    const corde = heros('a', { items: [{ uid: 'c', trappingId: 'corde', label: 'Corde', kind: 'misc', qualities: [], equipped: false, enc: 1 }] as never });
    const j = courir('fleeing', [corde, heros('b')], { rangee: 4, dr: auxDR(0, 1) });
    expect(parGenre(j, 'poursuiteFranchir').map(avantages)).toEqual([['trappings/corde'], []]);
  });

  it('une réussite Stupéfiante donne l’Avantage au suivant, à lui seul', () => {
    const agile = { characteristics: caracteristiques({ agilite: 85, force: 5 }) };
    const j = courir('fleeing', [heros('a', agile), heros('b', agile), heros('c', agile)], { dr: (e) => (e.kind === 'poursuiteFranchir' ? (e.actorId === 'a' ? 7 : 1) : 0) });
    expect(parGenre(j, 'poursuiteFranchir').map(avantages)).toEqual([[], ['regles/poursuite'], []]);
  });
});

describe('les Talents (CRB 021 l.161, l.278, l.510, l.538, l.628, l.656)', () => {
  const porteur = (talentId: string, spec?: string) => heros('a', { talents: [{ id: talentId, times: 1, ...(spec ? { spec } : {}) }] });
  /** Le DR de Talent de la rangée du Test opposé, puis du Test d'Obstacle. */
  const apport = (j: Joue) => [rangeeDe(j, 'a'), parGenre(j, 'poursuiteFranchir')[0]]
    .map((l) => (l.modsDR ?? []).reduce((n, m) => n + m.dr, 0));

  it.each([
    ['fuyard-ne', 'fleeing', undefined, undefined, 1], ['fuyard-ne', 'pursuing', undefined, undefined, 0],
    ['traqueur-ne', 'pursuing', undefined, undefined, 1], ['traqueur-ne', 'fleeing', undefined, undefined, 0],
    ['nageur-ne', 'fleeing', 'natation', undefined, 2], ['nageur-ne', 'fleeing', undefined, undefined, 0],
    ['marcheur-ne', 'fleeing', undefined, 'foret', 2], ['marcheur-ne', 'fleeing', undefined, 'plaine', 0],
  ] as const)('%s, groupe %s, course %s, milieu %s : %i DR à chaque Test', (talent, role, skill, milieu, dr) => {
    expect(apport(courir(role, [porteur(talent, talent === 'marcheur-ne' ? 'bois' : undefined)], { skill, milieu }))).toEqual([dr, dr]);
  });

  it('le Mouvement de plus de la monture compte à l’allure du camp', () => {
    const allure = (skill?: string) => courir('fleeing', [porteur('cavalier-ne')], { skill }).facteurs?.includes('allure');
    expect(allure('chevaucher')).toBe(true);
    banc.setState({ journal: [] });
    expect(allure()).toBe(false);
  });
});

it('quand un siège tient chaque camp, le seul Test opposé tranche (CRB 032 l.87)', () => {
  banc.setState({ party: [heros('a'), heros('b')] });
  ouvrirLaPoursuite(banc.getState, banc.setState, { fuyards: [{ id: 'a' }], poursuivants: [{ id: 'b' }], distance: 4 });
  const etapes = draineEtapes(banc.getState, 9, (_e, rang) => deAuDR({ target: rang!.target }, rang!.id === 'a' ? 2 : 0));
  expect(etapes.map((e) => e.kind)).toEqual(['poursuiteOppose']);
  expect(banc.getState().journal.slice(-1)[0]).toMatchObject({ jalon: { moment: 'cloture', role: 'fleeing', issue: 'escaped' } });
  expect(courseDObstaclesOf(banc.getState())).toBeUndefined();
});
