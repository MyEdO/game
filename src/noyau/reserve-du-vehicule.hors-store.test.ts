/**
 * La réserve d'un véhicule : qui sert sa chaudière la fait monter et descendre, elle paie des gestes, et se paie d'un incident
 * hors de sa plage sûre. Joué par les gestes du noyau, sur deux engins et une table d'incident de fixture.
 * EW 16 l.17-31 ; EW 18 l.7-27 ; #7491
 */
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as jaugesSchema } from '../data/schemas/defs/sante/jauges';
import { schema as manoeuvresSchema } from '../data/schemas/defs/creatures/maneuvers';
import { etatDeLaJauge, jaugesTenues } from '../engine/jauges';
import type { Combatant } from '../engine/types';
import { plateauEnVue } from '../hote/figurinesEnVue';
import { t } from '../i18n';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel } from './combatDeTest.testkit';
import { refusDeLaManoeuvre } from './effetsDeManoeuvre';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { buildScene } from './mapSpec';
import type { SceneEntity } from './monde/scene';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import type { CascadeStep } from './pendings/cascade';

const SOURCE = { book: 'livre-de-base', page: 1 };
const VAPEUR = 'points-de-vapeur';
const SOUFFLE = 'souffle-de-test';
const jauge = (id: string, delta: unknown) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'jauge', jauge: { id }, delta }] } });
/** L'incident de fixture : une Blessure à la coque, que chaque cas compte. */
const INCIDENT = [{ trigger: 'onHorsSurete', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'rollTable', table: { id: 'incident-de-test' } }] } } }];
const geste = (id: string, flow: object, plus: object = {}) => ({
  id, type: 'maneuvers', label: id, kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'soi', effects: [{ trigger: 'onHit', on: 'sonVehicule', flow }], rendu: null, source: SOURCE, ...plus,
});
const SOUFFLER = geste('souffler-de-test', { kind: 'test', test: { jeteur: 'auteur', skill: { id: 'athletisme' }, difficulty: 'accessible' }, reussite: jauge(SOUFFLE, { sum: [2, { dr: 'auteur' }] }), echec: jauge(SOUFFLE, -1) });
const DEPENSER = geste('depenser-de-test', jauge(VAPEUR, 1), { cout: { en: { id: VAPEUR }, points: 3 } });
const SECOND = { id: SOUFFLE, type: 'jauges', label: 'Souffle', porteur: 'vehicule', base: 3, surete: { min: 2, max: 6 }, facteurs: [], effects: INCIDENT, source: SOURCE };

poserLeDataset('effectTables', (l) => [...l, {
  id: 'incident-de-test', type: 'tables', kind: 'tiree', label: 'Incident', die: { n: 1, sides: 10 }, source: SOURCE,
  entries: [{ id: 'fuite', min: 1, max: 10, label: 'Fuite', ops: [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }] }],
}] as never);
poserLeDataset('jauges', (l) => [...l.map((j) => (j.id === VAPEUR ? { ...j, effects: INCIDENT } : j)), SECOND] as never);
poserLeDataset('maneuvers', (l) => [...l, SOUFFLER, DEPENSER] as never);
poserLeDataset('traits', (l) => [...l,
  { id: 'soufflet-de-test', type: 'traits', label: 'Soufflet', grantsManeuvers: [{ id: SOUFFLER.id }], source: SOURCE },
  { id: 'vanne-de-test', type: 'traits', label: 'Vanne', grantsManeuvers: [{ id: DEPENSER.id }], source: SOURCE },
] as never);
poserLeDataset('stations', (l) => [...l,
  { id: 'soufflet-de-test', type: 'stations', label: 'Soufflet', desc: 'Fixture.', source: SOURCE, passive: [{ op: 'grantTrait', trait: { id: 'soufflet-de-test' } }] },
  { id: 'vanne-de-test', type: 'stations', label: 'Vanne', desc: 'Fixture.', source: SOURCE, passive: [{ op: 'grantTrait', trait: { id: 'vanne-de-test' } }] },
] as never);
const engin = (charrette: object, id: string, reserve: string, stations: string[]) => ({
  ...charrette, id, label: id, traction: undefined, manoeuvre: undefined, propulsions: undefined, reserve: { id: reserve },
  hull: { char: { endurance: 25, B: 60 }, bodyShape: 'vehicule' }, stations: stations.map((s) => ({ station: { id: s }, nombre: 2, unParRound: true })),
});
poserLeDataset('vehicles', (l) => {
  const charrette = l.find((v) => v.id === 'charrette')!;
  return [...l, engin(charrette, 'engin-de-test', VAPEUR, ['chaudiere', 'vanne-de-test']), engin(charrette, 'forge-de-test', SOUFFLE, ['soufflet-de-test'])] as never;
});

