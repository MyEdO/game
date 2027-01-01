/**
 * La marche d'un engin que meut sa réserve : le tracé de son conducteur, son prix, ce qui l'arrête, la course d'un engin
 * emballé, l'IA et l'écran. Joué par les gestes du noyau, sur deux engins de fixture à deux jauges.
 * EW 16 l.17-31 ; EW 17 l.20 ; EW 18 l.31-35 ; EW 19 l.5-9 ; #7491
 */
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as vehiculesSchema } from '../data/schemas/defs/voyage/vehicles';
import vehiculesJson from '../data/vehicles.json';
import { poserLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { etatDeLaJauge, jaugesTenues } from '../engine/jauges';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import type { Combatant } from '../engine/types';
import { boutonsDuVerbe, zonesDeLEtat } from '../hote/ecran.testkit';
import { redigerLEntree } from '../hote/journal';
import { apercuDe } from '../hote/projection';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade, type PoseDe } from './cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { buildAiInput } from './combat/vueIA';
import { refusDeLaManoeuvre } from './effetsDeManoeuvre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { buildScene, type MapSpec } from './mapSpec';
import type { SceneEntity } from './monde/scene';
import { serveAtPoste } from './monde/shipPostes';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { capEnCombat } from './planDeNavire';
import { PASSE } from './laissezPasser.testkit';
import { lancerLAttaque } from './attaque.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
const VAPEUR = 'points-de-vapeur';
const RESSORT: string = 'ressort-de-test';
const MUNITION = 'balles-et-poudre-pierrier';
const MENER = 'mener-l-engin';
type Station = NonNullable<SceneEntity['station']>['id'];

poserLeDataset('jauges', (l) => [...l, { id: RESSORT, type: 'jauges', label: 'Ressort', porteur: 'vehicule', base: 3, surete: { min: 0, max: 6 }, facteurs: [], source: SOURCE }]);
poserLeDataset('siegeEngines', (l) => {
  const { vues: _vues, descRef: _desc, famille: _famille, ...pierrier } = l.find((e) => e.id === 'pierrier')!;
  return [...l, ...['canon-de-test', 'mortier-de-test'].map((id) => ({ ...pierrier, id, label: id, range: 60, qualities: [{ id: 'recharge' as const, value: 4 }] }))];
});
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, traction: _traction, manoeuvre: _manoeuvre, propulsions: _propulsions, choc: _choc, ...charrette } = l.find((v) => v.id === 'charrette')!;
  const place = (id: Station, nombre: number, plus: object = {}) => ({ station: { id }, count: nombre, bord: { id: 'dedans' }, ...plus });
  const coque = { ...charrette, hull: { char: { endurance: 80, B: 80 }, bodyShape: 'vehicule' as const, footprint: 2 }, bords: [{ id: 'dedans', places: 6, closed: true as const }] };
  const un = { unParRound: true as const };
  return [...l,
    { ...coque, id: 'tank-de-test', label: 'Tank', reserve: { id: VAPEUR }, tableDeCoque: { id: 'engin-a-vapeur' }, marche: { avant: 3, arriere: 2, virage: 45 }, stations: [place('locomotion', 1, un), place('chaudiere', 1, un), place('tir', 2)] },
    { ...coque, id: 'manege-de-test', label: 'Manège', reserve: { id: RESSORT as typeof VAPEUR }, marche: { avant: 4, arriere: 6, virage: 90 }, stations: [place('locomotion', 1)] },
  ];
});

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const lu = (id: string, b: Banc = banc): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const score = (b: Banc = banc): number => { const c = lu('char', b); return etatDeLaJauge(c.jauges, jaugesTenues(c, cat())[0]).score; };
const reserve = (n: number): void => { lu('char').jauges = { [jaugesTenues(lu('char'), cat())[0].id]: { score: n } }; };
const ou = (b: Banc = banc): [number, number, string | undefined] => { const { x, y } = lu('char', b).pos!; return [x, y, capEnCombat(b.getState(), 'char') ?? undefined]; };
const emballe = (b: Banc = banc): number => stacks(lu('char', b), 'emballement', cat());
const tombes = (b: Banc = banc): string[] => critiquesDeNavireDe(b.getState().battle!.log.map((l) => l.entree)).flatMap((c) => c.rangee?.id ?? []);
const auTour = (id: string, b: Banc = banc): void => donnerUnTourNeuf(b, id, { movedPreAction: false });
const refus = (trace = '', id = 'h0') => refusDeLaManoeuvre(g().scene, g().battle!, lu(id), entreeDe('maneuvers', MENER, cat())!, cat(), trace);

