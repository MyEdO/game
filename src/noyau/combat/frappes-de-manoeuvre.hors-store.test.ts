/**
 * Les frappes et le déplacement qu'accorde une manœuvre : qui frappe qui, dans quel ordre, avec quelle défense, et ce qui
 * les suit. Fixtures déclarées au seam des datasets. HEPG 30 ; SWC 05 ; TOS 29 ; #7491
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { schema } from '../../data/schemas/defs/creatures/maneuvers';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { weaponFromItem } from '../../engine/items/lots';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { lesDesA } from '../battleRng.testkit';
import { MELEE, reluDans } from '../combatDeTest.testkit';
import { draineCascade } from '../cascade.testkit';
import { jouerLaManoeuvre } from './passive';
import { bus, EVT } from '../bus';
import { cliquerSurLeCombattant } from '../combatOrParty.testkit';
import type { BattleState } from '../etatDeBataille';
import { jouerLeTourDeLIA } from '../ouvertureDuTour.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { defenseEnCours } from './oppositionDuCoup';
import { lancerLAttaque } from '../attaque.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { emptyScene } from '../monde/sceneNeuve';

const SOURCE = { book: 'livre-de-base', page: 0 };
const ops = (liste: object[], on = 'target') => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const suite = (...etapes: object[]) => ({ kind: 'sequence', etapes });
const etat = (id: string) => ops([{ op: 'condition', id: { id } }]);
const frappe = (plus: object = {}, on = 'caster') => ops([{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate', ...plus }], on);
const chaque = (faire: object, plus: object = {}) => ({ kind: 'pourChaque', who: 'engages', ...plus, faire });
const test = (jet: object, reussite: object, echec: object = ops([])) => ({ kind: 'test', test: jet, reussite, echec });
const effets = (on: unknown, ...flows: object[]) => flows.map((flow) => ({ trigger: 'onHit', on, flow }));
const AUTEUR = { characteristic: 'agilite', jeteur: 'auteur' };
const technique = (id: string, effects: object[], plus: object = {}) => ({
  id, type: 'maneuvers', label: id, kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'soi', effects, rendu: null, source: SOURCE, ...plus,
});
const sur = (id: string, effects: object[], plus: object = {}) => technique(id, effects, { ciblage: 'melee', ...plus });
const blessures = (amount: number, plus: object = {}) => ops([{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true, ...plus }]);
const NUEE = { kind: 'has', who: 'target', what: 'trait', ref: { id: 'nuee' } };
const AU_MOINS_AUSSI_VIF = { kind: 'compare', subject: { who: 'target', field: 'initiativeDeCombat' }, op: '>=', value: { who: 'caster', field: 'initiativeDeCombat' } };
const PAS_DE_CHAT = { minimum: 5, of: { times: { of: { movement: true }, facteur: { dr: 'auteur' } } } };

const M = {
  cascade: technique('cascade-de-test', effets('soi', chaque({ kind: 'si', condition: NUEE, alors: suite(frappe(), frappe(), frappe()), sinon: frappe() }, { aPortee: true }))),
  volte: technique('volte-de-test', effets('soi', suite(chaque(frappe()), etat('assourdi')))),
  jetee: technique('jetee-de-test', effets('soi', test({ ...AUTEUR, drRequis: 3 }, suite(chaque(frappe()), etat('assourdi'))))),
  finale: sur('finale-de-test', effets('victime', test(AUTEUR, test({ characteristic: 'initiative', difficulty: 'tresDifficile' }, ops([]), frappe({ surLeJetDeLAuteur: true, bonusDegats: 4 }))))),
  dague: sur('dague-de-test', effets('victime', frappe({ weapon: { objet: { id: 'dague' } } }))),
  lame: sur('lame-de-test', effets('victime', frappe({ weapon: { objet: { id: 'dague' } } })), { activation: 'free' }),
  choc: sur('choc-de-test', effets('victime', blessures(3), frappe({ frappeurs: 'aBord', enCharge: true }), frappe({ contre: 'sonBord' }, 'target'))),
  heurt: sur('heurt-de-test', effets('victime', blessures(3), frappe({ frappeurs: 'aBord' }))),
  chocMele: sur('choc-mele-de-test', effets('victime', suite(blessures(3, { localisationAuHasard: true }), frappe(), etat('assourdi')))),
  chocSuivi: sur('choc-suivi-de-test', effets('victime', blessures(3, { localisationAuHasard: true }), suite(frappe(), etat('assourdi')))),
  rasage: sur('rasage-de-test', effets('victime', suite(frappe({ frappeurs: 'aBord', sansAction: true }), { kind: 'si', condition: AU_MOINS_AUSSI_VIF, alors: frappe({}, 'target') }))),
  bond: technique('bond-de-test', effets('soi', ops([{ op: 'teleport', metres: 10 }]))),
  envol: technique('envol-de-test', effets('soi', suite(chaque(frappe()), ops([{ op: 'teleport', metres: 10 }])))),
  ombres: technique('ombres-de-test', effets('soi', test(AUTEUR, suite(chaque(test({ characteristic: 'initiative' }, ops([]), etat('surpris'))), ops([{ op: 'teleport', metres: PAS_DE_CHAT, terrain: true }]))))),
};
poserLeDataset('maneuvers', (livre) => [...livre, ...Object.values(M)] as never);
const LIVRE_DES_FIGURES = Object.values(M).map((m) => ({ id: `trait-${m.id}`, type: 'traits', label: m.id, grantsManeuvers: [{ id: m.id }], source: SOURCE }));
poserLeDataset('traits', (livre) => [...livre, ...LIVRE_DES_FIGURES] as never);
poserLeDataset('stations', (livre) => [...livre, { id: 'banc-de-test', type: 'stations', label: 'Banc', desc: 'Fixture.', source: SOURCE }] as never);
poserLeDataset('vehicles', (livre) => livre.map((v) => (v.id === 'diligence' ? { ...v, stations: [{ station: { id: 'banc-de-test' } }, { station: { id: 'attelage' } }] } : v)) as never);

let banc: Banc;
const g = () => banc.getState();
const EPEE: Weapon = { ...MELEE, uid: 'epee', hand: 'main' };

const de = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number, plus: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({
    id, label: id, camp, pos: { x, y }, characteristics: { 'capacite-de-combat': 60, agilite: 50, initiative: 40, endurance: 30, force: 30 }, weapons: [], ...plus,
  });
  c.weapons = [{ ...EPEE, uid: `epee-${id}` }];
  poserLesBlessures(c, blessuresDeBase(200, 200, c));
  return c;
};

/** Le combat des `combatants`, chacun dans l'ordre donné, le tour à `actif`, tous les adversaires de celui-ci Engagés avec lui. */
function combattre(combatants: Combatant[], actif: Combatant, plus: Partial<BattleState> = {}): void {
  for (const c of combatants) if (c.camp !== actif.camp && c.bodyShape !== 'vehicule') { c.engagedWith = [actif.id]; actif.engagedWith = [...(actif.engagedWith ?? []), c.id]; }
  const order = combatants.filter((c) => c.bodyShape !== 'vehicule').map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: order.indexOf(actif.id), round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, ...plus,
  };
  banc.setState({ mode: 'battle', scene: { ...emptyScene('frappes', 16, 16), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.camp === 'groupe') });
}
const ouvrir = (plus: Parameters<typeof ouvrirLeBanc>[0] = {}): void => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), cadence: 'manuel', ...plus }); };
beforeEach(() => ouvrir());

