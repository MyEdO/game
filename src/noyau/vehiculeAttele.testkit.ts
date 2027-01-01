/** Le banc du véhicule attelé : la voiture, ses bêtes, son conducteur. */
import { emplacementsDuGroupe, personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, expect } from 'vitest';
import { poserLEtat } from '../engine/poseDesEtats';
import { TABLES_DE_VOYAGE } from '../engine/travelTables';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { Combatant } from '../engine/types';
import { lesDesA } from './battleRng.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { heroDuDuel, donnerUnTourNeuf } from './combatDeTest.testkit';
import { buildScene } from './mapSpec';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import type { SceneEntity } from './monde/scene';

export const SOURCE = { book: 'LDB', page: 0 };
export const geste = (id: string, label: string, effects: object[]) => ({ id, type: 'maneuvers', label, kind: 'technique', activation: 'free', coutEnAvantage: 0, movement: 'entier', ciblage: 'soi', effects, rendu: null, source: SOURCE });

const feuille = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: liste } });
const ops = (...liste: object[]) => [{ trigger: 'onHit', on: 'soi', flow: feuille(...liste) }];

/** Pose, pour les tests du bloc qui l'appelle, les manœuvres, traits, États, stations et véhicules de fixture. */
function poserLesFixtures(): void {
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
  poserLeDataset('effectTables', (l) => l.map((table) => (table.id !== TABLES_DE_VOYAGE.vehicule ? table : { ...table, entries: [...table.entries,
    { id: 'patinage-de-test', label: 'Patinage', min: null, max: null, desc: 'Fixture.', ops: [{ op: 'condition', id: { id: 'patine-de-test' }, durationRounds: 1 }] },
    { id: 'glissade-de-test', label: 'Glissade', min: null, max: null, desc: 'Fixture.', ops: [], victimes: [{ crewTarget: { stations: ['nacelle-de-test'] }, ops: [{ op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }] }] }] })) as never);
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
}

export let banc: Banc;
export const g = () => banc.getState();
export const cat = () => g().catalogue;
/** Le banc que lisent les gestes du kit : un essai y pose le sien, neuf ou relu d’une sauvegarde. */
export const poserLeBancCourant = (neuf: Banc): void => { banc = neuf; };

const HUMAIN = { type: 'statblock' as const, label: 'Homme', char: { M: 4, B: 40, initiative: 30, endurance: 60, force: 30, agilite: 30 } };
export const homme = (id: string, x: number, y: number, station?: string): SceneEntity =>
  ({ id, kind: 'personnage', statblock: HUMAIN, label: id, pos: { x, y }, ...(station ? { station: { id: station } } : {}) }) as unknown as SceneEntity;
export const bete = (id: string, creature = 'cheval-de-trait', station = 'attelage'): SceneEntity =>
  ({ id, kind: 'personnage', creature: { id: creature }, label: id, pos: { x: 5, y: 10 }, station: { id: station } }) as unknown as SceneEntity;
export const BETES = ['b1', 'b2', 'b3', 'b4'];
const voiture = (equipage: SceneEntity['equipage'], type = 'diligence', ameliorations: string[] = []): SceneEntity =>
  ({ id: 'char', kind: 'personnage', vehicule: { id: type }, pos: { x: 5, y: 10 }, facing: 'E', equipage, upgrades: ameliorations.map((id) => ({ id })) }) as SceneEntity;