const homme = (id: string, x: number, y: number, station?: Station): SceneEntity => ({
  id, kind: 'personnage', label: id, pos: { x, y }, ...(station ? { station: { id: station } } : {}),
  statblock: { type: 'statblock', label: 'Homme', char: { M: 4, B: 60, initiative: 30, endurance: 30, force: 30, agilite: 30, 'capacite-de-tir': 40, dexterite: 40 }, skills: [{ id: 'projectiles', spec: 'poudre-noire', value: 60 }, { id: 'metier', spec: 'ingenieur', value: 55 }, { id: 'conduite-d-attelage', value: 50 }] },
});
const QUATRE: Station[] = ['locomotion', 'chaudiere', 'tir', 'tir'];
interface Mise { type?: string; heros?: Station[]; gens?: SceneEntity[]; pieces?: { engin: string; prix: number }[]; camp?: 'groupe' | 'ennemis'; plus?: Partial<MapSpec>; adversaire?: [number, number] }
/** Le combat, l'engin en (5, 10) cap à l'est, à 2 m la case, sa réserve à `n` ; le héros `h0` au premier poste, au tour. */
function lancer(n: number, { type = 'tank-de-test', heros = ['locomotion'], gens = [], pieces = [], camp = 'groupe', plus = {}, adversaire = [36, 22] }: Mise = {}): void {
  const party: Combatant[] = heros.map((station, i) => ({ ...heroDuDuel(), id: `h${i}`, label: `H${i}`, station,
    skills: [...heroDuDuel().skills, { id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 20 }, { id: 'metier', spec: 'ingenieur', characteristic: 'intelligence', advances: 40 }, { id: 'conduite-d-attelage', characteristic: 'agilite', advances: 20 }] }));
  banc.setState({ party });
  const cote = camp === 'groupe' ? { camp: 'groupe' as const } : {};
  const char: SceneEntity = { id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage: [...(camp === 'groupe' ? emplacementsDuGroupe(...party.map((_, i) => i + 1)) : []), ...personnagesDeScene(...gens.filter((x) => 'station' in x).map((x) => x.id))],
    postes: pieces.map(({ engin, prix }) => ({ engin: { id: engin }, loaded: true, munitions: { [MUNITION]: 9 }, station: { id: 'tir' }, unParRound: true, cout: { en: { id: VAPEUR }, points: prix } })) };
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], metresPerTile: 2, terrain: 'herbe', heroStart: { x: 3, y: 20 }, entities: [char, homme('adversaire', ...adversaire), ...gens],
    encounters: [{ id: 'e', members: [{ entityId: { id: 'char' }, ...cote }, { entityId: { id: 'adversaire' } }, ...gens.map((x) => ({ entityId: { id: x.id }, ...(x.station ? cote : { camp: 'groupe' as const }) }))] }],
    ...plus,
  }, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
  reserve(n);
  auTour('h0');
}
/** Le tracé montré, puis engagé : les deux touches du joueur. */
const mener = (trace: string, b: Banc = banc): void => { for (let i = 0; i < 2; i++) b.getState().manoeuvrerSurSoi(MENER, trace); };
/** Un point en avant, `n` fois, sans virer. */
const avant = (n: number): string => Array(n).fill('avant:0').join(',');