const donner = (c: Combatant, m: { id: string }): void => { c.traits = [...(c.traits ?? []), { id: `trait-${m.id}` }]; };
const perdues = (c: Combatant): number => reluDans(g, c).wounds.max - reluDans(g, c).wounds.current;
const etats = (c: Combatant): string[] => reluDans(g, c).conditions.map((x) => x.id);
const etapeEnCours = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
/** Les frappes jouées, `[attaquant, défenseur]`, dans l'ordre. */
let coups: [string, string][] = [];
let ecoute = (): void => undefined;
beforeEach(() => { coups = []; ecoute = bus.on(EVT.ANIM_ATTACK, (e) => { if (e.kind !== 'creature') coups.push([e.from, e.to]); }); });
afterEach(() => ecoute());
const passes = (): [string, string][] => { return [...coups]; };
/** Sauvegarde et reprise de l'état du jeu : ce qui attend passe par le JSON. */
const reprendre = (): void => banc.setState({ pendingCascade: JSON.parse(JSON.stringify(g().pendingCascade)) });

/** Joue la figure `m` du héros `c` sur lui-même ou sur `cible`, ses dés tombés à `d100`. */
function figurer(c: Combatant, m: { id: string }, cible?: Combatant, d100 = 20): void {
  donner(c, m);
  banc.setState({ battle: { ...g().battle! } });
  lesDesA(5, d100, () => {
    if (!cible) { g().manoeuvrerSurSoi(m.id); return; }
    g().armerLAttaque(m.id);
    cliquerSurLeCombattant(g, cible.id, { confirm: true });
  });
}
/** Joue la figure `m` de l'ennemi `c`, sur lui-même ou sur `cible`. */
const menerLaFigure = (c: Combatant, m: { id: string }, cible?: Combatant): void =>
  jouerLaManoeuvre(g, banc.setState, PASSE, c, { def: entreeDe('maneuvers', m.id, g().catalogue)!, indice: 0 }, null, 0, cible);
