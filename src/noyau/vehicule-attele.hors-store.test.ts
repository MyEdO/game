/**
 * Un véhicule attelé avance en combat : sa conduite, ses gens et ses bêtes, ce qui l'arrête, qui a un tour. Joué par les
 * gestes du noyau sur la diligence livrée et sur un second véhicule de fixture. SWC 05 l.31-43, l.101-111, l.139-141, l.157-161 ; #7491
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as vehiculesSchema } from '../data/schemas/defs/voyage/vehicles';
import vehiculesJson from '../data/vehicles.json';
import { profilDeTractionSchema } from '../data/schemas/grammaire/deplacement';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { evaluateMissile } from '../engine/magic';
import { findSpellById } from '../data';
import { poserLEtat } from '../engine/conditions';
import { engage, isEngagedWith } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { actionGate, offresDeLActif } from './actionRegistry';
import { lesDesA } from './battleRng.testkit';
import { catalogueDuBanc, catalogueDuJeu5e, mettreLeMJ, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { heroDuDuel, donnerUnTourNeuf, MELEE } from './combatDeTest.testkit';
import { bus, EVT } from './bus';
import { humanizeRefus } from './codex/refus';
import { jouerDesOps } from './effets/ops';
import { availableAttacks } from './combatManeuvers';
import { cliquerSurLeCombattant } from './combatOrParty';
import { hoverTargeting } from './targeting';
import { checkBattleOver } from './combat/finDeCombat';
import { tientSonCamp } from './objectifDeBataille';
import { buildScene } from './mapSpec';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { sansTourPropre } from './mount';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { intentAllowedFor } from './netOwnership';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { chebyshev } from '../engine/grid';
import { armeDeChoc } from './conduiteDeCoque';
import { capEnCombat } from './planDeNavire';
import { tableDesProblemes } from './problemeDeVehicule';
import type { SceneEntity } from './monde/scene';
import { HORIZON_DE_BENEFICE, valeurDeLaManoeuvre } from './monde/aiSpellValue';
import { fermeturesDuFlux } from './verbesOuverts';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

const SOURCE = { book: 'LDB', page: 0 };
const feuille = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: liste } });
const ops = (...liste: object[]) => [{ trigger: 'onHit', on: 'soi', flow: feuille(...liste) }];
const geste = (id: string, label: string, effects: object[]) => ({ id, type: 'maneuvers', label, kind: 'technique', activation: 'free', coutEnAvantage: 0, movement: 'entier', ciblage: 'soi', effects, rendu: null, source: SOURCE });

poserLeDataset('maneuvers', (l) => [...l,
  geste('ruee-de-test', 'Ruée', ops({ op: 'avancerLaCoque' })),
  geste('elan-de-test', 'Élan', ops({ op: 'avancerLaCoque' }, { op: 'condition', id: { id: 'aveugle' } }, { op: 'conduire', allure: 'accelerer' }, { op: 'condition', id: { id: 'assourdi' } })),
  geste('caprice-de-test', 'Caprice', ops({ op: 'subirUnProbleme', tirage: true })),
  geste('bride-de-test', 'Bride', ops({ op: 'conduire', arret: true })),
  geste('embardee-de-test', 'Embardée', [{ trigger: 'onHit', on: 'soi', flow: { kind: 'sequence', etapes: [
    { kind: 'test', test: { skill: { id: 'conduite-d-attelage' }, difficulty: 'accessible', contexte: 'conduite' }, reussite: { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 0 }, alors: feuille({ op: 'conduire', ecart: true }), sinon: feuille() }, echec: feuille() },
    feuille({ op: 'avancerLaCoque' }),
  ] } }]),
  ...['incontrolable', 'endommage', 'casse'].map((id) => geste(`${id}-de-test`, `Fixture ${id}`, ops({ op: 'subirUnProbleme', id: { id } }))),
  { ...geste('frolement-de-test', 'Frôlement', [{ trigger: 'onHit', on: 'victime', flow: { kind: 'sequence', etapes: [
    feuille({ op: 'avancerLaCoque', vers: 'contact' }), feuille({ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }), feuille({ op: 'avancerLaCoque', reste: true }),
  ] } }]), ciblage: 'surLaRoute', activation: 'action' },
] as never);
poserLeDataset('traits', (l) => [...l, { id: 'sort-de-test', type: 'traits', label: 'Mauvais sort', grantsManeuvers: ['incontrolable', 'endommage', 'casse'].map((id) => ({ id: `${id}-de-test` })), source: SOURCE },
  { id: 'menage-de-test', type: 'traits', label: 'Menage', grantsManeuvers: [{ id: 'ruee-de-test' }, { id: 'elan-de-test' }, { id: 'bride-de-test' }, { id: 'embardee-de-test' }, { id: 'frolement-de-test' }, { id: 'caprice-de-test' }], source: SOURCE,
    effects: [{ trigger: 'onVehiculeBrise', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'subirUnProbleme', id: { id: 'patinage-de-test' } }] } } }] },
  { id: 'bete-de-joug-de-test', type: 'traits', label: 'Bête de joug', source: SOURCE, effects: [{ trigger: 'onSlain', on: { station: { id: 'nacelle-de-test' }, enMarche: true }, flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'subirUnProbleme', id: { id: 'glissade-de-test' } }] } } }] }] as never);
poserLeDataset('etats', (l) => [...l, { id: 'patine-de-test', type: 'etats', label: 'Patine', source: SOURCE, nonCumulable: true, aLEcheance: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'subirUnProbleme', id: { id: 'glissade-de-test' } }] } } }] as never);
poserLeDataset('problemesVehicule', (l) => [...l,
  { id: 'patinage-de-test', label: 'Patinage', source: SOURCE, vehicleOps: [{ op: 'condition', id: { id: 'patine-de-test' }, durationRounds: 1 }] },
  { id: 'glissade-de-test', label: 'Glissade', source: SOURCE, victimes: [{ crewTarget: { stations: ['nacelle-de-test'] }, ops: [{ op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }] }] }] as never);
poserLeDataset('stations', (l) => [...l,
  { id: 'nacelle-de-test', type: 'stations', label: 'Nacelle', desc: 'Fixture.', source: SOURCE, passive: [{ op: 'grantTrait', trait: { id: 'menage-de-test' } }] },
  { id: 'banc-de-test', type: 'stations', label: 'Banc', desc: 'Fixture.', source: SOURCE },
  { id: 'joug-de-test', type: 'stations', label: 'Joug', desc: 'Fixture.', source: SOURCE, posee: true, passive: [{ op: 'grantTrait', trait: { id: 'bete-de-joug-de-test' } }] },
] as never);
poserLeDataset('propulsions', (l) => [...l, { ...l.find((p) => p.id === 'attelage')!, id: 'joug-de-test', label: 'Joug', station: { id: 'joug-de-test' } }] as never);
poserLeDataset('vehicles', (l) => [...l, {
  ...l.find((v) => v.id === 'charrette')!, id: 'traineau-de-test', label: 'Traîneau', manoeuvre: undefined,
  propulsions: [{ propulsion: { id: 'joug-de-test' }, betes: { min: 1, max: 1 } }], stations: [{ station: { id: 'nacelle-de-test' } }, { station: { id: 'joug-de-test' } }],
}, ...((v) => [{ ...v, id: 'patache-de-test', label: 'Patache' }, { ...v, id: 'coche-de-test', label: 'Coche', choc: undefined }, { ...v, id: 'tombereau-de-test', label: 'Tombereau', choc: 7 }, { ...v, id: 'carriole-de-test', label: 'Carriole', choc: l.find((x) => x.id === 'charrette')!.choc }]
  .map((x) => ({ ...x, stations: [...v.stations!, { station: { id: 'banc-de-test' } }] })))(l.find((v) => v.id === 'diligence')!)] as never);

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const HUMAIN = { type: 'statblock' as const, label: 'Homme', char: { M: 4, B: 40, initiative: 30, endurance: 60, force: 30, agilite: 30 } };
const homme = (id: string, x: number, y: number, station?: string): SceneEntity =>
  ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y }, ...(station ? { station: { id: station } } : {}) }) as unknown as SceneEntity;
const bete = (id: string, creature = 'cheval-de-trait', station = 'attelage'): SceneEntity =>
  ({ id, kind: 'personnage', creature: { id: creature }, label: id, pos: { x: 5, y: 10 }, station: { id: station } }) as unknown as SceneEntity;
const BETES = ['b1', 'b2', 'b3', 'b4'];
const voiture = (equipage: string[], type = 'diligence', ameliorations: string[] = []): SceneEntity =>
  ({ id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', crewIds: equipage, upgrades: ameliorations.map((id) => ({ id })) }) as SceneEntity;

interface Mise { conducteur?: 'heros' | 'cocher'; betes?: SceneEntity[]; type?: string; allies?: boolean; autres?: SceneEntity[]; plus?: object; station?: string; ameliorations?: string[]; frappeur?: boolean }
/** Le combat lancé par le geste du jeu : la voiture, ses bêtes, son conducteur (le héros, ou `cocher` que l'IA joue). */
function lancer({ conducteur = 'heros', betes = BETES.map((id) => bete(id)), type = 'diligence', allies = true, autres = [], plus = {}, station = 'conduite', ameliorations = [], frappeur = false }: Mise = {}): void {
  const h: Combatant = { ...heroDuDuel(), ...(conducteur === 'heros' ? { station } : {}) };
  banc.setState({ party: [h, ...(frappeur ? [{ ...heroDuDuel(), id: 'frappeur', label: 'Frappeur' }] : [])] });
  const siens = [voiture([conducteur === 'heros' ? h.id : 'cocher', ...betes.map((b) => b.id)], type, ameliorations), ...betes, ...(conducteur === 'cocher' ? [homme('cocher', 5, 10, station)] : [])];
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], terrain: 'herbe', heroStart: { x: 3, y: 20 }, entities: [...siens, homme('adversaire', 38, 22), ...autres],
    encounters: [{ id: 'e', members: [...siens.map((e) => ({ entityId: { id: e.id }, ...(allies ? { side: 'allie' as const } : {}) })), { entityId: { id: 'adversaire' } }, ...autres.filter((e) => e.kind === 'personnage').map((e) => ({ entityId: { id: e.id } }))] }],
    ...plus,
  } as never, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
}
const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const hero = (): string => g().party[0].id;
const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
const candidats = (offre: string): string[] => (projeter(g(), 0, 0, { autres: 0, offres: 200, cibles: 0, gestes: 0, entites: 0 }).combat?.offres?.liste.find((o) => o.id === offre)?.candidats ?? []).filter((k) => !k.refus).map((k) => k.nom);
const gestes = (): string[] => [...candidats('manoeuvre-sur-soi-gratuite'), ...candidats('manoeuvre-sur-soi')];
const stationsOffertes = (): (string | undefined)[] => offresDeLActif({
  scene: g().scene, active: lu(g().battle!.order[g().battle!.turn]), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g(), catalogue: cat(),
}).filter((o) => o.actionId === 'prise-de-station').map((o) => o.args.stationId);
/** La manœuvre simple jouée, l'option `cle` choisie à son étape. */
function manoeuvrer(cle: string): void {
  g().manoeuvrerSurSoi('manoeuvre-simple');
  const etape = g().pendingCascade!.participants[g().pendingCascade!.cursor];
  expect(etape.options!.map((o) => o.key)).toContain(cle);
  g().jetRegler('cascade', 'choix', cle, etape.id);
  g().jetValider('cascade');
  banc.abandonner();
}
/** `id` mis hors d'état : un corps inconscient, une coque perdue. */
const tomber = (id: string): void => { poserLEtat(lu(id), id === 'char' ? 'naufrage' : 'inconscient', 1, cat(), { auteur: null }); };
/** Au Round suivant : le tour rendu au héros. */
function roundSuivant(ordre: string[] = [hero()]): void {
  franchirLeRound(banc, ordre);
  draineCascade(g);
  lancerLeRoundDu(banc);
  banc.abandonner();
}
const lance = (allure: number): void => { lu('char').conduite = { allure }; };
const ou = (id = 'char') => ({ x: lu(id).pos!.x, y: lu(id).pos!.y });
const entite = () => g().scene!.entities.find((e) => e.id === 'char')!;