describe('un point mène l’engin de 3 m en avant, de 2 m en arrière (EW 18 l.33)', () => {
  it.each([[1, 6], [2, 8], [3, 9]])('%i point(s) à 2 m la case : le reste d’un point sert au suivant', (points, x) => {
    lancer(5);
    mener(avant(points));
    expect([ou(), score(), g().battle!.acted]).toEqual([[x, 10, 'E'], 5 - points, true]);
    expect(lu('h0').pos).toMatchObject({ x, y: 10 });
  });
  it('en avant puis en arrière : 9 m dans un sens, 2 m dans l’autre, le cap gardé', () => {
    lancer(5);
    mener(`${avant(3)},arriere:0`);
    expect([ou(), score()]).toEqual([[8, 10, 'E'], 1]);
  });
  it('un virage de 45° après chaque pas, à droite ou à gauche ; davantage est refusé', () => {
    lancer(5);
    mener('avant:1,avant:1,avant:-1');
    expect(ou()).toEqual([8, 13, 'SE']);
    lancer(5);
    expect(refus('avant:2')).toEqual({ motif: 'sansCandidatDuContexte' });
    mener('avant:2');
    expect([ou(), score(), g().battle!.acted]).toEqual([[5, 10, 'E'], 5, false]);
  });
  it('l’aperçu montre chaque case que l’engin couvre en route, son empreinte comprise', () => {
    lancer(5);
    g().manoeuvrerSurSoi(MENER, avant(2));
    const carre = (x: number): [number, number, number][] => [[x, 10, 0], [x + 1, 10, 0], [x, 11, 0], [x + 1, 11, 0]];
    const attendues = new Map([5, 6, 7, 8].flatMap(carre).map((c) => [String(c), c]));
    const chemin = apercuDe(g())!.chemin;
    expect(new Set(chemin.map(String))).toEqual(new Set(attendues.keys()));
    expect(chemin).toHaveLength(attendues.size);
  });
  it('sur une carte libre, chaque mètre payé se parcourt, en diagonale aussi', () => {
    lancer(5, { plus: { deplacement: 'libre' } });
    g().manoeuvrerSurSoi(MENER, 'avant:1,avant:0');
    const { preview } = g().battle!;
    g().manoeuvrerSurSoi(MENER, 'avant:1,avant:0');
    const [x, y] = ou();
    expect(preview).toMatchObject({ tile: { x: expect.closeTo(x), y: expect.closeTo(y) } });
    expect([x, y].map((v) => v.toFixed(3))).toEqual([(5 + 1.5 + 1.5 * Math.SQRT1_2).toFixed(3), (10 + 1.5 * Math.SQRT1_2).toFixed(3)]);
  });
});

describe('ce que la réserve et le Round permettent (EW 18 l.31)', () => {
  it('jamais plus de points que la réserve n’en a', () => {
    lancer(2);
    expect(refus(avant(3))).toEqual({ motif: 'reserveDuVehicule', cout: 3, reserve: 2, jauge: 'Points de Vapeur' });
    mener(avant(3));
    expect([ou(), score(), g().battle!.acted]).toEqual([[5, 10, 'E'], 2, false]);
    lancer(0);
    expect(refus()).toMatchObject({ motif: 'reserveDuVehicule', cout: 1, reserve: 0 });
  });
  it('une fois par Round, quel que soit le conducteur ; le Round suivant la rend', () => {
    lancer(9, { heros: ['locomotion', 'chaudiere'] });
    mener(avant(1));
    auTour('h0');
    expect(refus()?.motif).toBe('stationDejaServie');
    lu('char').servisCeRound = [];
    expect(refus()).toEqual({ motif: 'vehiculeDejaAvance' });
    mener(avant(1));
    expect(ou()).toEqual([6, 10, 'E']);
    franchirLeRound(banc, ['h0']);
    lancerLeRoundDu(banc);
    auTour('h0');
    mener(avant(1));
    expect(ou()).toEqual([7, 10, 'E']);
  });
});

describe('ce qui gêne la route (EW 18 l.35)', () => {
  it.each<[string, Mise]>([
    ['un mur', { plus: { walls: [{ x: 9, y: 11, side: 'O' }] } }],
    ['un corps', { gens: [homme('passant', 9, 11)] }],
  ])('%s l’arrête ; les points dits sont dépensés, le virage est perdu', (_quoi, mise) => {
    lancer(5, mise);
    mener(`${avant(2)},avant:1`);
    expect([ou(), score()]).toEqual([[7, 10, 'E'], 2]);
  });
  it('la boue coûte le double de mètres, la terre ferme d’après son prix ordinaire', () => {
    const boue = (x: number, w: number): Mise => ({ plus: { terrainRects: [{ rect: [x, 0, w, 24], terrain: 'boue' }] } });
    lancer(9, boue(7, 20));
    mener(avant(4));
    expect(ou()).toEqual([8, 10, 'E']);
    lancer(9, boue(7, 1));
    mener(avant(4));
    expect(ou(), 'deux cases dans la boue, puis deux au sec : 12 m').toEqual([9, 10, 'E']);
  });
});

/** Les dés d'une séquence : l'incident à `incidents`, dans l'ordre, tout autre dé à `autre`. */
const poser = (incidents: number[], autre: number): PoseDe => {
  const file = [...incidents];
  return (e) => (e.kind === 'critiqueDeNavire' ? file.shift() : !e.de || e.de.result ? undefined : autre);
};
/** Le tour de `h0` s'ouvre après celui de `h1`, l'engin emballé : la direction au dé `cap`, ses incidents à `incidents`. */
function ouvrirSonTour(cap: number, incidents: number[] = [], b: Banc = banc): void {
  ouvrirLeTourSuivant(b, 'h1', 'h0');
  draineCascade(b.getState, 200, poser(incidents, cap));
}
const DEUX: Station[] = ['locomotion', 'chaudiere'];
const emballer = (n: number, mise: Mise = {}): void => { lancer(n, { heros: DEUX, ...mise }); poserLEtat(lu('char'), 'emballement', 1, cat()); };