let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const ouvrir = (regles: Record<string, string | number> = {}): void => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, ...regles } as never) }); };
beforeEach(() => ouvrir());

const lu = (id: string, b: Banc = banc): Combatant => b.getState().battle!.combatants.find((c) => c.id === id)!;
const score = (b: Banc = banc): number => { const c = lu('char', b); return etatDeLaJauge(c.jauges, jaugesTenues(c, cat())[0]).score; };
const incidents = (b: Banc = banc): number => lu('char', b).wounds.max - lu('char', b).wounds.current;
const tenir = (n: number): void => { lu('char').jauges = { [jaugesTenues(lu('char'), cat())[0].id]: { score: n } }; };
const enCours = (b: Banc = banc): CascadeStep | undefined => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const hero = (i = 0): string => g().party[i].id;

const ingenieur = (intelligence: number, advances = 30) => (h: Combatant): Combatant => ({
  ...h, talents: [], characteristics: { ...h.characteristics, intelligence, agilite: 45 },
  skills: [...h.skills.filter((s) => s.id !== 'metier' && s.id !== 'athletisme'), ...(advances ? [{ id: 'metier', spec: 'ingenieur', characteristic: 'intelligence' as const, advances }] : [])],
});
interface Mise { heros?: Combatant[]; stations?: string[]; type?: string; ennemi?: boolean }
const HOMME = { type: 'statblock' as const, label: 'Homme', char: { M: 4, B: 40, initiative: 30, endurance: 60, force: 30, agilite: 30, intelligence: 25 }, skills: [{ id: 'metier', spec: 'ingenieur', value: 55 }] };
const homme = (id: string, x: number, y: number, station?: string): SceneEntity =>
  ({ id, kind: 'personnage', statblock: HOMME, label: id, pos: { x, y }, ...(station ? { station: { id: station } } : {}) }) as unknown as SceneEntity;
/** Le combat lancé par le geste du jeu, jusqu'à ses étapes d'ouverture. */
function engager({ heros = [ingenieur(25)(heroDuDuel())], stations = ['chaudiere'], type = 'engin-de-test', ennemi = false }: Mise = {}): void {
  const party = heros.map((h, i) => ({ ...h, id: `h${i}` as never, label: `H${i}`, station: stations[i] })) as Combatant[];
  banc.setState({ party });
  const char = { id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage: ennemi ? personnagesDeScene('chauffeur') : emplacementsDuGroupe(...party.map((_, i) => i + 1)) } as SceneEntity;
  const chauffeur = ennemi ? [homme('chauffeur', 5, 10, 'chaudiere')] : [];
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], terrain: 'herbe', heroStart: { x: 3, y: 20 }, entities: [char, homme('adversaire', 38, 22), ...chauffeur],
    encounters: [{ id: 'e', members: [{ entityId: { id: 'char' }, ...(ennemi ? {} : { camp: 'groupe' as const }) }, { entityId: { id: 'adversaire' } }, ...chauffeur.map((c) => ({ entityId: { id: c.id } }))] }],
  } as never, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
}
/** Le combat au tour de `h0`, la réserve à `n`. */
function lancer(n: number, mise: Mise = {}): void {
  engager(mise);
  lancerLeRoundDu(banc);
  banc.abandonner();
  tenir(n);
  if (!mise.ennemi) donnerUnTourNeuf(banc, hero(), { movedPreAction: false });
}
/** La quantité en cours posée à `n`, bornes rendues. */
function poser(n: number, b: Banc = banc): [number, number] {
  const etape = enCours(b)!;
  expect(etape.kind).toBe('quantiteDeclenchee');
  b.getState().jetRegler('cascade', 'quantite', n, etape.id);
  b.getState().jetValider('cascade');
  return [etape.quantity!.min, etape.quantity!.max];
}
const jeter = (de: number, b: Banc = banc): void => { avanceEtapeCascade(b.getState, () => de); };
/** Joue la manœuvre `id` à la quantité `n`, son Test tombé à `de`. */
const regler = (id: string, n: number, de: number): [number, number] => { g().manoeuvrerSurSoi(id); const bornes = poser(n); jeter(de); return bornes; };
/** Les refus de `entree` sous `schema`. */
const fautes = (schema: Parameters<typeof parserSousCatalogue>[0], entree: object): string[] => parserSousCatalogue(schema, [entree], cat()).error?.issues.map((i) => i.message) ?? [];
/** Joue ce qui reste ouvert : l'incident, à son dé. */
const finir = (b: Banc = banc): void => { draineCascade(b.getState); };

