/**
 * Ce qu'on vise sur un engin : les roues, une pièce choisie, la chaudière ou un accès, et ce que la visée fait de l'incident
 * que le coup cause. Joué par les gestes du noyau, sur un engin à vapeur et un second engin, tous deux de fixture.
 * EW 17 l.7-40 ; EW 19 l.124-131 ; #7491
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as critiquesSchema } from '../data/schemas/defs/mer/critiques-de-coque';
import { schema as vehiculesSchema } from '../data/schemas/defs/voyage/vehicles';
import vehiculesJson from '../data/vehicles.json';
import { poserLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import type { Combatant } from '../engine/types';
import { redigerLEntree } from '../hote/journal';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade, type PoseDe } from './cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { DESIGNATIONS } from './designations';
import { fenetreDAttaque } from './fenetreDAttaque';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import type { SceneEntity } from './monde/scene';
import { bordQuiSepare, serveAtPoste } from './monde/shipPostes';
import { buildScene } from './mapSpec';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { PASSE } from './laissezPasser.testkit';
import { jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 };
const MUNITION = 'balles-et-poudre-pierrier';
type Station = NonNullable<SceneEntity['station']>['id'];
type Lieu = EntreeDuDataset<'localisationsDeCoque'>['id'];
type Table = EntreeDuDataset<'tablesDeCoque'>['id'];
type Etat = 'acces-detruit' | 'fuite-de-vapeur' | 'vehicule-hors-d-usage';
const [LIEU_DU_RESSORT, AILE, CAGE, MANEGE]: string[] = ['ressort-de-test', 'aile-de-test', 'cage-de-test', 'manege-de-test'];
/** Le second engin : un ressort où tout Critique porte, une aile qui le remplace et une cage à pièces, à ses mots à lui. */
const RESSORT = {
  id: 'manege-ressort', type: 'critiques-de-coque' as const, label: 'Ressort', source: SOURCE, localisation: { id: LIEU_DU_RESSORT as Lieu }, tables: [MANEGE as Table], die: { n: 1, sides: 10 }, entries: [
    { min: 1, max: 5, id: 'ressort-rompu', label: 'Ressort rompu', note: 'Fixture.', sansAvarie: true as const, siVise: [{ localisation: { id: AILE as Lieu }, par: 'aile-pliee' }, { localisation: { id: CAGE as Lieu }, par: 'cage-crevee' }], ops: [{ op: 'condition' as const, id: { id: 'emballement' }, value: 1 }] },
    { min: 6, max: 8, id: 'aile-pliee', label: 'Aile pliée', note: 'Fixture.', sansAvarie: true as const, ops: [{ op: 'condition' as const, id: { id: 'fuite-de-vapeur' }, value: 1 }] },
    { min: 9, max: 10, id: 'cage-crevee', label: 'Cage crevée', note: 'Fixture.', sansAvarie: true as const, crewHit: { crewTarget: { poste: { horsService: true as const } }, ops: [{ op: 'wounds' as const, amount: 3, ignoreTB: true, ignoreAP: true }] } },
  ],
};
const lieu = (id: string, plus: { nonVisable?: true } = {}) => ({ id, type: 'localisations-de-coque' as const, label: id, source: SOURCE, ...plus });