describe('un héros conduit', () => {
  it('démarre, tient le cap et garde son Action, vire après avoir avancé, puis s’arrête ; tous suivent', () => {
    lancer();
    aLui(hero());
    expect(gestes(), 'à l’arrêt, rien à tenir').toEqual(['Manœuvre simple', 'Manœuvre rapide', 'Manœuvre complexe']);
    manoeuvrer('allure:4');
    expect([ou(), lu('char').conduite, g().battle!.acted]).toEqual([{ x: 5, y: 10 }, { allure: 4, avanceAuRound: 1 }, true]);

    roundSuivant();
    expect(ou(), 'elle a démarré après son avance').toEqual({ x: 5, y: 10 });
    aLui(hero());
    expect(gestes()).toEqual(['Tenir le cap', 'Manœuvre simple', 'Tirer sur les rênes', 'Manœuvre rapide', 'Manœuvre complexe']);
    g().manoeuvrerSurSoi('tenir-le-cap');
    expect([ou(), g().battle!.acted, g().battle!.movementUsed > 0, gestes()]).toEqual([{ x: 9, y: 10 }, false, true, []]);
    for (const id of [hero(), ...BETES]) expect(ou(id), id).toEqual({ x: 9, y: 10 });
    expect([entite().pos, entite().facing]).toEqual([{ x: 9, y: 10 }, 'E']);

    roundSuivant();
    expect(ou(), 'déjà avancée au Round 2').toEqual({ x: 9, y: 10 });
    aLui(hero());
    manoeuvrer('virage:2');
    expect([ou(), entite().pos, entite().facing, capEnCombat(g(), 'char')]).toEqual([{ x: 13, y: 10 }, { x: 13, y: 10 }, 'S', 'S']);

    roundSuivant();
    aLui(hero());
    manoeuvrer('allure:0');
    expect([ou(), lu('char').conduite]).toEqual([{ x: 13, y: 14 }, { allure: 0, avanceAuRound: 4 }]);
    roundSuivant();
    roundSuivant();
    expect(ou(), 'arrêtée, elle ne bouge plus').toEqual({ x: 13, y: 14 });
  });

  it('accélère d’une bande à l’autre, sans dépasser deux fois le Mouvement de sa bête la plus lente', () => {
    lancer();
    aLui(hero());
    expect(lu('b1').movement).toBe(5);
    g().manoeuvrerSurSoi('manoeuvre-simple');
    expect(g().pendingCascade!.participants[0].options!.map((o) => o.key)).toEqual(['allure:4', 'allure:8', 'allure:10', 'virage:-2', 'virage:-1', 'virage:1', 'virage:2']);
    lu('b2').movement = 2;
    lance(8);
    g().jetRegler('cascade', 'choix', 'allure:4', g().pendingCascade!.participants[0].id);
    g().jetValider('cascade');
    lance(8);
    aLui(hero());
    g().manoeuvrerSurSoi('tenir-le-cap');
    expect([ou(), lu('char').conduite!.allure], 'ramenée à l’allure de la plus lente').toEqual([{ x: 9, y: 10 }, 4]);
  });

  it('la sauvegarde prise en route se relit et se rejoue à l’identique', () => {
    lancer();
    lance(4);
    aLui(hero());
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    const char = (b: Banc) => b.getState().battle!.combatants.find((c) => c.id === 'char')!;
    expect(char(relu).conduite).toEqual({ allure: 4 });
    for (const b of [banc, relu]) b.getState().manoeuvrerSurSoi('tenir-le-cap');
    const vu = (b: Banc) => [b.getState().battle!.combatants.map((c) => [c.id, c.pos, c.station, c.conduite]), b.getState().scene!.entities];
    expect(char(relu).pos).toMatchObject({ x: 9, y: 10 });
    expect(vu(relu)).toEqual(vu(banc));
  });
});

describe('ce qui l’arrête la laisse au contact, à l’arrêt', () => {
  const CAS: [string, Mise][] = [
    ['un mur', { plus: { walls: [{ x: 10, y: 11, side: 'O' }] } }],
    ['l’eau', { plus: { terrainRects: [{ rect: [10, 11, 1, 1], terrain: 'eau' }] } }],
    ['un décor', { autres: [{ id: 'caisse', kind: 'prop', decor: { id: 'caisse' }, pos: { x: 10, y: 11 } } as unknown as SceneEntity] }],
    ['un corps', { autres: [homme('passant', 10, 11)] }],
  ];
  it.each(CAS)('%s sous la seconde rangée de son empreinte', (_nom, mise) => {
    lancer(mise);
    lance(8);
    aLui(hero());
    g().manoeuvrerSurSoi('tenir-le-cap');
    expect([ou(), ou('b3'), entite().pos, lu('char').conduite]).toEqual([{ x: 8, y: 10 }, { x: 8, y: 10 }, { x: 8, y: 10 }, { allure: 0, avanceAuRound: 1 }]);
  });

  it('en diagonale, son empreinte de deux cases passe entière ou s’arrête', () => {
    lancer({ autres: [homme('passant', 10, 7)] });
    aLui(hero());
    manoeuvrer('virage:-1');
    expect(capEnCombat(g(), 'char')).toBe('NE');
    lu('char').conduite = { allure: 8 };
    aLui(hero());
    g().manoeuvrerSurSoi('tenir-le-cap');
    expect([ou(), lu('char').conduite!.allure]).toEqual([{ x: 8, y: 7 }, 0]);
  });
});

describe('ses gens et l’espace', () => {
  it('l’Engagement avec qui n’est plus au contact est rompu', () => {
    lancer({ autres: [homme('passant', 4, 9)] });
    lance(4);
    engage(lu(hero()), lu('passant'));
    aLui(hero());
    g().manoeuvrerSurSoi('tenir-le-cap');
    expect([ou(), isEngagedWith(lu(hero()), lu('passant'), cat())]).toEqual([{ x: 9, y: 10 }, false]);
  });

  it('au déplacement libre, elle parcourt sa distance vraie en diagonale et s’arrête devant un corps', () => {
    lancer({ plus: { deplacement: 'libre' }, autres: [homme('passant', 13, 2)] });
    aLui(hero());
    manoeuvrer('virage:-1');
    const depart = ou();
    lance(4);
    aLui(hero());
    g().manoeuvrerSurSoi('tenir-le-cap');
    expect(Math.hypot(ou().x - depart.x, ou().y - depart.y)).toBeCloseTo(4);
    expect([ou('b1'), lu('char').conduite!.allure]).toEqual([ou(), 4]);
    roundSuivant([...g().battle!.order.filter((id) => id !== hero()), hero()]);
    lance(10);
    aLui(hero());
    g().manoeuvrerSurSoi('tenir-le-cap');
    expect(lu('char').conduite!.allure).toBe(0);
    const ecart = Math.hypot(ou().x - 13, ou().y - 2);
    expect([ecart > 1, ecart < 2.3], 'au contact, à moins d’un pas').toEqual([true, true]);
  });
});

describe('l’attelage incomplet', () => {
  it('une bête tuée sur quatre : le véhicule ne bouge plus, aucun geste, sa place ne se prend pas', () => {
    lancer({ autres: [] });
    lance(8);
    aLui(hero());
    expect(gestes()).toEqual(['Tenir le cap', 'Manœuvre simple', 'Tirer sur les rênes', 'Manœuvre rapide', 'Manœuvre complexe']);
    tomber('b2');
    aLui(hero());
    expect(gestes()).toEqual([]);
    g().manoeuvrerSurSoi('tenir-le-cap');
    g().manoeuvrerSurSoi('manoeuvre-simple');
    expect([ou(), g().battle!.acted]).toEqual([{ x: 5, y: 10 }, false]);
    roundSuivant();
    expect([ou(), lu('char').conduite!.allure]).toEqual([{ x: 5, y: 10 }, 0]);
    aLui(hero());
    expect(stationsOffertes()).not.toContain('attelage');
    g().prendreLaStation('char', 'attelage');
    expect(lu(hero()).station).toBe('conduite');
  });
});

describe('sans conducteur en état', () => {
  it('elle avance d’office une fois par Round, au franchissement', () => {
    lancer({ conducteur: 'cocher' });
    lance(4);
    tomber('cocher');
    aLui(hero());
    roundSuivant();
    expect([ou(), ou('cocher'), lu('char').conduite]).toEqual([{ x: 9, y: 10 }, { x: 9, y: 10 }, { allure: 4, avanceAuRound: 1 }]);
    roundSuivant();
    expect(ou()).toEqual({ x: 13, y: 10 });
  });

  it('avancée par son conducteur, elle n’avance pas une seconde fois', () => {
    lancer();
    lance(4);
    aLui(hero());
    g().manoeuvrerSurSoi('tenir-le-cap');
    roundSuivant();
    expect(ou()).toEqual({ x: 9, y: 10 });
  });
});

/** L'étape en cours attend-elle un choix ? */
const choixAttendu = (): boolean => !!g().pendingCascade?.participants[g().pendingCascade!.cursor]?.options;

describe('un conducteur que l’IA joue', () => {
  it('tient le cap d’abord, sans jamais ouvrir de choix', () => {
    lancer({ conducteur: 'cocher', allies: false });
    lance(4);
    jouerLeTourDeLIA(banc, hero(), 'cocher');
    expect([ou(), lu('cocher').station, lu('char').conduite, choixAttendu()]).toEqual([{ x: 9, y: 10 }, 'conduite', { allure: 4, avanceAuRound: 1 }, false]);
  });
});

describe('un conducteur que l’IA joue, à l’arrêt', () => {
  it('ne prend pas une manœuvre qui attend un choix', () => {
    lancer({ conducteur: 'cocher', allies: false, type: 'traineau-de-test', betes: [bete('b1', 'cheval-de-trait', 'joug-de-test')], station: 'nacelle-de-test' });
    jouerLeTourDeLIA(banc, hero(), 'cocher');
    expect([lu('char').conduite, lu('cocher').conditions.map((c) => c.id), choixAttendu()]).toEqual([undefined, [], false]);
  });
});

describe('qui a un tour, qui tient son camp', () => {
  it('l’équipage tombé, les chevaux restants ne retiennent pas la victoire', () => {
    lancer({ conducteur: 'cocher', allies: false });
    expect(BETES.map((id) => g().battle!.order.includes(id))).toEqual([false, false, false, false]);
    for (const id of ['cocher', 'adversaire']) tomber(id);
    expect(BETES.some((id) => tientSonCamp(g(), lu(id), 'hostile', cat()))).toBe(false);
    checkBattleOver(banc.getState, banc.setState);
    draineCascade(g);
    expect(g().battle?.over ?? 'victoire').toBe('victoire');
  });

  it('un cheval dressé pour la guerre a son tour, sans descendre ni prendre une autre station', () => {
    lancer({ betes: [bete('b1', 'cheval-de-guerre-leger'), bete('b2')] });
    expect(['b1', 'b2'].map((id) => [g().battle!.order.includes(id), sansTourPropre(g().battle!.combatants, lu(id), cat()), tientSonCamp(g(), lu(id), 'groupe', cat())])).toEqual([[true, false, true], [false, true, false]]);
    aLui('b1');
    expect(actionGate('pied-a-terre', { active: lu('b1'), battle: g().battle!, scene: g().scene, gameTime: 0, catalogue: cat() } as never).ok).toBe(false);
    expect(stationsOffertes()).toEqual([]);
    g().mettrePiedATerre();
    expect([lu('b1').station, lu('char').crewIds!.includes('b1')]).toEqual(['attelage', true]);
  });

  it('le véhicule perdu, chaque bête retrouve son tour à son rang, l’actif gardé', () => {
    lancer();
    aLui(hero());
    tomber('char');
    checkBattleOver(banc.getState, banc.setState);
    const b = g().battle!;
    expect([BETES.every((id) => b.order.includes(id) && b.baseOrder!.includes(id)), b.order[b.turn], lu('b1').station]).toEqual([true, hero(), undefined]);
    const inits = b.order.map((id) => lu(id).initiative ?? 0);
    expect(inits).toEqual([...inits].sort((x, y) => y - x));
  });
});