describe('un engin emballé (EW 17 l.20)', () => {
  it.each([[5, [5, 14, 'S']], [3, [9, 10, 'E']], [1, [5, 6, 'N']]])('au début du tour de son conducteur, il court au cap %i de toute sa réserve', (de, fin) => {
    emballer(3);
    ouvrirSonTour(de);
    expect([ou(), score(), emballe(), g().battle!.acted]).toEqual([fin, 0, 1, false]);
  });
  it('un mur l’arrête, sa réserve est dépensée quand même ; son poste quitté, il ne court pas une seconde fois à la fin du Round', () => {
    emballer(4, { plus: { walls: [{ x: 9, y: 11, side: 'O' }] } });
    ouvrirSonTour(3);
    expect([ou(), score()]).toEqual([[7, 10, 'E'], 0]);
    reserve(3);
    auTour('h0');
    g().prendreLaStation('char', 'tir');
    expect(lu('h0').station).toBe('tir');
    franchirLeRound(banc, ['h1']);
    draineCascade(banc.getState, 200, poser([], 5));
    expect([ou(), score()]).toEqual([[7, 10, 'E'], 3]);
  });
  it('sans conducteur, il court à la fin du Round ; avec un conducteur, il attend son tour', () => {
    emballer(3, { heros: ['chaudiere'] });
    franchirLeRound(banc, ['h0']);
    draineCascade(banc.getState, 200, poser([], 5));
    expect([ou(), score()]).toEqual([[5, 14, 'S'], 0]);
    emballer(3);
    franchirLeRound(banc, ['h1']);
    draineCascade(banc.getState, 200, poser([], 5));
    expect([ou(), score()]).toEqual([[5, 10, 'E'], 3]);
  });
  it.each<[string, Station[], () => void]>([
    ['au tour du conducteur', DEUX, () => ouvrirSonTour(4, [1, 24, 25])],
    ['à la fin du Round, sans conducteur', ['chaudiere'], () => { franchirLeRound(banc, ['h0']); draineCascade(banc.getState, 200, poser([1, 24, 25], 1)); }],
  ])('à 0 point, %s : un autre incident, Emballement relancé, et il reste sur place', (_quand, heros, ouvrir) => {
    emballer(0, { heros });
    ouvrir();
    expect([tombes(), emballe(), ou()]).toEqual([['engin-fuite'], 1, [5, 10, 'E']]);
  });
  it('sa marche volontaire est fermée jusqu’au Test de Conduite réussi, qui prend l’Action', () => {
    emballer(5);
    expect(refus(avant(1))).toEqual({ motif: 'vehiculeArrete', etat: 'Emballement' });
    mener(avant(1));
    expect([ou(), score()]).toEqual([[5, 10, 'E'], 5]);
    const reprendre = (de: number): void => { auTour('h0'); lesDesA(5, de, () => { g().seRemettre('h0', 'emballement', 'char'); draineCascade(banc.getState); }); };
    reprendre(99);
    expect([emballe(), g().battle!.acted]).toEqual([1, true]);
    reprendre(1);
    expect([emballe(), g().battle!.acted]).toEqual([0, true]);
    auTour('h0');
    mener(avant(1));
    expect([ou(), score()]).toEqual([[6, 10, 'E'], 4]);
  });
});

