/**
 * Les places et les pièces d'un engin : qui est où, ce qu'il y fait ce Round, ce que le tir coûte à la réserve et qui
 * l'atteint. Joué par les gestes du noyau, sur deux engins et deux pièces de fixture.
 * EW 16 l.11-31 ; EW 19 l.3-16 ; #7491
 */
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { poserLEtat } from '../engine/poseDesEtats';
import { etatDeLaJauge, jaugesTenues } from '../engine/jauges';
import type { Combatant, ShipPoste } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { boutonsDuVerbe, zonesDeLEtat } from '../hote/ecran.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { areaTargets } from './combatArea';
import { donnerUnTourNeuf, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { buildAiInput } from './combat/vueIA';
import { castTargetSightBlocked } from './combat/deplacement';
import { firedAttackBlock } from './combat/environnement';
import { previewAttack } from './combat/apercu';
import { availableAttacks } from './effetsDeManoeuvre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { buildScene } from './mapSpec';
import { chooseEnemyAction } from './monde/ai';
import type { SceneEntity } from './monde/scene';
import { bordQuiSepare, serveAtPoste } from './monde/shipPostes';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
const VAPEUR = 'points-de-vapeur';
const RESSORT = 'ressort-de-test';
const MUNITION = 'balles-et-poudre-pierrier';

/** L'incident de fixture : une Blessure à chacun autour de l’engin. */
const INCIDENT = [{ trigger: 'onHorsSurete', on: { near: 'soi', radiusM: 1 }, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }] } } }];
poserLeDataset('jauges', (l) => [...l.map((j) => (j.id === VAPEUR ? { ...j, effects: INCIDENT } : j)),
  { id: RESSORT, type: 'jauges', label: 'Ressort', porteur: 'vehicule', base: 3, surete: { min: 0, max: 6 }, facteurs: [], source: SOURCE },
] as never);
poserLeDataset('siegeEngines', (l) => {
  const { vues: _vues, descRef: _desc, famille: _famille, ...pierrier } = l.find((e) => e.id === 'pierrier') as unknown as Record<string, unknown>;
  const piece = (id: string, qualities: object[]) => ({ ...pierrier, id, label: id, range: 60, qualities });
  return [...l, piece('canon-de-test', [{ id: 'recharge', value: 4 }]), piece('salve-de-test', [{ id: 'recharge', value: 4 }, { id: 'salve', value: 3 }])] as never;
});
const ligne = (id: string, nombre: number, bord: string) => ({ station: { id }, count: nombre, bord: { id: bord } });
poserLeDataset('stations', (l) => [...l, ...['banc-de-test', 'toit-de-test'].map((id) => ({ id, type: 'stations', label: id, desc: 'Fixture.', source: SOURCE })),
  { id: 'vanne-de-test', type: 'stations', label: 'Vanne', desc: 'Fixture.', source: SOURCE, passive: [{ op: 'grantTrait', trait: { id: 'vanne-de-test' } }] }] as never);
poserLeDataset('traits', (l) => [...l, { id: 'vanne-de-test', type: 'traits', label: 'Vanne', grantsManeuvers: [{ id: 'depenser-de-test' }], source: SOURCE }] as never);
poserLeDataset('maneuvers', (l) => [...l, {
  id: 'depenser-de-test', type: 'maneuvers', label: 'Dépenser', kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'soi', rendu: null, source: SOURCE, cout: { en: { id: VAPEUR }, points: 3 },
  effects: [{ trigger: 'onHit', on: 'sonVehicule', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'jauge', jauge: { id: VAPEUR }, delta: 1 }] } } }],
}] as never);
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, traction: _traction, manoeuvre: _manoeuvre, propulsions: _propulsions, choc: _choc, ...charrette } = l.find((v) => v.id === 'charrette')!;
  const engin = (id: string, reserve: string, plus: object) => ({ ...charrette, id, label: id, reserve: { id: reserve }, hull: { char: { endurance: 25, B: 60 }, bodyShape: 'vehicule' }, ...plus });
  return [...l,
    engin('blinde-de-test', VAPEUR, {
      bords: [{ id: 'dedans', places: 5, closed: true }, { id: 'dessus', places: 2 }],
      stations: [{ ...ligne('chaudiere', 1, 'dedans'), unParRound: true }, ligne('tir', 2, 'dedans'), ligne('banc-de-test', 5, 'dedans'), ligne('vanne-de-test', 1, 'dedans'), ligne('trappe', 1, 'dessus'), ligne('toit-de-test', 5, 'dessus')],
    }),
    engin('manege-de-test', RESSORT, { stations: [{ station: { id: 'tir' } }] }),
  ] as never;
});

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const lu = (id: string, b: Banc = banc): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const score = (b: Banc = banc): number => { const c = lu('char', b); return etatDeLaJauge(c.jauges, jaugesTenues(c, cat())[0]).score; };
const reserve = (n: number): void => { lu('char').jauges = { [jaugesTenues(lu('char'), cat())[0].id]: { score: n } }; };
const piece = (i = 0, b: Banc = banc): ShipPoste => lu('char', b).postes![i];
const uid = (i = 0): string => piece(i).item.uid!;