describe('un second véhicule, une autre propulsion par bêtes, d’autres gestes, sans code', () => {
  it('se lance, avance et s’arrête par ses propres manœuvres, la suite du choix jouée après lui', () => {
    lancer({ type: 'traineau-de-test', betes: [bete('b1', 'cheval-de-trait', 'joug-de-test')], station: 'nacelle-de-test' });
    aLui(hero());
    expect(gestes()).toEqual(['Élan', 'Embardée', 'Caprice']);
    g().manoeuvrerSurSoi('elan-de-test');
    expect(lu(hero()).conditions, 'le reste de la feuille attend le choix').toEqual([]);
    draineCascade(g, 200, undefined, () => 'allure:4');
    expect([lu('char').conduite, lu(hero()).conditions.map((c) => c.id)]).toEqual([{ allure: 4, avanceAuRound: 1 }, ['aveugle', 'assourdi']]);
    roundSuivant();
    aLui(hero());
    g().manoeuvrerSurSoi('ruee-de-test');
    expect(ou()).toEqual({ x: 9, y: 10 });
    aLui(hero());
    g().manoeuvrerSurSoi('bride-de-test');
    expect([lu('char').conduite!.allure, g().pendingCascade]).toEqual([0, null]);
  });
});

describe('l’attelage que déclare un véhicule', () => {
  it.each([[{ min: 2, max: 4 }, true], [{ min: 0, max: 2 }, false], [{ min: 3, max: 2 }, false], [{ min: 1.5, max: 2 }, false]])('%o bêtes : admis %s', (betes, admis) => {
    expect(parserSousCatalogue(profilDeTractionSchema, { propulsion: { id: 'attelage' }, betes }, cat()).success).toBe(admis);
  });
});

const etape = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
/** Le conducteur ouvre la manœuvre `id`, sa Conduite d'attelage à 40 avant la Difficulté. */
function essayer(id: string, geste: (id: string) => void = g().manoeuvrerSurSoi): void {
  const conducteur = lu(hero());
  conducteur.skills = [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 10 }];
  conducteur.characteristics = { ...conducteur.characteristics, agilite: 30 };
  conducteur.talents = [];
  geste(id);
}
/** Joue l'étape en cours, son d100 tombé à `d100`. */
const jeter = (d100: number): void => lesDesA(5, d100, () => { g().jetLancer('cascade', etape()!.id); g().jetValider('cascade'); });
const options = (): string[] => etape()?.options?.map((o) => o.key) ?? [];
function choisir(cle: string): void {
  const { id } = etape()!;
  expect(options()).toContain(cle);
  g().jetRegler('cascade', 'choix', cle, id);
  g().jetValider('cascade');
}

describe('les manœuvres à Test', () => {
  it('rapide, réussie : le cap puis l’allure se prennent, et elle avance', () => {
    lancer();
    lance(4);
    aLui(hero());
    essayer('manoeuvre-rapide');
    expect(etape()!.kind).toBe('testDeclenche');
    jeter(12);
    expect([options(), ou()]).toEqual([['virage:0', 'virage:-2', 'virage:-1', 'virage:1', 'virage:2'], { x: 5, y: 10 }]);
    choisir('virage:2');
    expect([options(), ou()]).toEqual([['allure:4', 'allure:8', 'allure:10'], { x: 5, y: 10 }]);
    choisir('allure:8');
    expect([ou(), entite().facing, lu('char').conduite, g().battle!.acted]).toEqual([{ x: 5, y: 18 }, 'S', { allure: 8, avanceAuRound: 1 }, true]);
  });

  it('manquée : tout droit, à la même allure, sans choix', () => {
    lancer();
    lance(4);
    aLui(hero());
    essayer('manoeuvre-rapide');
    jeter(90);
    expect([ou(), entite().facing, lu('char').conduite, g().battle!.acted, g().pendingCascade]).toEqual([{ x: 9, y: 10 }, 'E', { allure: 4, avanceAuRound: 1 }, true, null]);
  });

  const TRAINEAU: Mise = { type: 'traineau-de-test', betes: [bete('b1', 'cheval-de-trait', 'joug-de-test')], station: 'nacelle-de-test' };
  const CHARRETTE: Mise = { type: 'charrette', betes: [bete('b1')] };
  const dr = () => { const e = etape()!; return [e.modsDR?.map((l) => [l.label, l.dr]), 'drComptes' in e ? e.drComptes : undefined]; };
  it.each([
    ['au pas, aucune ligne', TRAINEAU, 'embardee-de-test', 4, 60, [undefined, undefined], true],
    ['au trot, un jet réussi à +0 est sous 0 : échec', TRAINEAU, 'embardee-de-test', 8, 60, [[['Au trot', -1]], -1], false],
    ['au trot, +1 tient', TRAINEAU, 'embardee-de-test', 8, 50, [[['Au trot', -1]], -1], true],
    ['la charrette au même trot, au même dé : deux DR de plus, échec', CHARRETTE, 'manoeuvre-rapide', 8, 50, [[['Au trot', -1], ['Charrette', -2]], -3], false],
    ['le véhicule sans allure ni Manœuvrabilité', TRAINEAU, 'embardee-de-test', 0, 60, [undefined, undefined], true],
  ] as [string, Mise, string, number, number, unknown[], boolean][])('%s', (_nom, mise, id, allure, d100, lignes, reussit) => {
    lancer(mise);
    lance(allure);
    aLui(hero());
    essayer(id);
    expect(dr(), 'dits dans la fenêtre, avant le jet').toEqual(lignes);
    if (allure > 4) expect(JSON.stringify(zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), null, null, [])['fenetre.corps'])).toContain('Au trot');
    jeter(d100);
    expect(options().length > 0).toBe(reussit);
  });

  it('complexe : demi-tour, puis elle avance ; la rapide ne le permet pas', () => {
    lancer();
    lance(4);
    aLui(hero());
    essayer('manoeuvre-complexe');
    jeter(2);
    expect(options()).toEqual(['virage:0', 'virage:-3', 'virage:-2', 'virage:-1', 'virage:1', 'virage:2', 'virage:3', 'virage:4', 'ecart:-1', 'ecart:1']);
    choisir('virage:4');
    choisir('allure:4');
    expect([ou(), entite().facing]).toEqual([{ x: 1, y: 10 }, 'O']);
  });

  it('complexe : elle s’écarte d’une largeur, au même cap, devant un obstacle, et passe', () => {
    lancer({ autres: [homme('passant', 8, 11)] });
    lance(4);
    aLui(hero());
    essayer('manoeuvre-complexe');
    jeter(2);
    choisir('ecart:-1');
    expect([ou(), entite().facing, ou('b1')]).toEqual([{ x: 5, y: 8 }, 'E', { x: 5, y: 8 }]);
    choisir('allure:4');
    expect([ou(), entite().facing, lu('char').conduite!.allure]).toEqual([{ x: 9, y: 8 }, 'E', 4]);
  });

  it.each([
    ['un corps sur la place visée', { autres: [homme('voisin', 6, 8)] }, ['ecart:1']],
    ['un corps entre elle et la place', { autres: [homme('voisin', 5, 12)] }, ['ecart:-1']],
    ['un mur de côté', { plus: { walls: [{ x: 5, y: 10, side: 'N' }] } }, ['ecart:1']],
  ] as [string, Mise, string[]][])('l’écart ne s’offre pas du côté pris : %s', (_nom, mise, attendus) => {
    lancer(mise);
    lance(4);
    aLui(hero());
    essayer('manoeuvre-complexe');
    jeter(2);
    expect(options().filter((k) => k.startsWith('ecart'))).toEqual(attendus);
  });

  it('au déplacement libre, l’écart vaut sa largeur vraie en diagonale, et ne s’offre pas du côté pris', () => {
    lancer({ plus: { deplacement: 'libre' }, autres: [homme('voisin', 3, 9)] });
    aLui(hero());
    manoeuvrer('virage:-1');
    lance(4);
    aLui(hero());
    const depart = ou();
    essayer('manoeuvre-complexe');
    jeter(2);
    expect(options().filter((k) => k.startsWith('ecart'))).toEqual(['ecart:1']);
    choisir('ecart:1');
    expect([Math.hypot(ou().x - depart.x, ou().y - depart.y), entite().facing]).toEqual([expect.closeTo(2), 'NE']);
  });

  it('à l’arrêt, la rapide l’élance', () => {
    lancer();
    aLui(hero());
    essayer('manoeuvre-rapide');
    jeter(12);
    choisir('virage:0');
    expect(options()).toEqual(['allure:0', 'allure:4', 'allure:8', 'allure:10']);
    choisir('allure:4');
    expect([ou(), lu('char').conduite!.allure]).toEqual([{ x: 9, y: 10 }, 4]);
  });

  it('en coopération, le Test, le cap et l’allure appartiennent au siège du conducteur', () => {
    lancer();
    lance(4);
    aLui(hero());
    banc.setState({ net: { ...g().net, mode: 'hote', mySeat: 0, slots: [0, 1, 2, 0], seatNames: { 0: 'Hôte', 1: 'Invité', 2: 'Autre' }, ownership: { ...g().net.ownership, [hero()]: 1 } } });
    essayer('manoeuvre-rapide', (id) => expect([2, 1].map((siege) => appliquerLIntentionDUnSiege(banc.getState, siege, 'manoeuvrerSurSoi', [id]))).toEqual(['refusee', 'appliquee']));
    const admis = (verbe: string, ...args: unknown[]) => [0, 1, 2].map((siege) => intentAllowedFor(g(), siege, verbe, ['cascade', ...args]));
    expect(admis('jetLancer', etape()!.id)).toEqual([false, true, false]);
    lesDesA(5, 12, () => { for (const verbe of ['jetLancer', 'jetValider']) appliquerLIntentionDUnSiege(banc.getState, 1, verbe, ['cascade', ...(verbe === 'jetLancer' ? [etape()!.id] : [])]); });
    for (const cle of ['virage:1', 'allure:8']) {
      const choix = ['choix', cle, etape()!.id];
      expect([etape()!.actorId, options().includes(cle), admis('jetRegler', ...choix)]).toEqual([hero(), true, [false, true, false]]);
      appliquerLIntentionDUnSiege(banc.getState, 1, 'jetRegler', ['cascade', ...choix]);
      appliquerLIntentionDUnSiege(banc.getState, 1, 'jetValider', ['cascade']);
    }
    expect([lu('char').conduite!.allure, entite().facing]).toEqual([8, 'SE']);
  });
});

describe('tirer sur les rênes', () => {
  it('elle s’arrête net ; qui rate son Athlétisme est À Terre, ni le conducteur ni les bêtes', () => {
    lancer({ type: 'patache-de-test', betes: [...BETES.map((id) => bete(id)), homme('voyageur', 5, 10, 'banc-de-test')] });
    lance(8);
    aLui(hero());
    lesDesA(5, 95, () => { g().manoeuvrerSurSoi('tirer-sur-les-renes'); draineCascade(g); });
    expect([ou(), lu('char').conduite!.allure, g().battle!.acted]).toEqual([{ x: 5, y: 10 }, 0, true]);
    expect(g().battle!.combatants.filter((c) => c.conditions.some((e) => e.id === 'a-terre')).map((c) => c.id)).toEqual(['voyageur']);
  });

  it('le voyageur qui réussit reste debout', () => {
    lancer({ type: 'patache-de-test', betes: [...BETES.map((id) => bete(id)), homme('voyageur', 5, 10, 'banc-de-test')] });
    lance(8);
    aLui(hero());
    lesDesA(5, 3, () => { g().manoeuvrerSurSoi('tirer-sur-les-renes'); draineCascade(g); });
    expect([lu('char').conduite!.allure, lu('voyageur').conditions]).toEqual([0, []]);
  });
});