poserLeDataset('localisationsDeCoque', (l) => [...l, lieu(LIEU_DU_RESSORT, { nonVisable: true }), lieu(AILE), lieu(CAGE)]);
poserLeDataset('tablesDeCoque', (l) => [...l, { id: MANEGE, type: 'tables-de-coque', label: 'Manège', source: SOURCE, parDefaut: { id: LIEU_DU_RESSORT as Lieu }, critiqueAZero: 'depassement', critiqueSurBlessures: { seuil: 20 } }]);
poserLeDataset('critiquesDeCoque', (l) => [...l, RESSORT]);
poserLeDataset('siegeEngines', (l) => {
  const { vues: _vues, descRef: _desc, famille: _famille, ...pierrier } = l.find((e) => e.id === 'pierrier')!;
  return [...l, ...['canon-de-test', 'tourelle-de-test'].map((id) => ({ ...pierrier, id, label: id, range: 60, qualities: [{ id: 'recharge' as const, value: 4 }] }))];
});
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, traction: _traction, manoeuvre: _manoeuvre, propulsions: _propulsions, reserve: _reserve, ...charrette } = l.find((v) => v.id === 'charrette')!;
  const place = (id: Station, nombre: number, bord: string) => ({ station: { id }, count: nombre, bord: { id: bord } });
  const engin = (id: string, table: Table, ouvertPar: Etat) => ({ ...charrette, id, label: id, hull: { char: { endurance: 80, B: 80 }, bodyShape: 'vehicule' as const }, bords: [{ id: 'dedans', places: 9, closed: true as const, ouvertPar: { id: ouvertPar } }, { id: 'dessus', places: 3 }],
    stations: [place('locomotion', 1, 'dedans'), place('chaudiere', 1, 'dedans'), place('tir', 3, 'dedans'), place('trappe', 2, 'dessus')], tableDeCoque: { id: table } });
  return [...l, engin('tank-de-test', 'engin-a-vapeur', 'acces-detruit'), engin('manege-de-test', MANEGE as Table, 'fuite-de-vapeur')];
});

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const lu = (id: string, b: Banc = banc): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const pions = (etat: string, b: Banc = banc): number => stacks(lu('char', b), etat, cat());
const pertes = (id: string, b: Banc = banc): number => lu(id, b).wounds.max - lu(id, b).wounds.current;
const entrees = (b: Banc = banc) => b.getState().battle!.log.map((l) => l.entree);
const tombes = (b: Banc = banc): string[] => critiquesDeNavireDe(entrees(b)).flatMap((c) => c.rangee?.id ?? []);
const relances = (): string[] => entrees().flatMap((e) => (e.sorte === 'sansObjet' && 'motif' in e.raison && e.raison.motif === 'critiqueEcartee' && e.raison.cause === 'relance' ? [e.raison.rangee] : []));
const horsService = (b: Banc = banc): boolean[] => lu('char', b).postes!.map((p) => !!p.horsService);
const uid = (i: number): string => lu('char').postes![i].item.uid;

