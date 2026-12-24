/**
 * Un véhicule attelé avance en combat : sa conduite, ses gens et ses bêtes, ce qui l'arrête, qui a un tour. Joué par les
 * gestes du noyau sur la diligence livrée et sur un second véhicule de fixture. SWC 05 l.31-43, l.101-111, l.157-161 ; #7491
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as vehiculesSchema } from '../data/schemas/defs/vehicles';
import vehiculesJson from '../data/vehicles.json';
import { profilDeTractionSchema } from '../data/schemas/grammaire/valeurs';
import { poserLEtat } from '../engine/conditions';
import { engage, isEngagedWith } from '../engine/engagement';
import type { Combatant } from '../engine/types';
import { zonesDeLEcran } from '../hote/ecran';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { actionGate, offresDeLActif } from './actionRegistry';
import { lesDesA } from './battleRng.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { heroDuDuel, donnerUnTourNeuf } from './combatDeTest.testkit';
import { checkBattleOver, tientSonCamp } from './combatFlow';
import { buildScene } from './mapSpec';
import { sansTourPropre } from './mount';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { intentAllowedFor } from './netOwnership';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { capEnCombat } from './planDeNavire';
import type { SceneEntity } from './monde/scene';

const SOURCE = { book: 'LDB', page: 0 };
const feuille = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: liste } });
const ops = (...liste: object[]) => [{ trigger: 'onHit', on: 'soi', flow: feuille(...liste) }];
const geste = (id: string, label: string, effects: object[]) => ({ id, type: 'maneuvers', label, kind: 'technique', activation: 'free', coutEnAvantage: 0, mouvement: 'entier', ciblage: 'soi', effects, rendu: null, source: SOURCE });

poserLeDataset('maneuvers', (l) => [...l,
  geste('ruee-de-test', 'Ruée', ops({ op: 'avancerLaCoque' })),
  geste('elan-de-test', 'Élan', ops({ op: 'avancerLaCoque' }, { op: 'condition', id: { id: 'aveugle' } }, { op: 'conduire', allure: 'accelerer' }, { op: 'condition', id: { id: 'assourdi' } })),
  geste('bride-de-test', 'Bride', ops({ op: 'conduire', arret: true })),
  geste('embardee-de-test', 'Embardée', [{ trigger: 'onHit', on: 'soi', flow: { kind: 'sequence', etapes: [
    { kind: 'test', test: { skill: { id: 'conduite-d-attelage' }, difficulty: 'accessible', contexte: 'conduite' }, reussite: { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 0 }, alors: feuille({ op: 'conduire', ecart: true }), sinon: feuille() }, echec: feuille() },
    feuille({ op: 'avancerLaCoque' }),
  ] } }]),
] as never);
poserLeDataset('traits', (l) => [...l, { id: 'menage-de-test', type: 'traits', label: 'Menage', grantsManeuvers: [{ id: 'ruee-de-test' }, { id: 'elan-de-test' }, { id: 'bride-de-test' }, { id: 'embardee-de-test' }], source: SOURCE }] as never);
poserLeDataset('stations', (l) => [...l,
  { id: 'nacelle-de-test', type: 'stations', label: 'Nacelle', desc: 'Fixture.', source: SOURCE, passive: [{ op: 'grantTrait', trait: { id: 'menage-de-test' } }] },
  { id: 'banc-de-test', type: 'stations', label: 'Banc', desc: 'Fixture.', source: SOURCE },
  { id: 'joug-de-test', type: 'stations', label: 'Joug', desc: 'Fixture.', source: SOURCE, posee: true },
] as never);
poserLeDataset('propulsions', (l) => [...l, { ...l.find((p) => p.id === 'attelage')!, id: 'joug-de-test', label: 'Joug', station: { id: 'joug-de-test' } }] as never);
poserLeDataset('vehicles', (l) => [...l, {
  ...l.find((v) => v.id === 'charrette')!, id: 'traineau-de-test', label: 'Traîneau', manoeuvre: undefined,
  propulsions: [{ propulsion: { id: 'joug-de-test' }, betes: { min: 1, max: 1 } }], stations: [{ station: { id: 'nacelle-de-test' } }, { station: { id: 'joug-de-test' } }],
}, ((v) => ({ ...v, id: 'patache-de-test', label: 'Patache', stations: [...v.stations!, { station: { id: 'banc-de-test' } }] }))(l.find((v) => v.id === 'diligence')!)] as never);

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
const voiture = (equipage: string[], type = 'diligence'): SceneEntity =>
  ({ id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', crewIds: equipage }) as SceneEntity;

interface Mise { conducteur?: 'heros' | 'cocher'; betes?: SceneEntity[]; type?: string; allies?: boolean; autres?: SceneEntity[]; plus?: object; station?: string }
/** Le combat lancé par le geste du jeu : la voiture, ses bêtes, son conducteur (le héros, ou `cocher` que l'IA joue). */
function lancer({ conducteur = 'heros', betes = BETES.map((id) => bete(id)), type = 'diligence', allies = true, autres = [], plus = {}, station = 'conduite' }: Mise = {}): void {
  const h: Combatant = { ...heroDuDuel(), ...(conducteur === 'heros' ? { station } : {}) };
  banc.setState({ party: [h] });
  const siens = [voiture([conducteur === 'heros' ? h.id : 'cocher', ...betes.map((b) => b.id)], type), ...betes, ...(conducteur === 'cocher' ? [homme('cocher', 5, 10, station)] : [])];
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

describe('un conducteur que l’IA joue', () => {
  it('tient le cap d’abord, sans jamais ouvrir de choix', () => {
    lancer({ conducteur: 'cocher', allies: false });
    lance(4);
    jouerLeTourDeLIA(banc, hero(), 'cocher');
    expect([ou(), lu('cocher').station, lu('char').conduite, g().pendingCascade]).toEqual([{ x: 9, y: 10 }, 'conduite', { allure: 4, avanceAuRound: 1 }, null]);
  });
});

describe('un conducteur que l’IA joue, à l’arrêt', () => {
  it('ne prend pas une manœuvre qui attend un choix', () => {
    lancer({ conducteur: 'cocher', allies: false, type: 'traineau-de-test', betes: [bete('b1', 'cheval-de-trait', 'joug-de-test')], station: 'nacelle-de-test' });
    jouerLeTourDeLIA(banc, hero(), 'cocher');
    expect([lu('char').conduite, lu('cocher').conditions.map((c) => c.id), g().pendingCascade]).toEqual([undefined, [], null]);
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
    expect(gestes()).toEqual(['Élan', 'Embardée']);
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

describe('la Manœuvrabilité que déclare un véhicule', () => {
  it('se lit à sa racine, exigée du seul navire', () => {
    const refus = (id: string) => {
      const { manoeuvre: _sans, ...fiche } = vehiculesJson.find((v) => v.id === id)!;
      return parserSousCatalogue(vehiculesSchema, [fiche], cat()).error?.issues.map((i) => i.message).filter((m) => m.includes('Manœuvrabilité')) ?? [];
    };
    expect([refus('cogue'), refus('charrette')]).toEqual([['cogue : navire sans Manœuvrabilité'], []]);
  });
});