describe('les manœuvres de combat', () => {
  const PASSAGE = 'attaque-de-passage';
  const armer = (c: Combatant): void => { c.weapons = [{ ...MELEE, uid: `arme-${c.id}`, hand: 'main' }]; c.wounds = blessuresDeBase(200); };
  /** La patache au cap E, à l'allure 4, deux voyageurs à bord, un passant ennemi en `x`, `y`, son Initiative à `initiative`. */
  function passer(x: number, y: number, { initiative = 10, allure = 4, mise = {} as Mise } = {}): void {
    lancer({ type: 'patache-de-test', ...mise, betes: [...BETES.map((id) => bete(id)), ...['v1', 'v2'].map((id) => homme(id, 5, 10, 'banc-de-test'))], autres: [homme('passant', x, y), ...(mise.autres ?? [])] });
    lance(allure);
    aLui(hero());
    for (const id of ['v1', 'v2', 'passant', hero()]) armer(lu(id));
    lu('passant').initiative = initiative;
    lu(hero()).initiative = 40;
    lu('char').characteristics.endurance = 200; // qui riposte ne vise pas la coque
    ordonner([hero()]);
  }
  /** Le tour au premier du Round, `premiers` rangés en tête. */
  const ordonner = (premiers: string[], actif = hero()): void => {
    const { order } = g().battle!, range = [...premiers, ...order.filter((id) => !premiers.includes(id))];
    banc.setState({ battle: { ...g().battle!, order: range, turn: range.indexOf(actif) } });
  };
  const viser = (confirm = true, id = PASSAGE): void => { g().armerLAttaque(id); cliquerSurLeCombattant(g, 'passant', confirm ? { confirm: true } : undefined); };
  let coups: [string, string][] = [];
  let ecoute = (): void => undefined;
  beforeEach(() => { coups = []; ecoute = bus.on(EVT.ANIM_ATTACK, (e) => { if (e.kind !== 'creature') coups.push([e.from, e.to]); }); });
  afterEach(() => ecoute());
  /** Le Test joué, puis chacun de ceux à bord que son siège joue frappe, ou garde son Action (`gardent`). */
  const reussir = (d100 = 12, gardent: string[] = []): void => {
    essayer(PASSAGE, () => viser());
    jeter(d100);
    while (etape()?.kind === 'corpsAFrapper' || etape()?.kind === 'jetDAttaque') lesDesA(5, d100, () => { avanceEtapeCascade(g, undefined, ({ actorId }) => (gardent.includes(actorId!) ? 'renoncer' : 'passant')); });
  };
  /** Joue les étapes restantes, la défense du siège comprise, jusqu'à celle du genre `arret`. */
  const jouerLeReste = (arret?: string): void => lesDesA(5, 50, () => {
    for (let i = 0; i < 20 && etape() && etape()!.kind !== arret; i++) avanceEtapeCascade(g);
  });
  const jouees = (): string[] => g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'geste' && entree.geste.verbe === 'joue' && entree.geste.entite.kind === 'manoeuvre' ? [entree.geste.entite.id] : []));
  const course = () => [ou(), entite().facing, lu('char').conduite];
  const engages = (): string[] => g().battle!.combatants.filter((c) => c.engagedWith?.length).map((c) => c.id);
  const refusDit = (): unknown => {
    viser();
    const { refus } = g();
    return [refus && humanizeRefus(refus.raison, cat()), coups, g().pendingCascade, ou(), g().battle!.acted];
  };
  const refuse = (raison: string) => [raison, [], null, { x: 5, y: 10 }, false];
  const MUR_EN = (x: number) => Array.from({ length: 24 }, (_, y) => ({ x, y, side: 'O' }));

  it('réussie : chacun de ceux à bord frappe une fois, le véhicule finit exactement sa course, dégagé, son allure gardée', () => {
    passer(8, 9, { allure: 8 });
    reussir(2);
    expect([coups, course(), engages(), g().battle!.acted, g().pendingCascade]).toEqual([[['v1', 'passant'], ['v2', 'passant']], [{ x: 13, y: 10 }, 'E', { allure: 8, avanceAuRound: 1 }], [], true, null]);
    expect([ou('passant'), g().battle!.combatants.flatMap((c) => c.conditions.map((e) => e.id)), lu('passant').wounds.current < lu('passant').wounds.max]).toEqual([{ x: 8, y: 9 }, [], true]);
    roundSuivant([hero()]);
    aLui(hero());
    g().manoeuvrerSurSoi('tenir-le-cap');
    expect(ou()).toEqual({ x: 21, y: 10 });
  });

  it('un voyageur dont le tour est passé ne frappe pas ; qui a frappé perd l’Action du sien', () => {
    passer(8, 9, { allure: 8 });
    ordonner(['v1', hero(), 'v2']);
    reussir(2);
    expect(coups).toEqual([['v2', 'passant']]);
    ouvrirLeTourSuivant(banc, hero(), 'v2');
    expect([g().battle!.order[g().battle!.turn], g().battle!.acted]).toEqual(['v2', true]);
  });

  it('qui garde son Action ne frappe pas, et la garde pour son tour', () => {
    passer(8, 9, { allure: 8 });
    ordonner([hero(), 'v1', 'v2']);
    reussir(2, ['v1']);
    expect([coups, course()]).toEqual([[['v2', 'passant']], [{ x: 13, y: 10 }, 'E', { allure: 8, avanceAuRound: 1 }]]);
    ouvrirLeTourSuivant(banc, hero(), 'v1');
    expect(g().battle!.acted).toBe(false);
  });

  it.each([['égale', 40, true], ['plus haute', 41, true], ['plus basse', 39, false]])('Initiative %s à celle du conducteur : riposte %s', (_nom, initiative, riposte) => {
    passer(8, 9, { allure: 8, initiative });
    reussir(2);
    const suspendue = etape()?.kind === 'jetDeDefense';
    jouerLeReste();
    expect([suspendue, coups.slice(0, 2), coups.slice(2).map(([de, a]) => [de, ['char', hero(), 'v1', 'v2', ...BETES].includes(a)])]).toEqual([riposte, [['v1', 'passant'], ['v2', 'passant']], riposte ? [['passant', true]] : []]);
    expect(course()).toEqual([{ x: 13, y: 10 }, 'E', { allure: 8, avanceAuRound: 1 }]);
  });

  it('la riposte suspend la course ; relue d’une sauvegarde, elle finit sans rejouer son début', () => {
    passer(8, 9, { allure: 8, initiative: 41 });
    reussir(2);
    expect([etape()!.kind, coups, course()]).toEqual(['jetDeDefense', [['v1', 'passant'], ['v2', 'passant']], [{ x: 6, y: 10 }, 'E', { allure: 8, avanceAuRound: 1, parcouru: 1 }]]);
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    banc = relu;
    coups = [];
    jouerLeReste();
    expect([coups.map(([de]) => de), course()]).toEqual([['passant'], [{ x: 13, y: 10 }, 'E', { allure: 8, avanceAuRound: 1 }]]);
  });

  it('manquée : tout droit, à la même allure, et personne ne frappe', () => {
    passer(8, 12);
    reussir(60);
    expect([coups, course(), g().battle!.acted, g().pendingCascade]).toEqual([[], [{ x: 9, y: 10 }, 'E', { allure: 4, avanceAuRound: 1 }], true, null]);
  });

  it.each([['0°, qu’un virage atteindrait aussi', 7, 9, 'E', { x: 9, y: 10 }], ['45°', 9, 10, 'NE', { x: 9, y: 6 }], ['90°', 4, 6, 'N', { x: 5, y: 6 }]])('à %s de l’axe : le véhicule prend le plus petit virage et passe', (_nom, x, y, cap, arrivee) => {
    passer(x, y);
    reussir();
    expect([coups, course()]).toEqual([[['v1', 'passant'], ['v2', 'passant']], [arrivee, cap, { allure: 4, avanceAuRound: 1 }]]);
  });

  it('hors de sa route : refusée avec sa raison', () => {
    const HORS = (qui = 'passant') => refuse(`${qui} est hors de la route du véhicule, qui vire de 90° au plus et suit son cap.`);
    passer(3, 6);
    expect(refusDit(), 'à 135°').toEqual(HORS());
    passer(10, 9, { allure: 8, mise: { plus: { walls: MUR_EN(8) } } });
    expect(refusDit(), 'derrière un mur, qui la cache').toEqual(HORS('Inconnu'));
    passer(15, 9);
    expect(refusDit(), 'plus loin que son allure').toEqual(HORS());
  });

  it('à l’arrêt, déjà avancé ou sans attelage complet : fermée, avec sa raison', () => {
    const offre = () => humanizeRefus(availableAttacks(g().scene, lu(hero()), g().battle!, cat()).find((o) => o.id === PASSAGE)!.refus!, cat());
    passer(8, 9, { allure: 0 });
    expect(offre()).toBe('le véhicule est à l’arrêt');
    passer(8, 9);
    lu('char').conduite = { allure: 4, avanceAuRound: 1 };
    expect(offre()).toBe('le véhicule a déjà avancé ce Round');
    passer(8, 9);
    tomber('b2');
    expect(offre()).toBe('aucun attelage complet ne tire ce véhicule');
  });

  it('un mur arrête la fin de sa course : elle est à l’arrêt', () => {
    passer(8, 9, { allure: 8, mise: { plus: { walls: MUR_EN(10) } } });
    reussir(2);
    expect([coups.length, course()]).toEqual([2, [{ x: 8, y: 10 }, 'E', { allure: 0, avanceAuRound: 1 }]]);
  });

  it('au déplacement libre, elle passe de même', () => {
    passer(8, 8, { allure: 8, mise: { plus: { deplacement: 'libre' } } });
    lu('passant').pos!.y = 8.5;
    reussir(2);
    expect([coups, course(), engages()]).toEqual([[['v1', 'passant'], ['v2', 'passant']], [{ x: 13, y: 10 }, 'E', { allure: 8, avanceAuRound: 1 }], []]);
  });

  it('le cap et la distance se lisent avant de confirmer, puis le second clic ouvre le Test', () => {
    passer(9, 10);
    essayer(PASSAGE, () => viser(false));
    expect(g().battle!.preview).toMatchObject({ targetId: 'passant', cap: 'NE', cost: 2, dest: { x: 7, y: 8 }, path: [{ x: 5, y: 10 }, { x: 6, y: 9 }, { x: 7, y: 8 }, { x: 8, y: 7 }, { x: 9, y: 6 }] });
    expect(JSON.stringify(zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), null, null, []))).toContain('Cap : Nord-Est, 2 cases jusqu’à la cible');
    expect([hoverTargeting(g, lu(hero()), lu('passant')), etape()]).toEqual([expect.objectContaining({ kind: 'ok', path: g().battle!.preview && 'path' in g().battle!.preview! ? expect.arrayContaining([expect.objectContaining({ x: 9, y: 6 })]) : [] }), undefined]);
    cliquerSurLeCombattant(g, 'passant');
    expect([g().battle!.preview, etape()?.kind]).toEqual([null, 'testDeclenche']);
  });

  describe('un second véhicule, sa propre manœuvre au contact, sans code', () => {
    const froler = (allure: number): void => {
      lancer({ type: 'traineau-de-test', betes: [bete('b1', 'cheval-de-trait', 'joug-de-test')], station: 'nacelle-de-test', autres: [homme('passant', 9, 10)] });
      lance(allure);
      aLui(hero());
      for (const id of ['passant', hero()]) armer(lu(id));
      lesDesA(5, 20, () => { viser(true, 'frolement-de-test'); draineCascade(g); });
    };
    it('mène au contact, frappe, puis passe par-dessus la cible, qui ne bouge pas', () => {
      froler(8);
      expect([coups, course(), ou('passant')]).toEqual([[[hero(), 'passant']], [{ x: 13, y: 10 }, 'E', { allure: 8, avanceAuRound: 1 }], { x: 9, y: 10 }]);
    });
    it('la cible sous son arrivée se retrouve à la case libre la plus proche', () => {
      froler(4);
      const { x, y } = ou('passant');
      expect(course()).toEqual([{ x: 9, y: 10 }, 'E', { allure: 4, avanceAuRound: 1 }]);
      expect([Math.max(9 - x, x - 10, 10 - y, y - 11), chebyshev({ x, y }, { x: 9, y: 10 })]).toEqual([1, 1]);
    });
  });

  describe('Piétiner et écraser', () => {
    const PIETINER = 'pietiner-et-ecraser', TOUS = (): string[] => [hero(), 'v1', 'v2'];
    /** Le conducteur, à l'Agilité `agilite`, mène son véhicule sur le passant, qui esquive à `esquive` : leurs d100 à `des`. */
    const heurter = (agilite: number, esquive: number, { des = [12, 12], allure = 8, mise = {} as Mise, avant = (): void => undefined } = {}): void => {
      passer(9, 10, { allure, mise });
      lu('passant').characteristics = { ...lu('passant').characteristics, agilite: esquive };
      avant();
      coups = [];
      essayer(PIETINER, () => { lu(hero()).characteristics = { ...lu(hero()).characteristics, agilite: agilite - 10 }; viser(true, PIETINER); });
      lesDesA(5, des[0], () => g().jetLancer('cascade', etape()!.id));
      lesDesA(5, des[1], () => g().jetValider('cascade'));
    };
    const oppositions = () => g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'opposition' ? [entree] : []));
    const net = (): number[] => oppositions().map((o) => o.attaquant.dr - o.defenseur.dr);
    const degatsDuChoc = (): number[] => g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'coup' && entree.issue.attaquant === lu('char').label && 'chiffres' in entree ? [entree.chiffres!.degats!] : []));
    const chocHorsDR = (): number[] => degatsDuChoc().map((d) => d - net()[0]);
    const perdu = () => [!!lu('passant').loseNextMovement, !!lu('passant').loseNextAction];

    it.each<[string, number, number, number, () => string[], object]>([
      ['+6 : le choc, À Terre, les bêtes et tous ceux à bord', 100, 1, 12, () => ['char', ...BETES, ...TOUS()], { net: 6, aTerre: true }],
      ['+5 : le choc et ceux à bord, les bêtes non', 100, 10, 12, () => ['char', ...TOUS()], { net: 5 }],
      ['+3', 100, 30, 12, () => ['char', ...TOUS()], { net: 3 }],
      ['+2 : elle s’écarte, Mouvement et Action perdus', 100, 40, 12, TOUS, { net: 2, perdu: [true, true] }],
      ['+0, à DR égal, le conducteur l’emporte', 100, 60, 12, TOUS, { net: 0, perdu: [true, true] }],
      ['−0, à DR égal, l’esquive l’emporte : le Mouvement perdu, et la riposte', 70, 80, 52, TOUS, { net: 0, perdu: [true, false], riposte: true }],
      ['−2', 70, 100, 42, TOUS, { net: -2, perdu: [true, false], riposte: true }],
      ['−3 : le véhicule se renverse, nul ne frappe', 70, 100, 32, () => [], { net: -3, renverse: true }],
    ])('%s', (_nom, agilite, esquive, de, frappent, attendu) => {
      heurter(agilite, esquive, { des: [12, de] });
      jouerLeReste();
      const riposte = coups.some(([d]) => d === 'passant'), renverse = horsDUsage() && verse();
      expect([coups.map(([d]) => d).filter((d) => d !== 'passant'), { net: net()[0], aTerre: lu('passant').conditions.some((e) => e.id === 'a-terre'), perdu: perdu(), riposte, renverse }])
        .toEqual([frappent(), { aTerre: false, perdu: [false, false], riposte: false, renverse: false, ...attendu }]);
      expect(course()).toEqual(renverse ? [{ x: 7, y: 10 }, 'E', { allure: 0, avanceAuRound: 1 }] : [{ x: 13, y: 10 }, 'E', { allure: 8, avanceAuRound: 1 }]);
    });

    it('le Test manqué : tout droit, sans opposition ni frappe ; à −6 DR, il se renverse', () => {
      heurter(40, 1, { des: [60, 60] });
      expect([oppositions(), coups, ou().x, horsDUsage()]).toEqual([[], [], 7, false]);
      heurter(20, 1, { des: [95, 95] });
      jouerLeReste();
      expect([oppositions(), coups, horsDUsage()]).toEqual([[], [], true]);
    });

    it.each<[string, number, object]>([
      ['son Tour entier, au-delà de la cible', 8, { allure: 8 }],
      ['ce qu’un mur lui laisse', 5, { allure: 8, mise: { plus: { walls: MUR_EN(12) } } }],
      ['la moitié, arrondie en dessous', 3, { allure: 7, mise: { type: 'carriole-de-test' } }],
      ['celui que déclare un autre véhicule', 7, { allure: 8, mise: { type: 'tombereau-de-test' } }],
      ['sans multiplicateur de Taille contre plus petit', 8, { allure: 8, avant: () => { lu('passant').size = 'tresPetite'; } }],
      ['sans les faux', 8, { allure: 8, mise: { ameliorations: [] } }],
      ['les faux : Percutant', 10, { allure: 8, mise: { ameliorations: ['faux-de-roues'] } }],
    ])('le choc : %s', (_nom, degats, options) => {
      heurter(100, 20, options);
      expect(chocHorsDR()).toEqual([degats]);
    });
    it('les faux : +2 DR au jet gardé, qui heurte au lieu d’écarter ; rien à un Test manqué, à −6 DR juste', () => {
      const FAUX = { mise: { ameliorations: ['faux-de-roues'] } };
      heurter(100, 40, FAUX);
      expect([net(), coups[0]]).toEqual([[4], ['char', 'passant']]);
      heurter(40, 1, { des: [75, 75], ...FAUX });
      jouerLeReste();
      expect([oppositions(), coups, horsDUsage()]).toEqual([[], [], true]);
    });

    it('au cœur 5e, où Percutante n’est pas : les faux n’apportent que leurs DR', () => {
      banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
      const [nus, armes] = [[], ['faux-de-roues']].map((ameliorations) => {
        heurter(90, 20, { mise: { ameliorations } });
        return [net()[0], chocHorsDR()];
      });
      expect(armes).toEqual([(nus[0] as number) + 2, nus[1]]);
      expect(nus[1]).toEqual([8]);
    });

    it('qui ne peut se déplacer vaut 100, sans dé', () => {
      heurter(100, 90, { des: [12, 2], avant: () => { poserLEtat(lu('passant'), 'empetre', 1, cat()); } });
      expect([oppositions()[0].defenseur.roll, net(), coups[0]]).toEqual([100, [7], ['char', 'passant']]);
    });

    it('un véhicule sans choc n’a pas l’offre, et dit pourquoi', () => {
      passer(9, 10, { allure: 8, mise: { type: 'coche-de-test' } });
      const { refus } = availableAttacks(g().scene, lu(hero()), g().battle!, cat()).find((o) => o.id === PIETINER)!;
      expect(humanizeRefus(refus!, cat())).toBe('le véhicule n’a pas de choc : il ne peut pas piétiner');
      viser(true, PIETINER);
      expect([g().pendingCascade, coups, ou()]).toEqual([null, [], { x: 5, y: 10 }]);
    });

    describe('contre un héros, un conducteur que l’IA joue', () => {
      /** Le passant, du camp du cocher, se tient en (`x`, 10), le héros en (9, 10). */
      const mener = (esquive: number, { ameliorations = [] as string[], x = 30, avant = (): void => undefined } = {}): void => {
        lancer({ conducteur: 'cocher', allies: false, type: 'patache-de-test', ameliorations, betes: [...BETES.map((id) => bete(id)), homme('v1', 5, 10, 'banc-de-test')], autres: [homme('passant', x, 10)] });
        lance(8);
        lu(hero()).pos = { x: 9, y: 10 };
        for (const id of ['v1', hero()]) armer(lu(id));
        lu('cocher').characteristics = { ...lu('cocher').characteristics, agilite: 90 };
        lu(hero()).characteristics = { ...lu(hero()).characteristics, agilite: esquive };
        ordonner([hero(), 'cocher', 'v1']);
        avant();
        lesDesA(5, 12, () => { jouerLeTourDeLIA(banc, hero(), 'cocher'); });
      };
      const dansLaFenetre = (): string => JSON.stringify(zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), null, null, [])['fenetre.corps']);
      const esquiver = (d100: number): void => lesDesA(5, d100, () => g().jetLancer('cascade', etape()!.id));
      const recharger = (): void => {
        const relu = ouvrirLeBanc({ catalogue: cat() });
        chargerSurLeBanc(relu, sauverLeBanc(banc));
        banc = relu;
      };

      it('l’opposition se joue au siège du héros : son DR propre n’est pas le DR net, que lit le choc', () => {
        mener(20);
        esquiver(12);
        lesDesA(5, 12, () => g().jetValider('cascade'));
        jouerLeReste();
        expect([degatsDuChoc(), coups]).toEqual([[8 + 3], [['char', hero()], ['v1', hero()], ['cocher', hero()]]]);
      });

      it('les faux se lisent dans la fenêtre, au jet du conducteur', () => {
        mener(20, { ameliorations: ['faux-de-roues'] });
        esquiver(12);
        expect(dansLaFenetre()).toMatch(/Faux de roues.{0,80}\+2/);
        mener(20);
        esquiver(12);
        expect(dansLaFenetre()).not.toContain('Faux de roues');
      });

      it('qui ne peut se déplacer vaut 100, et ne se relance pas', () => {
        mener(80, { avant: () => { poserLEtat(lu(hero()), 'empetre', 1, cat()); } });
        esquiver(12);
        const { result } = etape()!;
        expect(result).toMatchObject({ roll: 100, success: false });
        const fermes = fermeturesDuFlux(g(), 'cascade');
        expect([fermes.relancer, fermes.pactiser, fermes.inverser]).toEqual(['jetImpose', 'jetImpose', 'jetImpose']);
        g().jetRelancer('cascade', etape()!.id);
        expect(etape()!.result).toEqual(result);
      });

      it('relue d’une sauvegarde avant l’opposition, puis avant la fin de la course, la manœuvre se joue à l’identique', () => {
        const piloter = (couper: () => void): unknown => {
          mener(70);
          expect(etape()!.kind).toBe('testDeclenche');
          couper();
          coups = [];
          esquiver(12);
          lesDesA(5, 12, () => g().jetValider('cascade'));
          jouerLeReste('corpsAFrapper');
          expect(lu('char').conduite!.parcouru).toBe(2);
          couper();
          choisir('v1');
          jouerLeReste();
          return [coups.map((c) => c.map((id) => (id === hero() ? 'heros' : id))), course(), g().pendingCascade];
        };
        const suivie = piloter(() => undefined);
        expect(suivie).toEqual([[['v1', 'heros'], ['cocher', 'heros'], ['heros', 'v1']], [{ x: 13, y: 10 }, 'E', { allure: 8, avanceAuRound: 1 }], null]);
        expect(piloter(recharger)).toEqual(suivie);
      });

      it('son estimation compte le choc, et croît quand la cible esquive mal ou ne peut se déplacer', () => {
        mener(70);
        const def = entreeDe('maneuvers', PIETINER, cat())!;
        const estime = (agilite: number, sansChoc = false): number => {
          const cible = { ...lu(hero()), characteristics: { ...lu(hero()).characteristics, agilite } };
          const choc = sansChoc ? undefined : armeDeChoc(g(), lu('char'), lu(hero()), cat());
          return valeurDeLaManoeuvre(def, lu('cocher'), [cible], { refEnemy: cible, horizon: HORIZON_DE_BENEFICE, catalogue: cat(), combatants: g().battle!.combatants, elan: 0, choc });
        };
        const vif = estime(60), lent = estime(20);
        expect([estime(20, true) < lent, vif < lent]).toEqual([true, true]);
        poserLEtat(lu(hero()), 'empetre', 1, cat());
        expect(estime(60)).toBeGreaterThan(vif);
      });

      it('un allié sur la route : l’IA ne piétine pas', () => {
        mener(20, { x: 7 });
        jouerLeReste();
        expect([jouees().includes(PIETINER), lu('passant').wounds.current]).toEqual([false, 40]);
        mener(20);
        expect(jouees()).toEqual([PIETINER]);
      });
    });
  });

  describe('un conducteur que l’IA joue', () => {
    const mener = (x: number, y: number, gens: string[], avant = (): void => undefined, jusquAuBout = true): void => {
      lancer({ conducteur: 'cocher', allies: false, type: 'coche-de-test', betes: [...BETES.map((id) => bete(id)), ...gens.map((id) => homme(id, 5, 10, 'banc-de-test'))], autres: [homme('passant', 8, 9)] });
      lance(4);
      lu(hero()).pos = { x, y };
      for (const id of [...gens, hero()]) armer(lu(id));
      ordonner([hero(), 'cocher', ...gens]);
      avant();
      lesDesA(5, 2, () => { jouerLeTourDeLIA(banc, hero(), 'cocher'); });
      if (jusquAuBout) jouerLeReste();
    };
    it('mène ses gens au flanc d’un adversaire de sa route', () => {
      mener(8, 12, ['v1']);
      expect([jouees(), coups[0], course()]).toEqual([[PASSAGE], ['v1', hero()], [{ x: 9, y: 10 }, 'E', { allure: 4, avanceAuRound: 1 }]]);
    });
    it('la cible, plus vive que le conducteur, choisit la bête, la coque en marche ou l’un des gens qu’elle frappe', () => {
      mener(8, 12, ['v1', 'v2'], () => { lu(hero()).initiative = 90; }, false);
      jouerLeReste('corpsAFrapper');
      expect([coups, options().sort(), course()]).toEqual([[['v1', hero()], ['v2', hero()]], [...BETES, 'char', 'cocher', 'v1', 'v2'].sort(), [{ x: 6, y: 10 }, 'E', { allure: 4, avanceAuRound: 1, parcouru: 1 }]]);
      choisir('b2');
      jouerLeReste();
      expect([coups[2], course()[0]]).toEqual([[hero(), 'b2'], { x: 9, y: 10 }]);
    });
    it.each([['hors de sa route, devant un allié', 2, 6, ['v1']], ['sans personne à bord pour frapper', 8, 12, []], ['quand l’Action des siens est déjà prise', 8, 12, ['v1'], () => { lu('v1').loseNextAction = { kind: 'manoeuvre', id: PASSAGE, cause: 'prise' }; }]] as [string, number, number, string[], (() => void)?][])('%s : elle tient le cap', (_nom, x, y, gens, avant) => {
      mener(x, y, gens, avant);
      expect([jouees(), course()]).toEqual([['tenir-le-cap'], [{ x: 9, y: 10 }, 'E', { allure: 4, avanceAuRound: 1 }]]);
    });
  });
});