// Cible 55 : Métier 55 à +0 pour chauffer, 35 à +20 pour purger. DR 0 à 52, 3 à 25, −0 à 57, −4 à 95.
const [DR0, DR3, MANQUE0, MANQUE4] = [52, 25, 57, 95];
const CHAUFFEUR = () => ({ heros: [ingenieur(25)(heroDuDuel())] });
const PURGEUR = () => ({ heros: [ingenieur(5)(heroDuDuel())] });

describe('la quantité annoncée, le Test, puis l’écart (EW 18 l.17-25)', () => {
  it.each<[string, () => Mise, string, number, number, number]>([
    ['chauffer', CHAUFFEUR, 'intermediaire', 3, 5, 1],
    ['purger', PURGEUR, 'accessible', 8, 5, -1],
  ])('%s, réussi à 0 DR : la quantité dite, sans écart offert ; à 3 DR : un écart de 3 au plus, au choix', (id, mise, difficulte, depart, n, signe) => {
    lancer(depart, mise());
    g().manoeuvrerSurSoi(id);
    poser(n);
    expect([enCours()?.teste?.skill, enCours()?.difficulty, enCours()?.target]).toEqual([{ id: 'metier', spec: 'ingenieur' }, difficulte, 55]);
    jeter(DR0);
    expect([enCours()?.kind, score(), g().battle!.acted]).toEqual([undefined, depart + signe * n, true]);

    lancer(depart, mise());
    regler(id, n, DR3);
    const etape = enCours()!;
    expect([etape.quantity, etape.amount, score()]).toEqual([{ min: n - 3, max: n + 3 }, n, depart]);
    poser(n + 2);
    expect(score()).toBe(depart + signe * (n + 2));
  });

  it.each<[string, () => Mise, number, number]>([['chauffer', CHAUFFEUR, 3, 1], ['purger', PURGEUR, 8, -1]])(
    '%s, manqué : un point au moins de moins que dit, jamais l’inverse ; la règle maison « augmentée » l’ajoute (EW 18 l.23-25)', (id, mise, depart, signe) => {
      const apres = (n: number, de: number): number => { lancer(depart, mise()); regler(id, n, de); finir(); return score() - depart; };
      expect([apres(5, MANQUE0), apres(5, MANQUE4), apres(2, MANQUE4)].map((d) => d * signe + 0)).toEqual([4, 1, 0]);
      ouvrir({ 'chaudiere-manquee': 'augmenter' });
      expect([apres(2, MANQUE0), apres(2, MANQUE4)].map((d) => d * signe)).toEqual([3, 6]);
    });

  it('purger ne retire pas plus que la réserve, chauffer s’offre au-delà du maximum sûr', () => {
    lancer(4, PURGEUR());
    expect(regler('purger', 4, DR3)).toEqual([0, 4]);
    expect(enCours()!.quantity).toEqual({ min: 1, max: 4 });
    lancer(14);
    g().manoeuvrerSurSoi('chauffer');
    expect([enCours()!.quantity, enCours()!.amount, enCours()!.outcome?.length]).toEqual([{ min: 0, max: 10 }, 0, 1]);
  });

  it('le risque d’incident s’annonce quand la quantité peut dépasser la plage, et seulement alors', () => {
    lancer(10, PURGEUR());
    g().manoeuvrerSurSoi('purger');
    expect(enCours()!.outcome).toBeUndefined();
    lancer(4);
    g().manoeuvrerSurSoi('chauffer');
    expect(enCours()!.outcome?.map((l) => l.entree)).toEqual([{ sorte: 'narration', texte: t('step.quantite.risque') }]);
  });
});

describe('hors de sa plage sûre, la réserve se paie d’un incident (EW 18 l.13-15, l.27)', () => {
  const PRUDENT = { 'chaudiere-manquee': 'augmenter' };
  it.each<[string, string, number, number, number, () => Mise, number, number]>([
    ['10 → 11, l’incident', 'chauffer', 10, 1, DR0, CHAUFFEUR, 11, 1],
    ['0 → −1, l’incident', 'purger', 0, 0, MANQUE0, PURGEUR, -1, 1],
    ['14 → 12 par une purge : aucun', 'purger', 14, 2, DR0, PURGEUR, 12, 0],
    ['12 → 14 par une chauffe : un', 'chauffer', 12, 2, DR0, CHAUFFEUR, 14, 1],
    ['3 → 8 : aucun', 'chauffer', 3, 5, DR0, CHAUFFEUR, 8, 0],
  ])('%s', (_nom, id, depart, n, de, mise, arrivee, attendus) => {
    ouvrir(PRUDENT);
    lancer(depart, mise());
    if (depart) regler(id, n, de); else { g().manoeuvrerSurSoi(id); jeter(de); }
    finir();
    expect([score(), incidents()]).toEqual([arrivee, attendus]);
  });

  it('au début de chaque Round hors de la plage : un par Round ; revenue dans la plage : aucun', () => {
    lancer(12);
    for (const attendus of [1, 2]) {
      franchirLeRound(banc, [hero()]);
      lancerLeRoundDu(banc);
      expect(incidents()).toBe(attendus);
    }
    tenir(10);
    franchirLeRound(banc, [hero()]);
    lancerLeRoundDu(banc);
    expect(incidents()).toBe(2);
  });
});