const EQUIPAGE = [['cocher', 'locomotion'], ['chauffeur', 'chaudiere'], ['canonnier', 'tir'], ['tourelleur', 'tir'], ['guetteur', 'trappe']] as const;
const blesses = (b: Banc = banc): number[] => EQUIPAGE.map(([id]) => pertes(id, b));
/** Le siège du MJ tient l'engin et les siens : leurs dés se posent. */
const tenirLesAutres = (b: Banc): void => { b.setState((s) => ({ net: { ...s.net, gmSeat: 0 } })); };
/** Le combat au tour de `h0`, au contact de l'engin ennemi, son équipage à bord, une pièce par servant. */
function lancer(type = 'tank-de-test'): void {
  banc.setState({ party: [{ ...heroDuDuel(), id: 'h0', label: 'H0' }] });
  const homme = (id: string, station: Station): SceneEntity => ({
    id, kind: 'personnage', label: id, pos: { x: 5, y: 10 }, station: { id: station },
    statblock: { type: 'statblock', label: 'Homme', char: { M: 4, B: 90, initiative: 30, endurance: 10, force: 30, agilite: 30, 'capacite-de-tir': 40 }, skills: [{ id: 'projectiles', spec: 'poudre-noire', value: 60 }] },
  });
  const char: SceneEntity = { id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage: personnagesDeScene(...(EQUIPAGE.map(([id]) => id))),
    postes: ['canon-de-test', 'tourelle-de-test'].map((id) => ({ engin: { id }, loaded: true, munitions: { [MUNITION]: 9 }, station: { id: 'tir' } })) };
  const gens = EQUIPAGE.map(([id, station]) => homme(id, station));
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], terrain: 'herbe', heroStart: { x: 3, y: 10 }, entities: [char, ...gens],
    encounters: [{ id: 'e', members: [{ entityId: { id: 'char' } }, ...gens.map((x) => ({ entityId: { id: x.id } }))] }],
  }, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
  tenirLesAutres(banc);
  serveAtPoste(PASSE, lu('canonnier'), lu('char').postes![0], g().battle!.combatants, cat());
  serveAtPoste(PASSE, lu('tourelleur'), lu('char').postes![1], g().battle!.combatants, cat());
  lu('h0').pos = { x: 4, y: 10 };
  donnerUnTourNeuf(banc, 'h0', { movedPreAction: false });
}
/** Les dés des étapes : l'incident à `incidents`, dans l'ordre, tout autre dé à `autre`. */
const poser = (incidents: number[], autre: number): PoseDe => {
  const file = [...incidents];
  return (e) => (e.kind === 'critiqueDeNavire' ? file.shift() : !e.de || e.de.result ? undefined : autre);
};
const finir = (incidents: number[] = [], autre = 4, b: Banc = banc): void => { draineCascade(b.getState, 200, poser(incidents, autre)); };
/** `h0` ouvre sa fenêtre sur `cible`, d'une arme Inoffensive de Dégâts plats `flat`, et vise `vise`. LDB 62 */
function ouvrir(flat: number, vise: string | null, cible = 'char', type: 'melee' | 'distance' = 'melee'): void {
  donnerUnTourNeuf(banc, 'h0', { movedPreAction: false });
  const h0 = lu('h0');
  h0.weapons = [{ label: 'Masse', uid: 'masse', type, damage: { plusBF: false, flat }, ...(type === 'distance' ? { range: 60 } : {}), qualities: [{ id: 'inoffensive' }] }];
  for (let i = 0; i < 2 && !attaqueEnCours(g()); i++) cliquerSurLeCombattant(banc.getState, cible);
  if (g().pendingMountTarget) g().fenetreChoisir('cibleDeMonture', 'cible', cible);
  if (attaqueEnCours(g())) g().jetRegler('cascade', 'localisation', vise, idDeLAttaque(g()));
}
const jeter = (): void => lesDesA(5, 12, () => { lancerLAttaque(g()); g().jetValider('cascade'); });
/** Un coup d'exactement `blessures` après le Bonus d'Endurance, qui vise `vise` (une pièce : son rang) ; ses suites ouvertes. */
function viser(vise: string | number, blessures = 20, preparer: () => void = () => {}, type?: string): void {
  let flat = 60;
  for (const essai of [0, 1]) {
    lancer(type);
    preparer();
    const avant = pertes('char');
    ouvrir(flat, typeof vise === 'number' ? uid(vise) : vise);
    jeter();
    if (essai) expect(pertes('char') - avant).toBe(blessures);
    flat -= pertes('char') - avant - blessures;
  }
}
const incident = (vise: string | number, de: number | number[], autre = 4, preparer?: () => void, type?: string): void => { viser(vise, 20, preparer, type); finir([de].flat(), autre); };
const avecLEtat = (id: Etat) => () => { poserLEtat(lu('char'), id, 1, cat()); };