describe('la Manœuvrabilité que déclare un véhicule', () => {
  it('se lit à sa racine, exigée du seul navire', () => {
    const refus = (id: string) => {
      const { manoeuvre: _sans, ...fiche } = vehiculesJson.find((v) => v.id === id)!;
      return parserSousCatalogue(vehiculesSchema, [fiche], cat()).error?.issues.map((i) => i.message).filter((m) => m.includes('Manœuvrabilité')) ?? [];
    };
    expect([refus('cogue'), refus('charrette')]).toEqual([['cogue : navire sans Manœuvrabilité'], []]);
  });
});

const TRAINEAU_ATTELE: Mise = { type: 'traineau-de-test', betes: [bete('b1', 'cheval-de-trait', 'joug-de-test')], station: 'nacelle-de-test' };
/** Lancée à `allure`, la main au conducteur. */
function rouler(allure: number, mise: Mise = {}): void {
  lancer(mise);
  if (allure) lance(allure);
  aLui(hero());
}
/** Les corps `ids` tués du même coup, leur mort constatée ; le héros accepte son sort. */
function tuer(...ids: string[]): void {
  for (const id of ids) jouerDesOps(g, banc.setState, lu(id), [{ op: 'kill' }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: cat() });
  essayer('', () => checkBattleOver(g, banc.setState));
  if (g().pendingFateSave) g().fenetreChoisir('destin', 'issue', 'accepter');
}
/** Joue ce qui reste à la porte, chaque d10 à 5, chaque d100 à `d100` ; rend chaque épreuve : qui la passe, sa Difficulté. */
function subir(d100 = 95): [string, string | undefined][][] {
  const epreuves = new Map<string, [string, string | undefined][]>();
  for (let i = 0; i < 40 && etape(); i++) {
    const e = etape()!;
    if (e.kind === 'testDeclencheEnBande') epreuves.set(e.id, e.participants!.map((p) => [p.id, p.difficulty]));
    lesDesA(5, d100, () => avanceEtapeCascade(g));
  }
  return [...epreuves.values()];
}
/** Ce que chacun de `ids` a perdu, et s'il est À Terre. */
const etats = (ids: string[], avant: Record<string, number>) => ids.map((id) => [avant[id] - lu(id).wounds.current, lu(id).conditions.some((e) => e.id === 'a-terre')]);
const blessures = (): Record<string, number> => Object.fromEntries(g().battle!.combatants.map((c) => [c.id, c.wounds.current]));
const horsDUsage = (): boolean => lu('char').conditions.some((e) => e.id === 'vehicule-hors-d-usage');
/** La coque porte l'État que pose le renversement, et lui seul. SWC 05 l.95, l.174 */
const verse = (): boolean => lu('char').conditions.some((e) => e.id === 'vehicule-renverse');
const abord = (): string[] => [hero(), ...BETES];
/** `ids`, chacun à la même Difficulté. */
const tousA = (difficulte: string, ids = abord()) => [ids.map((id) => [id, difficulte])];