const homme = (id: string, x: number, y: number, station?: string, plus: object = {}): SceneEntity => ({
  id, kind: 'personnage', label: id, pos: { x, y }, ...(station ? { station: { id: station } } : {}),
  statblock: { type: 'statblock', label: 'Homme', char: { M: 4, B: 40, initiative: 30, endurance: 60, force: 30, agilite: 30, 'capacite-de-tir': 40, 'capacite-de-combat': 30 }, skills: [{ id: 'metier', spec: 'ingenieur', value: 55 }, { id: 'projectiles', spec: 'poudre-noire', value: 60 }], ...plus },
}) as unknown as SceneEntity;
interface Piece { engin?: string; prix?: number; en?: string; station?: string | null; unParRound?: true }
const arme = ({ engin = 'canon-de-test', prix, en = VAPEUR, station = 'tir', unParRound }: Piece) =>
  ({ engin: { id: engin }, loaded: true, munitions: { [MUNITION]: 9 }, ...(prix ? { cout: { en: { id: en }, points: prix } } : {}), ...(station ? { station: { id: station } } : {}), ...(unParRound ? { unParRound } : {}) });
interface Mise { heros?: (string | undefined)[]; pieces?: Piece[]; type?: string; camp?: 'groupe' | 'ennemis'; gens?: SceneEntity[]; adversaire?: [number, number] }
/** Le combat, l'engin en (5, 10) et ses gens à bord ; chaque héros à sa station, l'adversaire dehors. */
function lancer(n: number, { heros = [undefined], pieces = [{ prix: 4 }], type = 'blinde-de-test', camp = 'groupe', gens = [], adversaire = [16, 10] }: Mise = {}): void {
  const party = heros.map((station, i) => ({ ...heroDuDuel(), id: `h${i}` as never, label: `H${i}`, skills: [...heroDuDuel().skills, { id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 20 }], ...(station ? { station } : {}) })) as Combatant[];
  banc.setState({ party });
  const aBord = [...(camp === 'groupe' ? emplacementsDuGroupe(...party.flatMap((h, i) => (h.station ? [i + 1] : []))) : []), ...personnagesDeScene(...gens.filter((x) => 'station' in x).map((x) => x.id))];
  const char = { id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage: aBord, postes: pieces.map(arme) } as unknown as SceneEntity;
  const cote = camp === 'groupe' ? { camp: 'groupe' as const } : {};
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], terrain: 'herbe', heroStart: { x: 3, y: 10 }, entities: [char, homme('adversaire', ...adversaire), ...gens],
    encounters: [{ id: 'e', members: [{ entityId: { id: 'char' }, ...cote }, { entityId: { id: 'adversaire' } }, ...gens.map((x) => ({ entityId: { id: x.id }, ...cote }))] }],
  } as never, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
  reserve(n);
  heros.forEach((station, i) => { if (!station) lu(`h${i}`).pos = { x: 4, y: 9 + i }; });
  if (party.length) auTour('h0');
}
const auTour = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const finir = (b: Banc = banc): void => { draineCascade(b.getState); };
const servir = (i = 0): void => { g().servirLePoste(uid(i)); };
/** L'actif tire la pièce qu'il sert sur `cible`, au dé `de`. */
function tirer(cible = 'adversaire', de = 35, b: Banc = banc): void {
  lesDesA(5, de, () => {
    if (b.getState().battle!.selectedAttack !== 'poste') b.getState().armerLAttaque('poste');
    for (let i = 0; i < 2; i++) cliquerSurLeCombattant(b.getState, cible);
    if (attaqueEnCours(b.getState())) { lancerLAttaque(b.getState()); b.getState().jetValider('cascade'); }
    finir(b); });
}
const offreDuTir = () => availableAttacks(g().scene, lu(g().battle!.order[g().battle!.turn]), g().battle!, cat()).find((a) => a.id === 'poste');
const contexte = () => ({ scene: g().scene, active: lu(g().battle!.order[g().battle!.turn]), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g(), catalogue: cat() });
const refusDe = (id: string, args: object) => offresDeLActif(contexte() as never).filter((o) => o.actionId === id && Object.entries(args).every(([k, v]) => o.args[k as never] === v)).map((o) => (o.gate.ok ? null : o.gate.reason));