it('quatre personnes à quatre postes jouent un Round : chauffer, marcher, tirer les deux pièces (EW 16 l.17-31)', () => {
  lancer(4, { heros: QUATRE, pieces: [{ engin: 'canon-de-test', prix: 4 }, { engin: 'mortier-de-test', prix: 2 }], adversaire: [16, 10] });
  const piece = (i: number) => lu('char').postes![i];
  const tirer = (id: string, i: number): void => {
    auTour(id);
    g().servirLePoste(piece(i).item.uid!);
    auTour(id);
    lesDesA(5, 35, () => {
      if (g().battle!.selectedAttack !== 'poste') g().armerLAttaque('poste');
      for (let n = 0; n < 2; n++) cliquerSurLeCombattant(banc.getState, 'adversaire');
      lancerLAttaque(g());
      g().jetValider('cascade');
      draineCascade(banc.getState);
    });
  };
  auTour('h1');
  g().manoeuvrerSurSoi('chauffer');
  const etape = g().pendingCascade!.participants[g().pendingCascade!.cursor];
  g().jetRegler('cascade', 'quantite', 5, etape.id);
  g().jetValider('cascade');
  // Un DR de 0 garde la hausse annoncée. EW 18 l.21
  const cible = g().pendingCascade!.participants[g().pendingCascade!.cursor].target!;
  avanceEtapeCascade(banc.getState, () => Math.floor(cible / 10) * 10);
  expect(score()).toBe(9);
  auTour('h0');
  mener('avant:0,avant:0');
  expect([ou(), score()]).toEqual([[8, 10, 'E'], 7]);
  tirer('h2', 0);
  tirer('h3', 1);
  expect([score(), piece(0).loaded, piece(1).loaded, g().battle!.round]).toEqual([1, false, false, 1]);
});

it('un second engin, sa jauge, ses distances et son virage, sans code', () => {
  lancer(4, { type: 'manege-de-test' });
  mener('avant:2,arriere:0');
  expect([ou(), score()]).toEqual([[7, 7, 'S'], 2]);
});

describe('la machine mène son engin (EW 18 l.31-35)', () => {
  const MACHINE = (plus: Mise = {}): Mise => ({ camp: 'ennemis', heros: ['tir'], gens: [homme('pilote', 5, 10, 'locomotion'), ...(plus.gens ?? [])], ...plus, ...(plus.gens ? { gens: [homme('pilote', 5, 10, 'locomotion'), ...plus.gens] } : {}) });
  /** Le tour de la machine, `h0` posé hors de l'engin en `vers`. */
  const jouer = (n: number, vers: [number, number], mise: Mise = {}): void => {
    lancer(n, MACHINE(mise));
    lu('h0').station = undefined;
    lu('h0').pos = { x: vers[0], y: vers[1] };
    lesDesA(5, 35, () => { jouerLeTourDeLIA(banc, 'h0', 'pilote'); draineCascade(banc.getState); });
  };
  it('elle va vers l’adversaire sans dépasser sa réserve, et vire pour l’atteindre', () => {
    jouer(3, [30, 10]);
    expect([ou(), score()]).toEqual([[9, 10, 'E'], 0]);
    jouer(6, [5, 22]);
    expect(lu('char').pos!.y).toBeGreaterThan(10);
    expect(score()).toBeGreaterThanOrEqual(0);
  });
  it('elle garde le prix de la pièce prête et servie', () => {
    const PIECE = { pieces: [{ engin: 'canon-de-test', prix: 4 }], gens: [homme('canonnier', 5, 10, 'tir')] };
    lancer(5, MACHINE(PIECE));
    serveAtPoste(PASSE, lu('canonnier'), lu('char').postes![0], g().battle!.combatants, cat());
    lu('h0').station = undefined;
    lu('h0').pos = { x: 30, y: 10 };
    lesDesA(5, 35, () => { jouerLeTourDeLIA(banc, 'h0', 'pilote'); draineCascade(banc.getState); });
    expect([lu('char').postes![0].crewIds, ou(), score()]).toEqual([['canonnier'], [6, 10, 'E'], 4]);
  });
  it('un rang des siens lui barre la route : elle s’arrête avant de les toucher et ne paie que ce qu’elle parcourt', () => {
    jouer(4, [30, 10], { gens: [8, 9, 10, 11, 12, 13].map((y) => homme(`camarade${y}`, 9, y)) });
    expect([ou(), score()]).toEqual([[6, 10, 'E'], 3]);
  });
  it('sans tracé utile, elle ne marche pas', () => {
    jouer(4, [7, 10]);
    expect([ou(), score()]).toEqual([[5, 10, 'E'], 4]);
    expect(buildAiInput(lu('pilote'), g).manoeuvresSurSoiOffertes).toEqual([]);
  });
});