describe('un véhicule renversé', () => {
  it.each([[60, { x: 9, y: 10 }, false], [70, { x: 5, y: 10 }, true]])('manœuvre manquée au dé %i (−5, −6 DR)', (d100, arrivee, renverse) => {
    rouler(4);
    const avant = blessures();
    essayer('manoeuvre-complexe');
    jeter(d100);
    const lieux = () => g().pendingCascade?.participants.filter((p) => p.label === 'Localisation touchée').map((p) => p.actorId) ?? [];
    expect(lieux(), 'une Localisation tirée par gens et bêtes').toEqual(renverse ? abord() : []);
    expect(subir()).toEqual(renverse ? tousA('tresDifficile') : []);
    expect([ou(), lu('char').conduite!.allure, horsDUsage(), verse()]).toEqual([arrivee, renverse ? 0 : 4, renverse, renverse]);
    expect(etats(abord(), avant), '2d10 à 10, moins le Bonus d’Endurance, 3 et 4').toEqual(renverse ? [[7, true], ...BETES.map(() => [6, true])] : abord().map(() => [0, false]));
  });

  it.each([[50, false], [60, true]])('manœuvre réussie au dé %i, que l’allure et le véhicule tirent à −5 ou −6 DR', (d100, renverse) => {
    rouler(18);
    essayer('manoeuvre-rapide');
    jeter(d100);
    expect([subir(), horsDUsage(), lu('char').conduite!.allure > 0]).toEqual([renverse ? tousA('tresDifficile') : [], renverse, !renverse]);
  });

  it('hors d’usage, il ne se conduit plus : chaque manœuvre le dit, et rien ne le relance', () => {
    rouler(4);
    essayer('manoeuvre-complexe');
    jeter(70);
    subir(1);
    roundSuivant();
    aLui(hero());
    const offres = projeter(g(), 0, 0, { autres: 0, offres: 200, cibles: 0, gestes: 0, entites: 0 }).combat!.offres!.liste.filter((o) => o.id.startsWith('manoeuvre-sur-soi'));
    expect([...new Set(offres.flatMap((o) => o.candidats!.map((k) => [k.nom, k.refus && humanizeRefus(k.refus, cat())].join(' : '))))].sort()).toEqual(
      ['Manœuvre complexe', 'Manœuvre rapide', 'Manœuvre simple', 'Tenir le cap', 'Tirer sur les rênes'].map((nom) => `${nom} : le véhicule est hors d’usage : il ne roule plus sans réparation`));
    g().manoeuvrerSurSoi('manoeuvre-simple');
    expect([g().pendingCascade, ou(), lu('char').conduite!.allure]).toEqual([null, { x: 5, y: 10 }, 0]);
  });

  it('qui tombe sous les Dégâts ne passe pas l’épreuve', () => {
    rouler(4);
    essayer('manoeuvre-complexe');
    jeter(70);
    tomber('b1');
    expect(subir()).toEqual(tousA('tresDifficile', [hero(), 'b2', 'b3', 'b4']));
  });
});

describe('la mort d’une bête d’attelage', () => {
  const VIFS = ['b2', 'b3', 'b4'];
  it.each([
    [10, '+3', null, 0, 0, false], [20, '+2', 'intermediaire', 0, 0, false], [40, '+0', 'intermediaire', 0, 0, false],
    [41, '−0', 'complexe', 2, 1, false], [60, '−2', 'complexe', 2, 1, false], [70, '−3', 'tresDifficile', 7, 6, true],
  ])('au dé %i, %s DR, au trot', (d100, _dr, difficulte, heros, betes, renverse) => {
    rouler(8);
    const avant = blessures();
    tuer('b1');
    expect([etape()!.actorId, etape()!.difficulty, etape()!.modsDR, 'target' in etape()! && (etape() as { target?: number }).target], 'Conduite +0, sans l’allure').toEqual([hero(), 'intermediaire', undefined, 40]);
    jeter(d100);
    const siens = [hero(), ...VIFS];
    expect(subir()).toEqual(difficulte ? tousA(difficulte, siens) : []);
    expect(etats(siens, avant)).toEqual([[heros, !!difficulte], ...VIFS.map(() => [betes, !!difficulte])]);
    expect([ou(), lu('char').conduite!.allure, horsDUsage(), verse()]).toEqual([{ x: 5, y: 10 }, 0, renverse, renverse]);
  });

  it('deux bêtes tuées du même coup : un seul Test', () => {
    rouler(8);
    tuer('b1', 'b2');
    expect(g().pendingCascade!.participants.length).toBe(1);
    jeter(10);
    expect(g().pendingCascade).toBeNull();
  });

  it('à l’arrêt, aucun Test', () => {
    rouler(0);
    tuer('b1');
    expect([g().pendingCascade, horsDUsage()]).toEqual([null, false]);
  });

  it('sans conducteur en état, il se renverse', () => {
    rouler(8);
    tomber(hero());
    tuer('b1');
    expect([subir(), horsDUsage()]).toEqual([tousA('tresDifficile', VIFS), true]);
  });

  it('relue d’une sauvegarde au Test ou au milieu des dés, la suite ne se joue qu’une fois', () => {
    const jouer = (relire: number[]) => {
      banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
      rouler(8);
      const avant = blessures();
      tuer('b1');
      const relu = (rang: number): void => {
        if (!relire.includes(rang)) return;
        const b = ouvrirLeBanc({ catalogue: cat() });
        chargerSurLeBanc(b, sauverLeBanc(banc));
        banc = b;
      };
      relu(0);
      jeter(70);
      relu(1);
      for (let i = 0; i < 3; i++) lesDesA(5, 95, () => avanceEtapeCascade(g));
      relu(2);
      return [subir(), etats([hero(), ...VIFS], avant), horsDUsage()];
    };
    const tenue = () => [tousA('tresDifficile', [hero(), ...VIFS]), [[7, true], ...VIFS.map(() => [6, true])], true];
    for (const relire of [[], [0], [1], [2], [0, 1, 2]]) expect(jouer(relire), relire.join()).toEqual(tenue());
  });
});

describe('une roue brisée', () => {
  const briser = (type: string, allure: number) => {
    rouler(allure, { type, betes: type === 'charrette' ? [bete('b1')] : BETES.map((id) => bete(id)) });
    const avant = blessures();
    ouvrirLesCritiques(g, banc.setState, { coqueId: 'char', file: [{ id: 'roues' }] });
    const epreuves = subir();
    return [epreuves.flat().map(([id, difficulte]) => [id, difficulte]), etats([hero(), 'b1'], avant), horsDUsage(), verse()];
  };
  it('en marche : le véhicule se renverse, gens et bêtes', () => {
    expect(briser('charrette', 4)).toEqual([tousA('tresDifficile', [hero(), 'b1'])[0], [[7, true], [6, true]], true, true]);
    expect(briser('diligence', 4)).toEqual([tousA('tresDifficile')[0], [[7, true], [6, true]], true, true]);
  });
  it('à l’arrêt : la rangée du livre, le cheval indemne, le véhicule debout', () => {
    const [, [[heros], cheval], hs, renverse] = briser('charrette', 0) as [unknown, [[number, boolean], [number, boolean]], boolean, boolean];
    expect([heros > 0, cheval, hs, renverse]).toEqual([true, [0, false], true, false]);
    expect(briser('diligence', 0)).toEqual([[], [[0, false], [0, false]], true, false]);
  });
});