describe('le tir se paie sur la réserve de l’engin (EW 19 l.5-9)', () => {
  it.each([[4, 4, 0], [2, 3, 1]])('un prix de %i, réserve %i : payé, reste %i', (prix, depart, reste) => {
    lancer(depart, { heros: [undefined], pieces: [{ prix }] });
    servir();
    auTour('h0');
    tirer();
    expect([score(), piece().loaded, g().battle!.acted]).toEqual([reste, false, true]);
  });
  it.each([[4, 3], [2, 1]])('un prix de %i, réserve %i : refusé, rien n’est joué', (prix, depart) => {
    lancer(depart, { pieces: [{ prix }] });
    servir();
    auTour('h0');
    expect(offreDuTir()?.refus).toMatchObject({ motif: 'reserveDuVehicule', cout: prix, reserve: depart });
    tirer();
    expect([score(), piece().loaded, g().battle!.acted]).toEqual([depart, true, false]);
  });
  it('une pièce sans prix tire à réserve vide', () => {
    lancer(0, { pieces: [{}] });
    servir();
    auTour('h0');
    tirer();
    expect([score(), piece().loaded]).toEqual([0, false]);
  });
  it('un second engin, sa jauge et ses prix, sans code', () => {
    lancer(3, { type: 'manege-de-test', pieces: [{ prix: 3, en: RESSORT }, { prix: 1, en: RESSORT }] });
    servir(0);
    auTour('h0');
    tirer();
    expect(score()).toBe(0);
    g().quitterLePoste();
    auTour('h0');
    servir(1);
    auTour('h0');
    expect(offreDuTir()?.refus).toMatchObject({ motif: 'reserveDuVehicule', cout: 1, reserve: 0 });
  });
});

describe('une pièce ne sert qu’une fois par Round (EW 16 l.29 ; EW 19 l.5)', () => {
  const coups = (n: number): void => { for (let i = 0; i < n; i++) tirer(); };
  it('Salve 3 : un coup ce Round, le suivant au Round d’après ; la même pièce sans cette limite enchaîne', () => {
    lancer(9, { pieces: [{ engin: 'salve-de-test', unParRound: true }] });
    servir();
    auTour('h0');
    coups(3);
    expect(piece().ammo![0].qty).toBe(8);
    expect(g().battle!.acted).toBe(true);
    auTour('h0');
    expect(offreDuTir()?.refus).toMatchObject({ motif: 'pieceDejaTiree' });
    franchirLeRound(banc, ['h0']);
    lancerLeRoundDu(banc);
    auTour('h0');
    expect(offreDuTir()?.refus).toBeUndefined();

    lancer(9, { pieces: [{ engin: 'salve-de-test', station: null }] });
    servir();
    coups(3);
    expect(piece().ammo![0].qty).toBe(6);
  });
  it('deux servants la rechargent le même Round, tir fait : leur DR se cumule sur la pièce', () => {
    lancer(9, { heros: [undefined, undefined], pieces: [{ unParRound: true }] });
    servir();
    auTour('h1');
    servir();
    auTour('h0');
    tirer();
    const progres = ['h0', 'h1'].map((id) => { auTour(id); lesDesA(5, 41, () => { g().rechargerLArme(uid()); finir(); }); return piece().loaded ? 'chargée' : piece().reloadProgress ?? 0; });
    expect(progres[0]).not.toBe(progres[1]);
    expect(progres[1] === 'chargée' || (progres[1] as number) > (progres[0] as number)).toBe(true);
  });
});