/** Joue l'étape en cours : son Test, sa défense, ou son choix. */
function jouerLEtape(d100: number, choix?: string): void {
  const etape = etapeEnCours()!;
  lesDesA(5, d100, () => {
    if (etape.kind === 'jetDAttaque') { lancerLAttaque(g()); g().jetValider('cascade'); return; }
    if (choix) g().jetRegler('cascade', 'choix', choix, etape.id); else g().jetLancer('cascade', etape.id);
    g().jetValider('cascade');
  });
}
const aFaire = (): [string, string | undefined] | undefined => { const e = etapeEnCours(); return e && [e.kind, e.actorId]; };
/** Joue `n` frappes tenues, chacune dans la fenêtre de `frappeur`. #1474 */
function frapper(frappeur: Combatant, n: number, d100 = 20): void {
  for (let i = 0; i < n; i++) {
    expect(aFaire(), `la frappe ${i + 1} attend son jet`).toEqual(['jetDAttaque', frappeur.id]);
    jouerLEtape(d100);
  }
}

describe('une frappe contre chaque adversaire Engagé (HEPG 30)', () => {
  it('trois Engagés sont frappés l’un après l’autre, trois fois la Nuée ; l’Action se paie une fois', () => {
    const [H, A, N, B] = [de('H', 'groupe', 5, 5), de('A', 'ennemis', 6, 5), de('N', 'ennemis', 5, 6), de('B', 'ennemis', 4, 5)];
    N.traits = [{ id: 'nuee' }]; N.swarm = true;
    combattre([H, A, N, B], H);
    figurer(H, M.cascade);
    expect(passes(), 'aucune frappe avant son jet').toEqual([]);
    frapper(H, 5);
    expect(passes()).toEqual([['H', 'A'], ['H', 'N'], ['H', 'N'], ['H', 'N'], ['H', 'B']]);
    expect([g().battle!.acted, g().pendingCascade ?? null, reluDans(g, H).freeAttacksThisRound]).toEqual([true, null, { [`frappe:${M.cascade.id}`]: 5 }]);
  });
  it('hors de portée de l’arme tenue, un Engagé n’est pas frappé', () => {
    const [H, A, B] = [de('H', 'groupe', 5, 5), de('A', 'ennemis', 6, 5), de('B', 'ennemis', 9, 5)];
    combattre([H, A, B], H);
    figurer(H, M.cascade);
    frapper(H, 1);
    expect([passes(), reluDans(g, H).freeAttacksThisRound]).toEqual([[['H', 'A']], { [`frappe:${M.cascade.id}`]: 1 }]);
  });
  it('une défense au milieu de la file la suspend ; sauvegardée et reprise, elle va à son terme', () => {
    const [E, X, Y, Z] = [de('E', 'ennemis', 5, 5), de('X', 'groupe', 6, 5, { aiControlled: true }), de('Y', 'groupe', 5, 6), de('Z', 'groupe', 4, 5, { aiControlled: true })];
    combattre([E, X, Y, Z], E);
    lesDesA(5, 20, () => menerLaFigure(E, M.cascade));
    expect([passes(), aFaire()]).toEqual([[['E', 'X']], ['jetDeDefense', 'Y']]);
    reprendre();
    jouerLEtape(90);
    expect(passes()).toEqual([['E', 'X'], ['E', 'Y'], ['E', 'Z']]);
    expect(g().battle!.acted).toBe(true);
  });
  it('ce qui suit les frappes attend la défense de la dernière', () => {
    const [E, Y] = [de('E', 'ennemis', 5, 5), de('Y', 'groupe', 6, 5)];
    combattre([E, Y], E);
    lesDesA(5, 20, () => menerLaFigure(E, M.volte));
    expect([aFaire(), etats(E)]).toEqual([['jetDeDefense', 'Y'], []]);
    jouerLEtape(90);
    expect([passes(), etats(E)]).toEqual([[['E', 'Y']], ['assourdi']]);
  });
  it('au DR exigé seulement, et ce qui suit les frappes se joue après la dernière', () => {
    const [H, A, Y] = [de('H', 'groupe', 5, 5), de('A', 'ennemis', 6, 5), de('B', 'ennemis', 4, 5)];
    combattre([H, A, Y], H);
    figurer(H, M.jetee);
    jouerLEtape(32);
    expect([passes(), etats(H)], 'DR 3 non atteint').toEqual([[], []]);
    banc.setState({ battle: { ...g().battle!, acted: false } });
    figurer(H, M.jetee);
    jouerLEtape(12);
    frapper(H, 2);
    expect([passes(), etats(H)]).toEqual([[['H', 'A'], ['H', 'B']], ['assourdi']]);
  });
});