describe('un second véhicule, son propre problème et son propre attelage, sans code', () => {
  it('sa bête morte lui fait subir sa rangée ; à l’arrêt, rien', () => {
    for (const [allure, perdu] of [[8, 4], [0, 0]]) {
      rouler(allure, TRAINEAU_ATTELE);
      const avant = blessures();
      tuer('b1');
      expect([subir(), etats([hero()], avant), horsDUsage()]).toEqual([[], [[perdu, false]], false]);
    }
  });

  it('une rangée sans fourchette se nomme et ne se tire pas', () => {
    expect(tableDesProblemes(cat()).get('problemes-vehicule')!.rows.map((r) => r.id)).toEqual(['incontrolable', 'endommage', 'casse', 'accident']);
  });

  it.each([[4, 85, 1, 5], [8, 85, 5, 8], [8, 60, 0, 0]])('un problème tiré à l’allure %i, au dé %i', (allure, d100, heros, coque) => {
    rouler(allure, TRAINEAU_ATTELE);
    const avant = blessures();
    lesDesA(5, d100, () => { g().manoeuvrerSurSoi('caprice-de-test'); });
    expect(etape()!.kind).toBe('problemeDeVehicule');
    subir(d100);
    expect([etats([hero(), 'b1'], avant), horsDUsage(), avant.char - lu('char').wounds.current > 0]).toEqual([[[heros, false], [0, false]], coque > 0, coque > 0]);
  });
});

/** Le véhicule d'en face, qu'un second héros frappe pendant que le premier le mène. */
const FRAPPEE: Mise = { allies: false, frappeur: true };
interface Coup { d100: number; degats?: number; lieu?: string }
/** Le frappeur, au contact, frappe la coque de son tour : son d100 à `d100`, à la `lieu` visée ; la main revient au conducteur. */
function frapper({ d100, degats = 6, lieu }: Coup): void {
  const f = lu('frappeur');
  f.pos = { ...lu('char').pos!, x: lu('char').pos!.x - 1 };
  f.weapons = [{ ...MELEE, uid: 'masse', hand: 'main', damage: { plusBF: false, flat: degats } }];
  aLui('frappeur');
  cliquerSurLeCombattant(g, 'char', { confirm: true });
  if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', 'char');
  if (lieu) g().jetRegler('cascade', 'localisation', lieu, idDeLAttaque(g()));
  lesDesA(5, d100, () => { lancerLAttaque(g()); g().jetValider('cascade'); });
}
/** Le conducteur jette à 40, avant la Difficulté. */
const formerLeConducteur = (): void => essayer('', () => undefined);
const portes = (): (string | number | undefined)[][] => lu('char').conditions.map((e) => [e.id, e.roundsLeft]);

const allure = (): number => lu('char').conduite?.allure ?? 0;

describe('un véhicule brisé en marche', () => {
  it.each<[string, Coup, number, number, boolean]>([
    ['un coup critique non visé', { d100: 11 }, 50, 4, true],
    ['un coup ordinaire qui l’amène à 0 Blessure', { d100: 12, degats: 60 }, 20, 4, true],
    ['les deux du même coup', { d100: 11, degats: 60 }, 20, 4, true],
    ['un coup ordinaire', { d100: 12 }, 50, 4, false],
    ['un coup ordinaire à qui est déjà à 0 Blessure', { d100: 12, degats: 60 }, 0, 4, false],
    ['à l’arrêt, un coup critique qui l’amène à 0 Blessure', { d100: 11, degats: 60 }, 20, 0, false],
  ])('%s', (_nom, coup, blessures, a, eprouve) => {
    rouler(a, FRAPPEE);
    formerLeConducteur();
    lu('char').wounds = { ...lu('char').wounds, current: blessures };
    frapper(coup);
    const e = etape();
    expect([e?.kind, e?.actorId, e?.difficulty]).toEqual(eprouve ? ['testDeclenche', hero(), 'difficile'] : [undefined, undefined, undefined]);
    if (eprouve) jeter(1);
    expect([g().pendingCascade, allure(), ou(), portes()], 'un seul Test ; réussi, rien').toEqual([null, a, { x: 5, y: 10 }, []]);
    expect([lu('char').outOfRencontre ?? false, lu('char').dead ?? false], 'à 0 Blessure, elle reste en jeu').toEqual([false, false]);
  });

  it.each<[string, number, number, unknown[]]>([
    ['−5 DR : tout droit, l’avance du Round prise', 50, 50, [{ x: 9, y: 10 }, 4, false, undefined]],
    ['−6 DR : renversé', 60, 50, [{ x: 5, y: 10 }, 0, true, 'vehicule-hors-d-usage']],
    ['à 0 Blessure, −5 DR : un Problème se tire, ici Incontrôlable au dé 50, elle n’avance pas', 50, 0, [{ x: 5, y: 10 }, 4, false, 'vehicule-incontrolable']],
    ['à 0 Blessure, −6 DR : renversé', 60, 0, [{ x: 5, y: 10 }, 0, true, 'vehicule-hors-d-usage']],
  ])('manqué, %s', (_nom, d100, blessures, issue) => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    lu('char').wounds = { ...lu('char').wounds, current: blessures || 20 };
    frapper({ d100: 11, degats: blessures ? 6 : 60 });
    jeter(d100);
    subir();
    expect([ou(), allure(), horsDUsage(), portes()[0]?.[0]]).toEqual(issue);
  });

  it('un second véhicule y répond par ses Problèmes à lui : il patine un Round, puis glisse', () => {
    rouler(4, { ...TRAINEAU_ATTELE, ...FRAPPEE });
    frapper({ d100: 11 });
    subir();
    expect([portes(), allure()]).toEqual([[['patine-de-test', 1]], 4]);
    const avant = blessures()[hero()];
    franchirLeRound(banc, [hero()]);
    subir();
    expect([portes(), avant - lu(hero()).wounds.current]).toEqual([[], 4]);
  });

  it('la roue brisée l’a déjà renversé : aucun Test', () => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    frapper({ d100: 11, lieu: 'roues' });
    const genres = new Set<string | undefined>();
    for (let i = 0; i < 40 && etape(); i++) { genres.add(etape()!.kind); lesDesA(5, 95, () => avanceEtapeCascade(g)); }
    expect([horsDUsage(), allure(), genres.has('testDeclenche'), genres.has('testDeclencheEnBande')]).toEqual([true, 0, false, true]);
  });

  it('le siège touché d’abord, les effets du Critique ; puis le Test, une fois', () => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    frapper({ d100: 11, lieu: 'chargement' });
    const genres: (string | undefined)[] = [];
    for (let i = 0; i < 40 && etape(); i++) { genres.push(etape()!.kind); lesDesA(5, 1, () => avanceEtapeCascade(g)); }
    expect(genres.filter((k) => k === 'testDeclenche')).toHaveLength(1);
    expect(genres[genres.length - 1]).toBe('testDeclenche');
  });
});

/** La voiture du combat, possession du héros, qui porte `plus`. */
const posseder = (plus: object = {}): void =>
  banc.setState({ possessions: [{ uid: 'char', ownerId: hero(), nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [], ...plus }] as never });

describe('après le combat, la voiture possédée (EDOC 07 l.343)', () => {
  it('garde le Critique qui l’arrête et ses Blessures', () => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    posseder();
    frapper({ d100: 11, lieu: 'roues' });
    draineCascade(g);
    const { critEntriesSuffered, wounds } = lu('char');
    for (const c of g().battle!.combatants) if (c.kind === 'ennemi' && c.id !== 'char') c.dead = true;
    checkBattleOver(g, banc.setState);
    draineCascade(g);
    g().fenetreFermer('victoire');
    draineCascade(g);
    expect([g().battle, critEntriesSuffered?.length]).toEqual([null, 1]);
    expect(g().possessions[0]).toMatchObject({ criticals: critEntriesSuffered, wounds: { current: wounds.current }, conditions: expect.arrayContaining([expect.objectContaining({ id: 'vehicule-hors-d-usage' })]) });
  });
});

describe('un coup au chargement (EDOC 07 l.347)', () => {
  const LOT = { uid: 'lot', cargoId: 'charbon', enc: 20, basePriceGold: 1 };
  /** La voiture possédée, qui porte `plus`, frappée au chargement ; le dé de ce qui est touché tombe à `rang`, à sa dernière face au-delà.
   *  Rend les Dégâts du coup et les faces du dé. */
  function toucher(plus: object, rang: number): { degats: number; faces: number } {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    mettreLeMJ(banc);
    posseder(plus);
    frapper({ d100: 11, lieu: 'chargement' });
    const coups = g().battle!.log.flatMap(({ entree: e }) => (e.sorte === 'coup' && 'chiffres' in e ? [e.chiffres.degats ?? 0] : []));
    let faces = 0;
    for (let i = 0; i < 40 && etape() && etape()!.kind !== 'testDeclenche'; i++) {
      if (etape()!.kind === 'deDuCritiqueDeNavire') faces = garanti(etape()!.de, 'de', 'dé de l’occupant').spec.sides;
      avanceEtapeCascade(g, (e) => (e.kind === 'deDuCritiqueDeNavire' ? rang : undefined));
    }
    return { degats: coups[coups.length - 1], faces };
  }
  const corde = () => garanti(itemFromTrappingById('corde', idsDeTest), 'corde', 'objet');
  const chargement = () => { const { cargo, items } = g().possessions[0]; return { enc: cargo?.[0]?.enc, objets: items }; };

  it('le dé compte chaque occupant et chaque élément chargé', () => {
    const { faces } = toucher({ cargo: [LOT] }, 1);
    expect(toucher({ cargo: [LOT, { ...LOT, uid: 'autre' }], items: [corde()] }, 1).faces).toBe(faces + 2);
  });

  it('un lot perd la moitié des Dégâts du coup, en Encombrement ; les occupants n’ont rien', () => {
    const { degats } = toucher({ cargo: [LOT] }, 99);
    expect(degats).toBeGreaterThan(1);
    expect(chargement().enc).toBe(20 - Math.floor(degats / 2));
    expect(g().battle!.combatants.filter((c) => c.id !== 'char' && c.wounds.current < c.wounds.max).map((c) => c.id)).toEqual([]);
  });

  it('une charrette qui verse en marche perd sa cargaison ; la diligence garde la sienne (l.343)', () => {
    for (const [type, betes, reste] of [['charrette', ['b1'], []], ['diligence', BETES, [LOT]]] as const) {
      rouler(2, { type, betes: betes.map((id) => bete(id)) });
      posseder({ vehicleId: type, cargo: [LOT] });
      ouvrirLesCritiques(g, banc.setState, { coqueId: 'char', file: [{ id: 'roues' }] });
      draineCascade(g);
      expect([type, g().possessions[0].cargo]).toEqual([type, reste]);
    }
  });

  it('un Projectile magique transmet ses Dégâts comme une arme', () => {
    rouler(4, FRAPPEE);
    formerLeConducteur();
    posseder({ cargo: [LOT] });
    const sort = garanti(findSpellById('carreau'), 'carreau', 'sort');
    const mres = evaluateMissile(lu('frappeur'), lu('char'), sort, { cast: true, roll: 21, target: 90, sl: drFixe(4), isCritical: false, isFumble: false });
    const touche = { casterId: 'frappeur', de: 'frappeur', targetId: 'char', spell: sort, mres, margeSurLeNi: 0, zoneTalentMod: 0, critWound: true, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0 };
    ouvrirLesCritiques(g, banc.setState, { coqueId: 'char', file: [{ id: 'chargement' }], coup: { ctx: { coup: { mode: 'projectile', touche } }, lieu: 'corps', origine: 'coup' } } as never);
    for (let i = 0; i < 40 && etape() && etape()!.kind !== 'testDeclenche'; i++) avanceEtapeCascade(g, (e) => (e.kind === 'deDuCritiqueDeNavire' ? 99 : undefined));
    expect(mres.damage).toBeGreaterThan(1);
    expect(chargement().enc).toBe(20 - Math.floor(mres.damage! / 2));
  });

  it('un objet s’use d’un Dégât ; un occupant touché, le chargement n’a rien', () => {
    toucher({ items: [corde()] }, 99);
    expect(chargement().objets).toMatchObject([{ trappingId: 'corde', damageTaken: 1 }]);
    toucher({ cargo: [LOT] }, 1);
    expect(chargement().enc).toBe(20);
  });
});