describe('une place se prend, se lâche et s’échange par le Mouvement (EW 16 l.31)', () => {
  it('servir prend le Mouvement ; la chaudière prise, la pièce est lâchée et un autre la sert', () => {
    lancer(9, { heros: ['banc-de-test', 'banc-de-test'] });
    servir();
    expect([lu('h0').station, lu('h0').mannedPoste?.item.uid, g().battle!.movementUsed > 0]).toEqual(['tir', uid(), true]);
    servir();
    auTour('h0');
    g().prendreLaStation('char', 'chaudiere');
    expect([lu('h0').station, lu('h0').mannedPoste, piece().crewIds, lu('h0').weapons.some((w) => w.uid === uid())]).toEqual(['chaudiere', undefined, [], false]);
    auTour('h1');
    servir();
    expect(piece().crewIds).toEqual(['h1']);
  });
  it('la quitter prend le Mouvement, la station reste', () => {
    lancer(9);
    servir();
    auTour('h0');
    g().quitterLePoste();
    expect([lu('h0').station, lu('h0').mannedPoste, g().battle!.movementUsed > 0]).toEqual(['tir', undefined, true]);
  });
  it('la place pleine d’un allié s’échange, pièce comprise ; seul l’actif paie ; un allié retenu la refuse', () => {
    lancer(9, { heros: ['chaudiere', undefined] });
    auTour('h1');
    servir();
    g().prendreLaStation('char', 'chaudiere');
    expect(lu('h1').station).toBe('tir');
    auTour('h1');
    g().prendreLaStation('char', 'chaudiere');
    expect([lu('h1').station, lu('h1').mannedPoste, lu('h0').station, lu('h0').mannedPoste?.item.uid, piece().crewIds, g().battle!.movementUsed > 0]).toEqual(['chaudiere', undefined, 'tir', uid(), ['h0'], true]);
    expect(lu('h0').weapons.some((w) => w.uid === uid())).toBe(true);
    poserLEtat(lu('h1'), 'empetre', 1, cat());
    auTour('h0');
    expect(refusDe('prise-de-station', { stationId: 'chaudiere' })).toMatchObject([{ motif: 'allieRetenu', qui: 'H1' }]);
    g().prendreLaStation('char', 'chaudiere');
    expect([lu('h0').station, lu('h1').station]).toEqual(['tir', 'chaudiere']);
  });
  it('la sixième personne et l’ogre sont refusés, avec leur raison', () => {
    lancer(9, { heros: [undefined], gens: ['a', 'b', 'c', 'd', 'e'].map((id) => homme(id, 5, 10, 'banc-de-test')) });
    expect(refusDe('prise-de-station', { stationId: 'chaudiere' })).toEqual([{ motif: 'sansPlaceLibre' }]);
    expect(refusDe('service-poste-a-bord', { posteUid: uid() })).toEqual([{ motif: 'sansPlaceLibre' }]);
    expect(refusDe('prise-de-station', { stationId: 'toit-de-test' })).toEqual([null]);
    lu('h0').size = 'grande';
    expect(refusDe('prise-de-station', { stationId: 'toit-de-test' })).toMatchObject([{ motif: 'tropGrandPourLaPlace', qui: 'H0' }]);
    g().prendreLaStation('char', 'toit-de-test');
    expect(lu('h0').station).toBeUndefined();
  });
  it('quatre personnes à quatre postes jouent le même Round', () => {
    lancer(9, { heros: ['chaudiere', undefined, undefined, 'trappe'], pieces: [{ prix: 4, unParRound: true }, { prix: 2, unParRound: true }] });
    for (const [h, i] of [['h1', 0], ['h2', 1]] as const) { auTour(h); servir(i); auTour(h); tirer(); }
    auTour('h3');
    expect(lu('h3').station).toBe('trappe');
    expect([score(), piece(0).loaded, piece(1).loaded, lu('char').servisCeRound]).toEqual([3, false, false, [uid(0), uid(1)]]);
  });
});