describe('au début du combat (EW 18 l.9)', () => {
  it('qui tient la chaudière avec une Augmentation en Métier (Ingénieur) choisit la réserve, de 0 à son maximum', () => {
    engager();
    while (enCours() && enCours()!.kind !== 'quantiteDeclenchee') avanceEtapeCascade(g);
    expect(enCours()!.actorId).toBe('h0');
    expect(poser(6)).toEqual([0, 10]);
    lancerLeRoundDu(banc);
    expect([score(), incidents()]).toEqual([6, 0]);
  });
  it.each<[string, Mise]>([
    ['sans Augmentation, elle part de 0', { heros: [ingenieur(25, 0)(heroDuDuel())] }],
    ['personne à la chaudière, elle part de 0', { stations: ['vanne-de-test'] }],
  ])('%s', (_nom, mise) => {
    engager(mise);
    lancerLeRoundDu(banc);
    expect(score()).toBe(0);
  });
});

describe('la remise à la base est une donnée de la jauge (EW 18 l.9)', () => {
  it.each([['engin-de-test', 'vanne-de-test', 0], ['forge-de-test', 'soufflet-de-test', 5]])('%s, réserve à 5 : au combat suivant, %s → %i', (type, station, attendu) => {
    lancer(5, { type, stations: [station] });
    const jauges = structuredClone(lu('char').jauges);
    banc.setState({ battle: null, pendingCascade: null, scene: null } as never);
    engagerAvec(jauges, { type, stations: [station] });
    expect(score()).toBe(attendu);
  });
  /** Le combat suivant, la coque y entrant avec `jauges`. */
  function engagerAvec(jauges: Combatant['jauges'], mise: Mise): void {
    const relever = banc.subscribe((s, avant) => { if (s.battle && !avant.battle) s.battle.combatants.find((c) => c.id === 'char')!.jauges = structuredClone(jauges); });
    engager(mise);
    relever();
    lancerLeRoundDu(banc);
  }
});

describe('une reprise de sauvegarde continue la même suite', () => {
  it.each([['entre la quantité et le jet', false], ['entre le jet et l’ajustement', true]])('%s', (_nom, apresLeJet) => {
    lancer(8);
    g().manoeuvrerSurSoi('chauffer');
    poser(2);
    if (apresLeJet) jeter(DR3);
    const relu = ouvrirLeBanc({ catalogue: cat() });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    const suites = [banc, relu].map((b) => {
      if (!apresLeJet) jeter(DR3, b);
      const bornes = poser(4, b);
      lesDesA(5, 50, () => finir(b));
      return [bornes, score(b), incidents(b), b.getState().battle!.acted];
    });
    expect(suites[0]).toEqual([[0, 5], 12, 1, true]);
    expect(suites[1]).toEqual(suites[0]);
  });
});

describe('un geste par Round et par système (EW 16 l.29-31)', () => {
  it('deux ingénieurs à la même chaudière : le second attend le Round suivant, et sait pourquoi', () => {
    lancer(3, { heros: [ingenieur(25)(heroDuDuel()), ingenieur(25)(heroDuDuel())], stations: ['chaudiere', 'chaudiere'] });
    regler('chauffer', 2, DR0);
    donnerUnTourNeuf(banc, hero(1), { movedPreAction: false });
    const refus = () => refusDeLaManoeuvre(g().scene, g().battle!, lu(hero(1)), entreeDe('maneuvers', 'purger', cat())!, cat());
    expect(refus()).toMatchObject({ motif: 'stationDejaServie' });
    g().manoeuvrerSurSoi('purger');
    expect([enCours()?.kind, score()]).toEqual([undefined, 5]);
    franchirLeRound(banc, [hero(1)]);
    lancerLeRoundDu(banc);
    expect(refus()).toBeNull();
  });
});