describe('le coup imparable de l’auteur (HEPG 30)', () => {
  /** H danse à `danse` sur E, qui esquive à `esquive` : les Blessures perdues. */
  const danser = (danse: number, esquive: number): number => {
    const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    combattre([H, E], H);
    figurer(H, M.finale, E);
    expect(aFaire()).toEqual(['testDeclenche', 'H']);
    const { id } = etapeEnCours()!;
    lesDesA(5, danse, () => g().jetLancer('cascade', id));
    lesDesA(5, esquive, () => g().jetValider('cascade'));
    expect(g().pendingCascade ?? null, 'aucune défense offerte').toBeNull();
    return perdues(E);
  };
  it('l’Esquive réussie, aucun coup', () => { expect(danser(12, 1)).toBe(0); });
  it('ratée, le coup est certain : Dégâts de l’arme, +4, et le DR de la danse compté une fois', () => {
    // +BF 3 +4, +4, DR +4 (50 contre 12), moins BE 3.
    expect(danser(12, 90)).toBe(12);
    expect(danser(42, 90), 'DR 1').toBe(9);
  });
});

it('l’arme du catalogue frappe à sa Compétence, une autre arme en main (TOS 29)', () => {
  const [H, E] = [de('H', 'groupe', 5, 5, { skills: [{ id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 7 }] } as never), de('E', 'ennemis', 6, 5)];
  H.weapons = [{ ...EPEE, uid: 'espadon', subType: 'a-deux-mains' }];
  combattre([H, E], H);
  const armes: (string | undefined)[] = [];
  const cibles: (number | undefined)[] = [];
  const fin = bus.on(EVT.ANIM_ATTACK, (e) => { if (e.kind === 'melee') { armes.push(e.weapon?.label); cibles.push(e.result.attackerDetail?.base); } });
  figurer(H, M.dague, E);
  frapper(H, 1);
  fin();
  const dague = weaponFromItem(itemFromTrappingById('dague', idsDeTest)!);
  expect([armes, cibles, dague.subType]).toEqual([[dague.label], [67], 'base']);
  expect(reluDans(g, H).weapons.map((w) => w.uid)).toEqual(['espadon']);
});