describe('le bord fermé et la trappe (EW 16 l.11-15 ; EW 19 l.11-16)', () => {
  const ARC = { label: 'Arc', uid: 'arc', type: 'distance', range: 60, damage: { flat: 3, plusBF: false }, qualities: [] } as never;
  it('dedans : ni tir, ni mêlée, ni zone, ni Sort venus du dehors ; à la trappe, tous l’atteignent, à −30', () => {
    lancer(9, { heros: ['banc-de-test'], adversaire: [7, 10] });
    lu('adversaire').weapons = [ARC];
    const autourDe = (h: Combatant) => areaTargets(g().scene, g().battle!.combatants, echelleDe(g().scene))({ indice: 5, caps: { explosion: 'radius' } } as never)({ attacker: lu('adversaire'), primaryTarget: lu('char'), center: h.pos } as never, cat()).map((c) => c.id);
    const bloque = () => {
      const [a, h] = [lu('adversaire'), lu('h0')];
      return [
        firedAttackBlock(banc.getState, a, h)?.motif ?? null,
        autourDe(h).includes('h0'),
        castTargetSightBlocked(banc.getState, a, h),
      ];
    };
    expect(bloque()).toEqual(['bordFerme', false, true]);
    lu('adversaire').weapons = [MELEE];
    expect([firedAttackBlock(banc.getState, lu('adversaire'), lu('h0'))?.motif, buildAiInput(lu('adversaire'), g).heroes.map((h) => h.id)]).toEqual(['bordFerme', ['char']]);
    lu('adversaire').weapons = [ARC];
    g().prendreLaStation('char', 'trappe');
    expect(g().battle!.movementUsed).toBeGreaterThan(0);
    expect(bloque()).toEqual([null, true, false]);
    expect(previewAttack(banc.getState, lu('adversaire'), lu('h0'), undefined, { weaponUid: 'arc' })).toMatchObject({ difficultyParts: expect.arrayContaining([expect.objectContaining({ value: -30 })]) });
    auTour('h0');
    g().prendreLaStation('char', 'banc-de-test');
    expect([lu('h0').station, g().battle!.movementUsed > 0]).toEqual(['banc-de-test', true]);
  });
  it('dedans, qui ne sert pas de pièce ne tire pas dehors ; l’engin, lui, touche ceux qu’il porte', () => {
    lancer(9, { heros: ['banc-de-test', 'chaudiere'] });
    lu('h0').weapons = [ARC];
    expect(firedAttackBlock(banc.getState, lu('h0'), lu('adversaire'))?.motif).toBe('bordFerme');
    const b = g().battle!.combatants;
    expect([bordQuiSepare(b, lu('char'), lu('h0'), cat()), bordQuiSepare(b, lu('h1'), lu('h0'), cat())]).toEqual([undefined, undefined]);
  });
});

it('un incident de la réserve atteint ceux du dedans (EW 18 l.13)', () => {
  lancer(12, { heros: ['chaudiere'] });
  const avant = lu('h0').wounds.current;
  franchirLeRound(banc, ['h0']);
  lancerLeRoundDu(banc);
  finir();
  expect(avant - lu('h0').wounds.current).toBe(1);
});