describe('un prix en réserve (EW 18 l.9)', () => {
  it('un prix de 3 se refuse à 2, se paie à 3', () => {
    const def = () => entreeDe('maneuvers', DEPENSER.id, cat())!;
    lancer(2, { stations: ['vanne-de-test'] });
    expect(refusDeLaManoeuvre(g().scene, g().battle!, lu(hero()), def(), cat())).toMatchObject({ motif: 'reserveDuVehicule', cout: 3, reserve: 2 });
    g().manoeuvrerSurSoi(DEPENSER.id);
    expect([score(), g().battle!.acted]).toEqual([2, false]);
    tenir(3);
    g().manoeuvrerSurSoi(DEPENSER.id);
    finir();
    expect([score(), incidents(), g().battle!.acted]).toEqual([1, 0, true]);
  });
});

it('un second engin : sa jauge, ses bornes et sa Compétence, sans ingénieur', () => {
  lancer(3, { type: 'forge-de-test', stations: ['soufflet-de-test'], heros: [ingenieur(25, 0)(heroDuDuel())] });
  g().manoeuvrerSurSoi(SOUFFLER.id);
  expect(enCours()?.teste?.skill).toEqual({ id: 'athletisme' });
  jeter(42);
  finir();
  expect([score(), incidents()]).toEqual([7, 1]);
});

it('au siège d’un joueur, la quantité se pose par qui tient la chaudière, et par lui seul', () => {
  lancer(3, { heros: [ingenieur(25)(heroDuDuel()), ingenieur(25)(heroDuDuel())], stations: ['chaudiere', 'vanne-de-test'] });
  g().manoeuvrerSurSoi('chauffer');
  const etape = enCours()!;
  expect(etape.actorId).toBe('h0');
  banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [{ id: 0, label: 'A', connected: true }, { id: 1, label: 'B', connected: true }, { id: 2, label: 'C', connected: true }], heroSeat: { h0: 1, h1: 2 }, ownership: { h0: 1, h1: 2 } } }) as never);
  const regleParLe = (siege: number, n: number) => { appliquerLIntentionDUnSiege(g, siege, 'jetRegler', ['cascade', 'quantite', n, etape.id]); return enCours()!.amount; };
  expect([regleParLe(2, 6), regleParLe(1, 4)]).toEqual([7, 4]);
});

it('l’IA à la chaudière chauffe jusqu’au maximum sans le dépasser, et purge au-dessus', () => {
  const jouer = (depart: number): number => {
    lancer(depart, { ennemi: true, heros: [heroDuDuel()], stations: [] });
    lesDesA(5, 52, () => jouerLeTourDeLIA(banc, hero(), 'chauffeur'));
    finir();
    return score();
  };
  expect([jouer(4), jouer(13)]).toEqual([10, 10]);
});

it('l’écran dit la réserve et sa plage sûre', () => {
  lancer(7);
  expect(plateauEnVue(g()).filter((c) => c.reserve).map((c) => [c.id, c.reserve])).toEqual([['char', { id: VAPEUR, libelle: 'Points de Vapeur', score: 7, surete: [0, 10] }]]);
});

it('les fixtures passent les schémas ; une jauge de véhicule dit sa plage, et la remise au combat est à elle seule', () => {
  const { surete: _surete, ...sansPlage } = SECOND;
  expect(fautes(jaugesSchema, SECOND)).toEqual([]);
  expect(fautes(jaugesSchema, sansPlage)).toEqual(['La réserve d’un véhicule dit sa plage sûre.']);
  expect(fautes(jaugesSchema, { ...sansPlage, porteur: 'lieu', effects: [], remiseAuCombat: true })).toEqual(['Ce champ ne vaut que pour une jauge de personnage ou de véhicule.', 'Ce champ ne vaut que pour une jauge de véhicule.']);
  for (const m of [SOUFFLER, DEPENSER]) expect(fautes(manoeuvresSchema, m), m.id).toEqual([]);
  const avec = (effet: object) => fautes(manoeuvresSchema, { ...SOUFFLER, effects: [{ trigger: 'onHit', ...effet }] });
  expect(avec({ on: 'soi', flow: jauge(SOUFFLE, 1) })).toEqual(['« Souffle » se déplace sur le véhicule de l’auteur : « on: sonVehicule ».']);
  expect(avec({ on: 'sonVehicule', flow: { kind: 'quantite', invite: 'Combien ?', tire: 'n', min: 0, max: { dice: { n: 1, sides: 10 } }, defaut: 0, puis: jauge(SOUFFLE, { tire: 'n' }) } })).toEqual(['Une borne se lit avant tout jet : aucun dé.']);
});