it('une technique gratuite, sans attaque à elle, accorde sa frappe une fois par tour et laisse l’Action (TOS 29)', () => {
  const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
  combattre([H, E], H);
  figurer(H, M.lame, E);
  frapper(H, 1);
  expect([passes(), g().battle!.acted, reluDans(g, H).freeAttacksThisTurn]).toEqual([[['H', 'E']], false, { [M.lame.id]: 1 }]);
  figurer(H, M.lame, E);
  expect(passes(), 'la gratuite du tour est prise').toEqual([['H', 'E']]);
});

describe('le choc d’un char et ceux qu’il porte (SWC 05)', () => {
  const char = (x: number, y: number, crewIds: string[]): Combatant => combattantDeTest({ id: 'char', label: 'char', camp: 'groupe', creatureId: 'diligence', bodyShape: 'vehicule', pos: { x, y }, weapons: [], crewIds } as never);
  /** H et P à bord du char, E Engagé avec H ; `ordre` et `tour` disent qui a déjà eu son tour. */
  function atteler(ordre: string[], initiatives: [number, number], figure: { id: string }, qualities: Weapon['qualities'] = [], d100 = 20) {
    const [H, P, E] = [de('H', 'groupe', 5, 5), de('P', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
    for (const c of [H, P]) c.weapons = [{ ...c.weapons[0], qualities }];
    E.characteristics['capacite-de-combat'] = 30;
    H.initiative = initiatives[0]; E.initiative = initiatives[1];
    const C = char(5, 5, []);
    combattre([H, P, E, C], H);
    banc.setState({ battle: { ...g().battle!, order: ordre, baseOrder: ordre, turn: ordre.indexOf('H') } });
    for (const c of [H, P]) prendreLaStation(c);
    figurer(H, figure, E, d100);
    while (aFaire()?.[0] === 'jetDAttaque') jouerLEtape(d100);
    return { H, P, E };
  }
  function prendreLaStation(c: Combatant, station = 'banc-de-test'): void {
    const C = g().battle!.combatants.find((x) => x.id === 'char')!;
    c.station = station;
    C.crewIds = [...(C.crewIds ?? []), c.id];
  }
  it('les Blessures du choc, puis chaque occupant frappe, puis la cible riposte sur un seul corps du char, qui ne jette rien', () => {
    const { E } = atteler(['H', 'P', 'E'], [40, 40], M.choc);
    expect(perdues(E)).toBeGreaterThan(3);
    expect(passes()).toEqual([['H', 'E'], ['P', 'E'], ['E', 'char']]);
    expect(aFaire()).toBeUndefined();
  });
  it('la frappe comme en Charge, elle seule : l’arme Épuisante y ajoute ses unités', () => {
    /** Ce que perd E sous deux coups dont le dé des unités est 5, les armes portant `qualities`. */
    const perte = (figure: { id: string }, qualities: Weapon['qualities']): number => {
      ouvrir();
      const { P, E } = atteler(['H', 'P', 'E'], [40, 40], figure, qualities, 25);
      expect(reluDans(g, P).chargedThisTurn ?? false).toBe(false);
      return perdues(E);
    };
    const unites = (figure: { id: string }): number => perte(figure, [{ id: 'percutante' }, { id: 'epuisante' }]) - perte(figure, []);
    expect([unites(M.choc), unites(M.heurt)]).toEqual([10, 0]);
  });
  it('la bête qui tire le char n’y frappe pas ; la cible jouée choisit le corps qu’elle frappe, bête comprise, sauvegarde comprise', () => {
    const [K, L, B, V] = [de('K', 'ennemis', 5, 5), de('L', 'ennemis', 5, 5), de('B', 'ennemis', 5, 5), de('V', 'groupe', 6, 5)];
    combattre([K, L, B, V, { ...char(5, 5, []), camp: 'ennemis' }], K);
    for (const c of [K, L]) prendreLaStation(c);
    prendreLaStation(B, 'attelage');
    lesDesA(5, 20, () => menerLaFigure(K, M.choc, V));
    for (const frappeur of ['K', 'L']) {
      expect(aFaire()).toEqual(['jetDeDefense', 'V']);
      expect(defenseEnCours(g())!.attackerId).toBe(frappeur);
      jouerLEtape(20);
    }
    expect(aFaire()).toEqual(['corpsAFrapper', 'V']);
    expect(etapeEnCours()!.options!.map((o) => o.key).sort()).toEqual(['B', 'K', 'L', 'char']);
    reprendre();
    jouerLEtape(20, 'L');
    jouerLEtape(20);
    expect(passes().slice(2)).toEqual([['V', 'L']]);
  });
  it('l’occupant qui a déjà agi est passé', () => {
    atteler(['P', 'H', 'E'], [40, 20], M.rasage);
    expect(passes()).toEqual([]);
  });
  it.each([['au seuil', 40, true], ['au-dessus', 41, true], ['en dessous', 39, false]])('la riposte lit l’Initiative de combat : %s', (_nom, sienne, riposte) => {
    atteler(['H', 'P', 'E'], [40, sienne], M.rasage);
    expect(etapeEnCours()!.options!.map((o) => o.key)).toEqual(['E', 'renoncer']);
    jouerLEtape(20, 'E');
    expect(aFaire()).toEqual(['jetDAttaque', 'P']);
    jouerLEtape(20);
    expect(passes()).toEqual([['P', 'E']]);
    expect(aFaire()).toEqual(riposte ? ['jetDeDefense', 'H'] : undefined);
  });
});

it.each([['du même effet', M.chocMele], ['d’un effet d’avant', M.chocSuivi]])('la frappe attend la Localisation tirée des Blessures %s, et ce qui la suit attend la frappe', (_nom, figure) => {
  const [H, E] = [de('H', 'groupe', 5, 5), de('E', 'ennemis', 6, 5)];
  ouvrir({ desFixes: true });
  combattre([H, E], H);
  figurer(H, figure, E);
  expect([aFaire()?.[0], passes(), etats(E)]).toEqual(['operationsDe', [], []]);
  reprendre();
  lesDesA(5, 20, () => draineCascade(g));
  expect([passes(), etats(E)]).toEqual([[['H', 'E']], ['assourdi']]);
});

describe('le déplacement qu’accorde une figure (HEPG 30)', () => {
  /** Un mur sur toute la colonne 3, ouvert à sa seule dernière case. */
  const murer = (): void => {
    const scene = g().scene!;
    const layers = structuredClone(scene.layers);
    for (let y = 0; y < 15; y++) layers[0].tiles[y * 16 + 3] = 'mur';
    banc.setState({ scene: { ...scene, layers } });
  };
  it('sept DR au plus loin, contourné par le terrain ; l’épreuve des Engagés d’abord ; l’Engagement rompu à la case posée', () => {
    const [H, E] = [de('H', 'groupe', 5, 5, { movement: 4 }), de('E', 'ennemis', 6, 5)];
    combattre([H, E], H);
    murer();
    figurer(H, M.ombres);
    const { id } = etapeEnCours()!;
    lesDesA(5, 28, () => g().jetLancer('cascade', id));
    lesDesA(5, 90, () => g().jetValider('cascade'));
    const b = g().battle!;
    expect([etats(E), b.action, b.teleportes?.map((x) => [x.id, x.cases, x.op.terrain])]).toEqual([['surpris'], 'teleportation', [['H', 6, true]]]);
    expect([b.reachable.has('4,5'), b.reachable.has('2,5')], 'le mur se contourne').toEqual([true, false]);
    expect(reluDans(g, H).engagedWith).toEqual(['E']);
    g().cliquerLaCase({ x: 5, y: 9 });
    expect([reluDans(g, H).pos, reluDans(g, H).engagedWith, reluDans(g, E).engagedWith]).toEqual([{ x: 5, y: 9 }, [], []]);
  });
  it('la téléportation d’un effet franchit le mur, et rompt aussi l’Engagement à la case posée', () => {
    const [H, E] = [de('H', 'groupe', 5, 5, { movement: 4 }), de('E', 'ennemis', 6, 5)];
    combattre([H, E], H);
    murer();
    figurer(H, M.bond);
    expect(g().battle!.reachable.has('2,5')).toBe(true);
    g().cliquerLaCase({ x: 2, y: 5 });
    expect([reluDans(g, H).pos, reluDans(g, H).engagedWith, reluDans(g, E).engagedWith]).toEqual([{ x: 2, y: 5 }, [], []]);
  });
});

describe('l’IA', () => {
  const tour = (m: { id: string }, voisins: number, plus: Partial<Combatant> = {}): string[] => {
    const E = de('E', 'ennemis', 5, 5, plus);
    const heros = [[6, 5], [5, 6], [4, 5]].slice(0, voisins).map(([x, y], i) => de(`X${i}`, 'groupe', x, y, { aiControlled: true }));
    donner(E, m);
    combattre([heros[0], E, ...heros.slice(1)], E);
    lesDesA(5, 20, () => jouerLeTourDeLIA(banc, 'X0', 'E'));
    return passes().filter(([a]) => a === 'E').map(([, b]) => b);
  };
  it('joue la figure qui vaut plus que sa frappe : trois Engagés plutôt qu’un', () => {
    expect(tour(M.cascade, 3)).toEqual(['X0', 'X1', 'X2']);
  });
  it('joue la figure de déplacement qui vaut plus que sa frappe, et le moteur la pose sur l’une de ses cases', () => {
    expect(tour(M.envol, 3)).toEqual(['X0', 'X1', 'X2']);
    expect([g().battle!.combatants.find((c) => c.id === 'E')!.pos, g().battle!.teleportes]).toEqual([expect.not.objectContaining({ x: 5, y: 5 }), undefined]);
  });
});

describe('ce que le schéma refuse', () => {
  const juger = (m: object): string[] => {
    const r = parserSousCatalogue(schema, [m], catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.path.slice(1).join('.'));
  };
  it.each(Object.entries(M))('%s est admise', (_nom, m) => { expect(juger(m)).toEqual([]); });
  it.each([
    ['une frappe sur soi hors de la brique', technique('x', effets('soi', frappe())), ['effects']],
    ['une frappe de zone hors de la brique', sur('x', effets('victime', frappe()), { ciblage: 'adversairesAutour' }), ['effects']],
    ['une frappe contre tous les Engagés hors de la brique', sur('x', effets('engages', frappe())), ['effects.0.on']],
    ['une attaque gratuite de mêlée qui en accorde une autre', sur('x', effets('victime', frappe()), { activation: 'free', stat: 'capacite-de-combat', defense: 'auto' }), ['effects']],
    ['une frappe sur un jet que l’auteur ne jette pas', sur('x', effets('victime', frappe({ surLeJetDeLAuteur: true }))), ['effects.0.flow.effet.ops.0.surLeJetDeLAuteur']],
    ['un bonus de Dégâts à dé', sur('x', effets('victime', frappe({ bonusDegats: { dice: { n: 1, sides: 10 } } }))), [expect.stringContaining('bonusDegats')]],
  ])('%s', (_nom, m, refus) => { expect(juger(m)).toEqual(refus); });
});