export interface Mise { conducteur?: 'heros' | 'cocher'; betes?: SceneEntity[]; type?: string; allies?: boolean; autres?: SceneEntity[]; plus?: object; station?: string; ameliorations?: string[]; frappeur?: boolean }
/** Le combat lancé par le geste du jeu : la voiture, ses bêtes, son conducteur (le héros, ou `cocher` que l'IA joue). */
export function lancer({ conducteur = 'heros', betes = BETES.map((id) => bete(id)), type = 'diligence', allies = true, autres = [], plus = {}, station = 'conduite', ameliorations = [], frappeur = false }: Mise = {}): void {
  const h: Combatant = { ...heroDuDuel(), ...(conducteur === 'heros' ? { station } : {}) };
  banc.setState({ party: [h, ...(frappeur ? [{ ...heroDuDuel(), id: 'frappeur', label: 'Frappeur' }] : [])] });
  const siens = [voiture([...(conducteur === 'heros' ? emplacementsDuGroupe(1) : personnagesDeScene('cocher')), ...personnagesDeScene(...betes.map((b) => b.id))], type, ameliorations), ...betes, ...(conducteur === 'cocher' ? [homme('cocher', 5, 10, station)] : [])];
  g().lancerLaScene(buildScene({
    id: 's', label: 'S', size: [40, 24], terrain: 'herbe', heroStart: { x: 3, y: 20 }, entities: [...siens, homme('adversaire', 38, 22), ...autres],
    encounters: [{ id: 'e', members: [...siens.map((e) => ({ entityId: { id: e.id }, ...(allies ? { camp: 'groupe' as const } : {}) })), { entityId: { id: 'adversaire' } }, ...autres.filter((e) => e.kind === 'personnage').map((e) => ({ entityId: { id: e.id } }))] }],
    ...plus,
  } as never, cat()));
  g().lancerLeCombat('e', undefined, { noSurprise: true });
  lancerLeRoundDu(banc);
  banc.abandonner();
}
export const lu = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
export const hero = (): string => g().party[0].id;
export const aLui = (id: string): void => donnerUnTourNeuf(banc, id, { movedPreAction: false });
/** `id` mis hors d'état : un corps inconscient, une coque perdue. */
export const tomber = (id: string): void => { poserLEtat(lu(id), id === 'char' ? 'naufrage' : 'inconscient', 1, cat(), { auteur: null }); };
/** Au Round suivant : le tour rendu au héros. */
export function roundSuivant(ordre: string[] = [hero()]): void {
  franchirLeRound(banc, ordre);
  draineCascade(g);
  lancerLeRoundDu(banc);
  banc.abandonner();
}
export const lance = (allure: number): void => { lu('char').conduite = { allure }; };
export const ou = (id = 'char') => ({ x: lu(id).pos!.x, y: lu(id).pos!.y });

export const etape = () => g().pendingCascade?.participants[g().pendingCascade!.cursor];
/** Le conducteur ouvre la manœuvre `id`, sa Conduite d'attelage à 40 avant la Difficulté. */
export function essayer(id: string, geste: (id: string) => void = g().manoeuvrerSurSoi): void {
  const conducteur = lu(hero());
  conducteur.skills = [{ id: 'conduite-d-attelage', characteristic: 'agilite', advances: 10 }];
  conducteur.characteristics = { ...conducteur.characteristics, agilite: 30 };
  conducteur.talents = [];
  geste(id);
}
/** Joue l'étape en cours, son d100 tombé à `d100`. */
export const jeter = (d100: number): void => lesDesA(5, d100, () => { g().jetLancer('cascade', etape()!.id); g().jetValider('cascade'); });
export const options = (): string[] => etape()?.options?.map((o) => o.key) ?? [];
export function choisir(cle: string): void {
  const { id } = etape()!;
  expect(options()).toContain(cle);
  g().jetRegler('cascade', 'choix', cle, id);
  g().jetValider('cascade');
}
export const horsDUsage = (): boolean => lu('char').conditions.some((e) => e.id === 'vehicule-hors-d-usage');
/** La coque porte l'État que pose le renversement, et lui seul. SWC 05 l.95, l.174 */
export const verse = (): boolean => lu('char').conditions.some((e) => e.id === 'vehicule-renverse');

export const allure = (): number => lu('char').conduite?.allure ?? 0;

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  poserLesFixtures();
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
}