describe('reprise et table à plusieurs', () => {
  it('une partie relue au milieu d’un tracé le finit à l’identique', () => {
    lancer(5);
    g().manoeuvrerSurSoi(MENER, 'avant:1');
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    for (const b of [banc, relu]) mener('avant:1,avant:0', b);
    expect([ou(relu), score(relu)]).toEqual([ou(), score()]);
    expect([ou(relu), score(relu)]).toEqual([[8, 12, 'SE'], 3]);
  });
  it('relue entre l’emballement et le dé de sa direction, la course est la même', () => {
    emballer(3);
    ouvrirLeTourSuivant(banc, 'h1', 'h0');
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    for (const b of [banc, relu]) draineCascade(b.getState, 200, poser([], 5));
    expect([ou(relu), score(relu)]).toEqual([[5, 14, 'S'], 0]);
    expect(ou()).toEqual(ou(relu));
  });
  it('le siège du conducteur mène l’engin, et lui seul', () => {
    lancer(5, { heros: DEUX });
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [0, 1, 2].map((id) => ({ id, label: `S${id}`, connected: true })), heroSeat: { h0: 1, h1: 2 }, ownership: { h0: 1, h1: 2 } } }));
    const jouer = (siege: number): string[] => [0, 1].map(() => appliquerLIntentionDUnSiege(g, siege, 'manoeuvrerSurSoi', [MENER, avant(2)]));
    expect(jouer(2)).toEqual(['refusee', 'refusee']);
    expect([ou(), score()]).toEqual([[5, 10, 'E'], 5]);
    expect(jouer(1)).toEqual(['appliquee', 'appliquee']);
    expect([ou(), score()]).toEqual([[8, 10, 'E'], 3]);
  });
});

describe('l’écran du conducteur', () => {
  const apercu = (): string | undefined => JSON.stringify(zonesDeLEtat(g())).match(/"id":"apercu"[^}]*?"texte":"([^"]*)"/)?.[1];
  const boutons = () => boutonsDuVerbe(g(), 'manoeuvrerSurSoi').filter((b) => b.id.includes(MENER)).map((b) => b.libelle);
  it('le geste ouvre le tracé, chaque point s’ajoute, le prix et le reste se lisent avant de partir', () => {
    lancer(5);
    expect(boutons()).toEqual(['Mener l’engin']);
    g().manoeuvrerSurSoi(MENER);
    expect(apercu()).toBe('Trace la route de l’engin, un pas par point : 5 Points de Vapeur en réserve');
    expect(boutons()).toHaveLength(6);
    g().manoeuvrerSurSoi(MENER, 'avant:0');
    g().manoeuvrerSurSoi(MENER, 'avant:0,avant:1');
    expect([apercu(), ou(), score()]).toEqual(['3 cases, cap Sud-Est : 2 Points de Vapeur, il en restera 3', [5, 10, 'E'], 5]);
    expect(boutons()).toContain('Partir : 2 Points de Vapeur, il en restera 3');
    expect(boutons()).toContain('Reprendre le dernier pas');
  });
  it('un obstacle s’annonce ; la réserve épuisée se dit', () => {
    lancer(5, { plus: { walls: [{ x: 9, y: 11, side: 'O' }] } });
    g().manoeuvrerSurSoi(MENER, avant(3));
    expect(apercu()).toBe('2 cases, cap Est, puis un obstacle arrête l’engin : 3 Points de Vapeur dépensés, il en restera 2');
    lancer(0);
    expect(boutonsDuVerbe(g(), 'manoeuvrerSurSoi').filter((b) => b.id.includes(MENER)).map((b) => b.refus)).toEqual([expect.stringContaining('Points de Vapeur')]);
  });
  it('le journal dit la dépense, l’avance et le recul', () => {
    lancer(5);
    mener('avant:0,arriere:0');
    const lignes = g().battle!.log.map((l) => redigerLEntree(l.entree)).join('\n');
    expect(lignes).toMatch(/recule/);
    expect(lignes).toMatch(/Points de Vapeur/);
  });
});

it('le schéma refuse une marche sans réserve, ou à des bêtes', () => {
  const refusDeMarche = (plus: object): number => {
    const { propulsions: _betes, ...fiche } = vehiculesJson.find((v) => v.id === 'diligence')!;
    return parserSousCatalogue(vehiculesSchema, [{ ...fiche, ...plus }], cat()).error?.issues.filter((i) => i.path.includes('marche')).length ?? 0;
  };
  const marche = { avant: 3, arriere: 2, virage: 45 }, reserveDEngin = { reserve: { id: VAPEUR } };
  const { propulsions } = vehiculesJson.find((v) => v.id === 'diligence')!;
  expect([{ ...reserveDEngin, marche }, { marche }, { ...reserveDEngin, marche, propulsions }, { ...reserveDEngin, marche: { ...marche, virage: 50 } }].map(refusDeMarche)).toEqual([0, 1, 1, 1]);
});