describe('la machine prend une place utile et tient sa réserve (EW 16 l.29-31)', () => {
  const machine = (id: string): void => {
    lu('h0').pos = { x: 14, y: 14 };
    lesDesA(5, 35, () => { jouerLeTourDeLIA(banc, 'h0', id); finir(); });
  };
  const PASSAGER = () => ({ camp: 'ennemis' as const, gens: [homme('servant', 5, 10, 'banc-de-test')], heros: [undefined] });
  it('elle sert la pièce libre qu’elle peut payer, puis tire ; sans le prix, elle va à la chaudière', () => {
    lancer(4, { ...PASSAGER(), pieces: [{ prix: 4, unParRound: true }] });
    machine('servant');
    expect([lu('servant').station, piece().loaded, score()]).toEqual(['tir', false, 0]);

    lancer(3, { ...PASSAGER(), pieces: [{ prix: 4, unParRound: true }] });
    machine('servant');
    expect([lu('servant').station, piece().loaded]).toEqual(['chaudiere', true]);
  });
  it('enfermée, un ennemi contre la paroi ne l’empêche pas de tirer', () => {
    lancer(9, { ...PASSAGER(), gens: [homme('servant', 5, 10, 'tir')] });
    serveAtPoste(PASSE, lu('servant'), piece(), g().battle!.combatants, cat());
    auTour('servant');
    expect(chooseEnemyAction(buildAiInput(lu('servant'), g))).toMatchObject({ kind: 'tir', targetId: 'h0' });
  });
  it.each([[5, []], [7, ['depenser-de-test']]])('une pièce prête à 4, un geste à 3, réserve %i : elle garde de quoi tirer, et n’ouvre que %j', (depart, ouverts) => {
    lancer(depart, { camp: 'ennemis', gens: [homme('servant', 5, 10, 'tir'), homme('second', 5, 10, 'vanne-de-test')], pieces: [{ prix: 4 }], heros: [undefined] });
    serveAtPoste(PASSE, lu('servant'), piece(), g().battle!.combatants, cat());
    auTour('second');
    expect(buildAiInput(lu('second'), g).manoeuvresSurSoiOffertes).toEqual(ouverts);
  });
});

describe('reprise et table à plusieurs', () => {
  it('une partie relue après un échange, puis un tir payé, continue à l’identique', () => {
    lancer(9, { heros: ['chaudiere', undefined], pieces: [{ prix: 4, unParRound: true }] });
    auTour('h1');
    servir();
    auTour('h0');
    servir();
    const relire = (): Banc => { const b = ouvrirLeBanc({ catalogue: cat() }); chargerSurLeBanc(b, sauverLeBanc(banc)); return b; };
    const etat = (b: Banc) => [lu('h0', b).station, lu('h1', b).station, piece(0, b).crewIds, lu('h0', b).mannedPoste?.item.uid, score(b), lu('char', b).servisCeRound, piece(0, b).loaded];
    const relu = relire();
    expect(etat(relu)).toEqual(etat(banc));
    for (const b of [banc, relu]) { donnerUnTourNeuf(b, 'h0', { movedPreAction: false }); tirer('adversaire', 35, b); }
    expect(etat(relu)).toEqual(etat(banc));
    expect(etat(relire())).toEqual(etat(banc));
  });
  it('chaque siège prend son poste, et lui seul', () => {
    lancer(9, { heros: ['banc-de-test', 'banc-de-test'] });
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [0, 1, 2].map((id) => ({ id, label: `S${id}`, connected: true })), heroSeat: { h0: 1, h1: 2 }, ownership: { h0: 1, h1: 2 } } }) as never);
    appliquerLIntentionDUnSiege(g, 2, 'servirLePoste', [uid()]);
    expect(lu('h0').station).toBe('banc-de-test');
    appliquerLIntentionDUnSiege(g, 1, 'servirLePoste', [uid()]);
    expect(piece().crewIds).toEqual(['h0']);
  });
});

it('l’écran dit la réserve, les places de chaque bord, le prix de la pièce, et pourquoi elle est fermée', () => {
  lancer(9, { heros: ['banc-de-test'], pieces: [{ prix: 4, unParRound: true }] });
  servir();
  auTour('h0');
  const actif = () => {
    const [fiche] = zonesDeLEtat(g())['combat.actif'] as unknown as { elements: { id: string; valeur?: string; texte?: string }[] }[];
    return fiche.elements.filter((e) => /^(reserve|bord|piece)/.test(e.id)).map((e) => [e.id, e.valeur ?? e.texte]);
  };
  expect(actif()).toEqual([['reserve', '9 / 10'], ['bord/dedans', '1 / 5'], ['bord/dessus', '0 / 2'], ['piece', '4 Points de Vapeur']]);
  expect(offreDuTir()?.label).toContain('4 Points de Vapeur');
  tirer();
  auTour('h0');
  expect(actif().map(([id]) => id)).toContain('piece/refus');
  expect(boutonsDuVerbe(g(), 'armerLAttaque').map((b) => [b.id, b.refus])).toContainEqual(['attaque-trait/poste', 'canon-de-test a déjà tiré ce Round.']);
});