describe('les lieux que la fenêtre d’attaque offre (EW 19 l.126-131)', () => {
  const offres = () => fenetreDAttaque(g())!.localisation!.options.map((o) => [o.valeur, o.libelle.replace(/ \((?!\D*-de-test).*/, '')]);
  it('les roues, chaque pièce par son nom, la chaudière et l’accès, à −20 ; jamais les rouages', () => {
    lancer();
    ouvrir(10, null);
    expect(offres()).toEqual([[null, 'Au hasard'], ['roues', 'roues'], [uid(0), 'pièce (canon-de-test)'], [uid(1), 'pièce (tourelle-de-test)'], ['chaudiere', 'chaudière'], ['acces', 'accès']]);
    const [auHasard, ...visees] = fenetreDAttaque(g())!.localisation!.options.map((o) => Number.parseInt(o.detail!, 10));
    expect(visees).toEqual(visees.map(() => auHasard - 20));
    g().jetRegler('cascade', 'localisation', uid(1), idDeLAttaque(g()));
    expect([fenetreDAttaque(g())!.localisation!.choisie, attaqueEnCours(g())!.emplacement]).toEqual([uid(1), { id: 'piece', piece: uid(1) }]);
    expect(DESIGNATIONS.IdDeLieuVisable.nom(g())(uid(1))).toBe('pièce (tourelle-de-test)');
  });
  it('une pièce hors service ne se choisit plus', () => {
    lancer();
    lu('char').postes![0].horsService = true;
    ouvrir(10, uid(0));
    expect(offres().filter(([, nom]) => nom!.startsWith('pièce'))).toEqual([[uid(1), 'pièce (tourelle-de-test)']]);
    expect(attaqueEnCours(g())!.emplacement).toBeUndefined();
  });
});

describe('sans incident, la visée ne change rien (EW 19 l.126)', () => {
  it.each(['roues', 0, 'chaudiere', 'acces'])('%s : 19 Blessures', (vise) => {
    viser(vise, 19);
    finir([1]);
    expect([tombes(), pions('acces-detruit'), horsService(), blesses()]).toEqual([[], 0, [false, false], [0, 0, 0, 0, 0]]);
  });
});

describe('les roues (EW 19 l.128)', () => {
  it.each([[75, 'engin-immobilise'], [94, 'engin-immobilise'], [95, 'engin-immobilise'], [1, 'engin-emballement'], [50, 'engin-surchauffe']])('un dé de %i : %s', (de, rangee) => {
    incident('roues', de);
    expect([tombes(), horsService()]).toEqual([[rangee], [false, false]]);
  });
  it('un engin déjà immobilisé : la rangée substituée se relance, et la visée tient au dé suivant', () => {
    incident('roues', [75, 95, 94, 25], 4, avecLEtat('vehicule-hors-d-usage'));
    expect([relances(), tombes()]).toEqual([['engin-immobilise', 'engin-immobilise', 'engin-immobilise'], ['engin-fuite']]);
  });
  it('sans pièce en état, 75-94 ne se relance pas : l’engin s’immobilise', () => {
    incident('roues', 75, 4, () => { for (const p of lu('char').postes!) p.horsService = true; });
    expect([relances(), tombes()]).toEqual([[], ['engin-immobilise']]);
  });
  it('au tir comme en mêlée ; le journal dit la rangée cédée', () => {
    lancer();
    lu('h0').pos = { x: 1, y: 10 };
    ouvrir(60, 'roues', 'char', 'distance');
    jeter();
    finir([75]);
    expect(tombes()).toEqual(['engin-immobilise']);
    expect(entrees().map((e) => redigerLEntree(e)).some((l) => l?.includes('tank-de-test : « Pièce hors service » cède la place à ce que le coup visait.'))).toBe(true);
  });
});

describe('une pièce (EW 19 l.129)', () => {
  it.each([1, 24, 95, 99, 75])('un dé de %i : la pièce choisie, et elle seule, sans dé pour la désigner', (de) => {
    for (const i of [0, 1]) {
      incident(i, de, 6);
      expect([tombes(), horsService(), pions('emballement'), pions('vehicule-hors-d-usage')]).toEqual([['engin-piece-hors-service'], [i === 0, i === 1], 0, 0]);
      expect(blesses()).toEqual([0, 0, i === 0 ? 5 : 0, i === 1 ? 5 : 0, 0]);
    }
  });
  it('un dé de 25 : la fuite, pièces intactes', () => {
    incident(0, 25);
    expect([tombes(), horsService()]).toEqual([['engin-fuite'], [false, false]]);
  });
});

describe('la chaudière (EW 19 l.130)', () => {
  it('Surchauffe : deux États et deux fois les Dégâts, dé par dé', () => {
    viser('chaudiere');
    let tour = 0;
    draineCascade(banc.getState, 200, (e) => (e.kind === 'critiqueDeNavire' ? 50 : !e.de || e.de.result ? undefined : tour++ < EQUIPAGE.length ? 4 : 7));
    expect([tombes(), pions('surchauffe'), tour, blesses()]).toEqual([['engin-surchauffe', 'engin-surchauffe'], 2, 10, [9, 9, 9, 9, 9]]);
  });
  it('Fuite : deux fuites, deux occupants tirés du dedans', () => {
    viser('chaudiere');
    const rangs = [1, 3];
    draineCascade(banc.getState, 200, (e) => (e.kind === 'critiqueDeNavire' ? 25 : !e.de || e.de.result ? undefined : e.kind === 'deDuCritiqueDeNavire' ? rangs.shift() : 6));
    expect([tombes(), pions('fuite-de-vapeur'), blesses()]).toEqual([['engin-fuite', 'engin-fuite'], 2, [5, 0, 5, 0, 0]]);
  });
  it('une autre rangée ne tombe qu’une fois', () => {
    incident('chaudiere', 100);
    expect(tombes()).toEqual(['engin-fusion']);
  });
});

describe('un accès (EW 19 l.131)', () => {
  it('détruit sans aucun dé, à la place de l’incident ; l’équipage du dedans se frappe alors, et avant non', () => {
    lancer();
    ouvrir(30, null, 'cocher');
    expect(fenetreDAttaque(g())?.bloque ?? { motif: 'bordFerme' }).toMatchObject({ motif: 'bordFerme' });
    expect(pertes('cocher')).toBe(0);
    viser('acces');
    finir();
    expect([tombes(), pions('acces-detruit'), blesses()]).toEqual([['engin-acces-detruit'], 1, [0, 0, 0, 0, 0]]);
    ouvrir(30, null, 'cocher');
    expect(attaqueEnCours(g())?.targetId).toBe('cocher');
    jeter();
    lesDesA(5, 95, () => { jouerLaDefense(g); });
    finir();
    expect(pertes('cocher')).toBeGreaterThan(0);
  });
  it('détruit, il ne se propose plus à la visée ; les autres lieux restent', () => {
    const lieux = () => fenetreDAttaque(g())!.localisation!.options.map((o) => o.valeur);
    lancer();
    ouvrir(10, null);
    const avant = lieux();
    lancer();
    avecLEtat('acces-detruit')();
    ouvrir(10, 'acces');
    expect([avant.filter((x) => !lieux().includes(x)), lieux().length]).toEqual([['acces'], avant.length - 1]);
    expect(attaqueEnCours(g())!.emplacement).toBeUndefined();
  });
  it.each<[string, Etat, Etat]>([['tank-de-test', 'fuite-de-vapeur', 'acces-detruit'], ['manege-de-test', 'acces-detruit', 'fuite-de-vapeur']])('le bord de %s reste fermé sous %s, et s’ouvre sous %s', (type, autre, ouvrant) => {
    const separe = () => bordQuiSepare(g().battle!.combatants, lu('h0'), lu('cocher'), cat())?.id;
    lancer(type);
    avecLEtat(autre)();
    expect(separe()).toBe('char');
    avecLEtat(ouvrant)();
    expect(separe()).toBeUndefined();
  });
  it('le schéma refuse l’État d’ouverture d’un bord ouvert, et un État inconnu', () => {
    const { propulsions: _betes, ...fiche } = vehiculesJson.find((v) => v.id === 'diligence')!;
    const refus = (bord: object): number => parserSousCatalogue(vehiculesSchema, [{ ...fiche, bords: [bord] }], cat()).error?.issues.filter((i) => i.path.includes('ouvertPar')).length ?? 0;
    const dedans = { id: 'dedans', places: 9 }, ouvertPar = { id: 'acces-detruit' };
    expect([{ closed: true }, { closed: true, ouvertPar }, { ouvertPar }, { closed: true, ouvertPar: { id: 'inconnu' } }].map((x) => refus({ ...dedans, ...x }))).toEqual([0, 0, 1, 1]);
  });
});

it('un second engin, ses lieux à lui, sans code', () => {
  incident('aile-de-test', 1, 4, undefined, 'manege-de-test');
  expect([tombes(), pions('emballement'), pions('fuite-de-vapeur')]).toEqual([['aile-pliee'], 0, 1]);
  incident(1, 5, 4, undefined, 'manege-de-test');
  expect([g().battle && tombes(), horsService(), blesses()]).toEqual([['cage-crevee'], [false, true], [0, 0, 0, 3, 0]]);
});

describe('reprise et table à plusieurs', () => {
  const relire = (): Banc => {
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    tenirLesAutres(relu);
    return relu;
  };
  const etat = (b: Banc) => [tombes(b), horsService(b), pions('surchauffe', b), blesses(b)];
  it('relue avant le dé de l’incident, la pièce visée est la même', () => {
    viser(1);
    for (let i = 0; i < 9 && g().pendingCascade?.participants[g().pendingCascade!.cursor]?.kind !== 'critiqueDeNavire'; i++) avanceEtapeCascade(banc.getState, () => undefined);
    const relu = relire();
    for (const b of [banc, relu]) finir([1], 6, b);
    expect(etat(relu)).toEqual(etat(banc));
    expect(etat(relu)).toEqual([['engin-piece-hors-service'], [false, true], 0, [0, 0, 0, 5, 0]]);
  });
  it('relue au milieu de la première des deux Surchauffes, la seconde tombe encore', () => {
    viser('chaudiere');
    for (let i = 0; i < 30 && !blesses().some(Boolean); i++) avanceEtapeCascade(banc.getState, poser([50], 6));
    const relu = relire();
    for (const b of [banc, relu]) finir([], 6, b);
    expect(etat(relu)).toEqual(etat(banc));
    expect(etat(relu)).toEqual([['engin-surchauffe', 'engin-surchauffe'], [false, false], 2, [10, 10, 10, 10, 10]]);
  });
  it('un invité choisit la pièce que vise son héros, et elle casse chez l’hôte ; un autre siège n’y peut rien', () => {
    lancer();
    ouvrir(60, null);
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', slots: [1], ownership: { h0: 1 } } }));
    appliquerLIntentionDUnSiege(g, 2, 'jetRegler', ['cascade', 'localisation', uid(0), idDeLAttaque(g())]);
    expect(attaqueEnCours(g())!.emplacement).toBeUndefined();
    appliquerLIntentionDUnSiege(g, 1, 'jetRegler', ['cascade', 'localisation', uid(1), idDeLAttaque(g())]);
    expect(attaqueEnCours(g())!.emplacement).toEqual({ id: 'piece', piece: uid(1) });
    lesDesA(5, 12, () => { appliquerLIntentionDUnSiege(g, 1, 'jetLancer', ['cascade', idDeLAttaque(g())]); appliquerLIntentionDUnSiege(g, 1, 'jetValider', ['cascade']); });
    finir([1]);
    expect([tombes(), horsService()]).toEqual([['engin-piece-hors-service'], [false, true]]);
  });
});

it('le schéma refuse une visée qui ne mène nulle part', () => {
  const fautes = (visee: object, autres = false): string => {
    const relanceSi = { kind: 'compare', subject: { who: 'target', etat: 'epave' }, op: '>=', value: 1 };
    const document = { ...RESSORT, entries: RESSORT.entries.map((e, i) => (i ? { ...e, ...(autres ? { relanceSi } : {}) } : { ...e, siVise: [visee] })) };
    return parserSousCatalogue(critiquesSchema, [document], cat()).error?.issues.map((i) => i.message).join() ?? '';
  };
  const localisation = { id: 'aile-de-test' };
  expect(fautes({ localisation, par: 'aile-pliee' })).toBe('');
  expect(fautes({ localisation, par: 'ressort-rompu' })).toContain('par une autre rangée');
  expect(fautes({ localisation, par: 'inconnue' })).toContain('par une autre rangée');
  expect(fautes({ localisation })).toContain('l’un des deux');
  expect(fautes({ localisation, par: 'aile-pliee', fois: 2 })).toContain('l’un des deux');
  expect(fautes({ localisation, par: 'aile-pliee' }, true)).toContain('visée « aile-de-test »');
  expect(entreeDe('localisationsDeCoque', 'rouages', cat())?.nonVisable).toBe(true);
});