describe('le harnais rompu', () => {
  it('−4 DR à la Conduite du conducteur dès le Test suivant, dit avant le jet, reprise comprise', () => {
    const lignes = () => etape()?.modsDR?.map((l) => [l.label, l.dr]);
    rouler(4, FRAPPEE);
    formerLeConducteur();
    frapper({ d100: 11, lieu: 'harnachement' });
    expect([etape()!.kind, lignes()]).toEqual(['testDeclenche', [['Critique de véhicule', -4], ['Diligence', -2]]]);
    jeter(1);
    expect([allure(), portes(), ou()], '+2 DR, moins 4 : tout droit, et rien d’autre').toEqual([4, [], { x: 9, y: 10 }]);
    aLui(hero());
    probleme('incontrolable', 5);
    aLui(hero());
    g().seRemettre(hero(), 'vehicule-incontrolable', 'char');
    expect([etape()!.kind, lignes()], 'à la reprise').toEqual(['liberation', [['Critique de véhicule', -4]]]);
    jeter(1);
    expect(portes()).toEqual([]);
    tuer('b1');
    expect(lignes(), 'au Test de la bête morte').toEqual([['Critique de véhicule', -4]]);
  });
});

/** Le véhicule à `a`, incontrôlable pour `rounds` Rounds. */
function emporter(a: number, rounds: number, mise: Mise = {}): void {
  rouler(a, mise);
  formerLeConducteur();
  probleme('incontrolable', rounds);
}
/** L'op `subirUnProbleme` du catalogue, jouée par le geste d'une fixture que porte le conducteur. */
function probleme(id: string, d10: number): void {
  lu(hero()).traits = [...(lu(hero()).traits ?? []), { id: 'sort-de-test' }];
  lesDesA(d10, 95, () => { g().manoeuvrerSurSoi(`${id}-de-test`); while (etape()) avanceEtapeCascade(g); });
}
const refusDits = () => [...new Set(projeter(g(), 0, 0, { autres: 0, offres: 200, cibles: 0, gestes: 0, entites: 0 }).combat!.offres!.liste.filter((o) => o.id.startsWith('manoeuvre-sur-soi')).flatMap((o) => o.candidats!.flatMap((k) => (k.refus ? [humanizeRefus(k.refus, cat())] : []))))];
const secours = () => offresDeLActif({
  scene: g().scene, active: lu(g().battle!.order[g().battle!.turn]), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g(), catalogue: cat(),
}).filter((o) => o.args.afflictionId === 'vehicule-incontrolable').map((o) => [o.args.crewId, o.gate.ok]);

describe('un véhicule incontrôlable', () => {
  it('les manœuvres se ferment et le disent ; il va tout droit, puis au pas l’échéance l’endommage', () => {
    emporter(4, 3);
    expect(portes()).toEqual([['vehicule-incontrolable', 3]]);
    aLui(hero());
    expect(refusDits()).toEqual(['Véhicule incontrôlable : le véhicule n’obéit plus à qui le conduit']);
    g().manoeuvrerSurSoi('manoeuvre-simple');
    expect([ou(), g().battle!.acted, etape()]).toEqual([{ x: 5, y: 10 }, false, undefined]);
    roundSuivant();
    expect([ou(), portes()]).toEqual([{ x: 9, y: 10 }, [['vehicule-incontrolable', 2]]]);
    roundSuivant();
    roundSuivant();
    expect([ou(), portes(), allure()]).toEqual([{ x: 17, y: 10 }, [['vehicule-endommage', undefined]], 4]);
  });

  it('plus vite que le pas, l’échéance est un Accident : 2d10 Blessures à chacun, le véhicule brisé et arrêté', () => {
    emporter(8, 1);
    const avant = blessures();
    franchirLeRound(banc, [hero()]);
    subir();
    lancerLeRoundDu(banc);
    expect([ou(), portes().map(([id]) => id), allure(), g().battle!.round]).toEqual([{ x: 13, y: 10 }, ['vehicule-hors-d-usage'], 0, 2]);
    expect(etats([hero()], avant), '2d10 à 10, moins le Bonus d’Endurance 5').toEqual([[5, false]]);
  });

  it('le conducteur le reprend à Conduite +0 ; manqué, il file toujours', () => {
    emporter(8, 5);
    aLui(hero());
    expect(secours()).toEqual([[hero(), true]]);
    g().seRemettre(hero(), 'vehicule-incontrolable', 'char');
    expect([etape()!.kind, etape()!.actorId, etape()!.difficulty]).toEqual(['liberation', hero(), 'intermediaire']);
    jeter(41);
    expect([portes(), g().battle!.acted]).toEqual([[['vehicule-incontrolable', 5]], true]);
    aLui(hero());
    g().seRemettre(hero(), 'vehicule-incontrolable', 'char');
    jeter(40);
    expect([portes(), allure()]).toEqual([[], 8]);
    aLui(hero());
    expect(refusDits()).toEqual([]);
  });

  it.each([[4, ['vehicule-endommage']], [8, ['vehicule-hors-d-usage']]])('à l’allure %i, un obstacle qui l’arrête vaut l’échéance', (a, etat) => {
    emporter(a, 9, { autres: [homme('passant', 8, 10)] });
    franchirLeRound(banc, [hero()]);
    expect([etape()?.kind, g().battle!.round], 'les dés de l’Accident tombent avant la fin du Round').toEqual(a > 4 ? ['operationsDe', 1] : ['round', 2]);
    subir();
    expect([portes().map(([id]) => id), allure(), g().battle!.round]).toEqual([etat, 0, 2]);
  });

  it('conducteur tué en marche : qui prend sa place le reprend, nul autre à bord', () => {
    rouler(4, { autres: [], frappeur: true });
    const f = lu('frappeur');
    lesDesA(5, 95, () => tuer(hero()));
    subir();
    expect(portes()).toEqual([['vehicule-incontrolable', 5]]);
    f.pos = { ...lu('char').pos!, x: 4 };
    aLui('frappeur');
    expect(secours(), 'à terre, il n’y peut rien').toEqual([]);
    g().prendreLaStation('char', 'conduite');
    expect(lu('frappeur').station).toBe('conduite');
    expect(testOuvert(g())?.sujet.skill?.id, 'il y saute en marche').toBe('athletisme');
    lesDesA(5, 1, () => { g().jetLancer('cascade', idDuTest(g())); g().jetValider('cascade'); });
    banc.abandonner();
    aLui('frappeur');
    expect(secours()).toEqual([['frappeur', true]]);
    lu('frappeur').skills = [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 10 }];
    g().seRemettre('frappeur', 'vehicule-incontrolable', 'char');
    jeter(5);
    expect([portes(), allure()]).toEqual([[], 4]);
  });

  it('à l’écran du conducteur, ce qu’il en reste, et qui le reprend comment', () => {
    emporter(4, 3);
    aLui(hero());
    const zones = zonesDeLEcran(g(), projeter(g(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(g()), null, null, []);
    const actif = zones['combat.actif'].flatMap((e) => (e.type === 'entite' ? e.elements : []));
    expect(actif.find((e) => e.id === 'vehicule/etat/vehicule-incontrolable')).toMatchObject({ libelle: 'Véhicule incontrôlable', detail: `Encore 3 Rounds. ${entreeDe('etats', 'vehicule-incontrolable', cat())!.recover!.stake}` });
  });

  it('conducteur assommé en marche : incontrôlable de même', () => {
    rouler(4);
    lesDesA(6, 95, () => { tomber(hero()); essayer('', () => checkBattleOver(g, banc.setState)); });
    subir();
    expect(portes().map(([id]) => id)).toEqual(['vehicule-incontrolable']);
  });

  it('conducteur tué à l’arrêt : rien', () => {
    rouler(0);
    tuer(hero());
    expect([portes(), etape()]).toEqual([[], undefined]);
  });

  it('un voyageur à bord n’a pas les rênes : il ne le reprend pas', () => {
    emporter(4, 5, { type: 'patache-de-test', betes: [...BETES.map((id) => bete(id)), homme('v1', 5, 10, 'banc-de-test')] });
    aLui('v1');
    expect(secours()).toEqual([]);
    g().seRemettre('v1', 'vehicule-incontrolable', 'char');
    expect([etape(), g().battle!.acted]).toEqual([undefined, false]);
  });

  it('l’IA le reprend avant tout autre geste', () => {
    lancer({ conducteur: 'cocher', allies: false });
    lance(4);
    lesDesA(5, 95, () => { jouerDesOps(g, banc.setState, lu('char'), [{ op: 'condition', id: { id: 'vehicule-incontrolable' }, durationRounds: 5 }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: cat() }); });
    lu('cocher').skills = [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 60 }];
    lesDesA(5, 5, () => { jouerLeTourDeLIA(banc, hero(), 'cocher'); });
    expect([portes(), ou()], 'repris, puis le cap tenu, que l’État fermait').toEqual([[], { x: 9, y: 10 }]);
  });
});

describe('un véhicule endommagé', () => {
  const endommager = (a: number, mise: Mise = {}): void => { rouler(a, mise); formerLeConducteur(); probleme('endommage', 3); aLui(hero()); };
  const libelles = (): Record<string, string> => Object.fromEntries((etape()?.options ?? []).map((o) => [o.key, o.label]));
  const FORCE = 'Véhicule endommagé : plus vite que le pas, le véhicule gagne l\'État *Véhicule près de casser* pendant 1d10 Rounds)';

  it('au pas, il roule sans délai ; au-delà, l’allure s’offre avec son prix, et la prendre lance un seul délai', () => {
    endommager(4);
    g().manoeuvrerSurSoi('tenir-le-cap');
    roundSuivant();
    expect(portes(), 'au pas, rien').toEqual([['vehicule-endommage', undefined]]);
    lance(0);
    aLui(hero());
    g().manoeuvrerSurSoi('manoeuvre-simple');
    const dits = libelles();
    expect(['allure:4', 'allure:8', 'allure:10'].map((k) => dits[k].split(' (')[1])).toEqual([undefined, FORCE, FORCE]);
    lesDesA(3, 95, () => { choisir('allure:8'); while (etape()) avanceEtapeCascade(g); });
    expect([allure(), portes()]).toEqual([8, [['vehicule-endommage', undefined], ['vehicule-force', 3]]]);
    lesDesA(9, 95, () => { roundSuivant(); roundSuivant(); });
    expect(portes(), 'le même délai, aucun second, l’allure gardée').toEqual([['vehicule-endommage', undefined], ['vehicule-force', 1]]);
  });

  /** Forcé au trot, le délai de trois Rounds lancé, puis mené à `a` au Round où il échoit. */
  const forcer = (a: number, relire = false): void => {
    endommager(0);
    g().manoeuvrerSurSoi('manoeuvre-simple');
    lesDesA(3, 95, () => { choisir('allure:8'); while (etape()) avanceEtapeCascade(g); });
    roundSuivant();
    if (relire) { const relu = ouvrirLeBanc({ catalogue: cat() }); chargerSurLeBanc(relu, sauverLeBanc(banc)); banc = relu; }
    roundSuivant();
    expect(portes()).toEqual([['vehicule-endommage', undefined], ['vehicule-force', 1]]);
    lance(a);
  };
  it.each([[false], [true]])('ramené au pas avant l’échéance, il casse au Round tiré ; relu au milieu du délai : %s', (relire) => {
    forcer(4, relire);
    const avant = blessures();
    franchirLeRound(banc, [hero()]);
    const epreuves = subir(95);
    expect(epreuves, 'le conducteur seul, à Athlétisme +0').toEqual([[[hero(), 'intermediaire']]]);
    expect([horsDUsage(), allure(), avant.char - lu('char').wounds.current > 0]).toEqual([true, 0, true]);
    expect(avant[hero()] - lu(hero()).wounds.current, 'la Blessure de Cassé et la chute').toBeGreaterThan(1);
  });
  it('encore au trot à l’échéance, Cassé est un Accident (EDOC 07 l.276)', () => {
    forcer(8);
    franchirLeRound(banc, [hero()]);
    expect([subir(95), horsDUsage()]).toEqual([[], true]);
  });

  it('un conducteur ennemi ne force pas : au trot, il s’arrête d’abord', () => {
    lancer({ conducteur: 'cocher', allies: false });
    lance(8);
    jouerDesOps(g, banc.setState, lu('char'), [{ op: 'condition', id: { id: 'vehicule-endommage' } }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: cat() });
    lesDesA(5, 50, () => { jouerLeTourDeLIA(banc, hero(), 'cocher'); });
    expect([allure(), ou(), portes()]).toEqual([0, { x: 5, y: 10 }, [['vehicule-endommage', undefined]]]);
  });
});
