import { enJours, maladieAuxDes } from '../engine/maladie.testkit';
/**
 * #668, #2817 D7 — chaque chemin RÉEL qui avance l'horloge hors `avancerLeTemps` (nuit du joueur `restFlow`,
 * voyages terrestre `travelFlow`, fluvial `riverVoyageFlow` et en mer `voyageEnMer/`) passe par l'écrivain
 * unique `avancerLHorloge` : une échéance de l'échéancier narratif armée avant le chemin tire quand le flux
 * franchit sa borne.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { flowFromEffects } from './monde/flow';
import { type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import { seedBattleRng } from './battleRng';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { createHero, skillCharacteristicById } from '../engine/character';
import { verserEnBourse } from './bourse.testkit';
import { buildScene } from './mapSpec';
import { fixtureText } from '../i18n/fixtureText';
import { campaignStart, MINUTES_PER_DAY, minutesUntilNext } from '../engine/clock';
import { contractDisease } from '../engine/disease';
import { makeRNG } from '../engine/dice';
import { faitsDe } from '../engine/faits';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import type { CampaignVessel } from './etat';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Arme UNE échéance (`delayedEffect`, une heure plus tard) qui pose le drapeau `echeance`. */
function armeLEcheance(): number {
  applyEffects(get, set, [{ type: 'delayedEffect', afterMinutes: 60, flow: flowFromEffects([{ type: 'setFlag', flag: 'echeance' }]) }]);
  expect(get().scheduledEffects, 'l’échéance n’est pas armée').toHaveLength(1);
  return get().gameTime;
}

function attendQueLEcheanceTire(t0: number): void {
  expect(get().gameTime - t0, 'le chemin n’a pas franchi la borne').toBeGreaterThanOrEqual(60);
  expect(get().flags.echeance, 'l’échéance n’a pas tiré sur l’avance du chemin').toBe(true);
  expect(get().scheduledEffects).toHaveLength(0);
}

function scene(id: string): Scene {
  const s = emptyScene('scene-test', 10, 10); s.id = id; s.label = id; return s;
}

describe('l’horloge des chemins réels tire l’échéancier (#668)', () => {
  it('nuit du joueur (`restFlow`) : la modale de repos, Dormir, puis la cascade de nuit tirent l’échéance', () => {
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), scene: emptyScene('scene-test', 10, 10), gameTime: campaignStart() + 20 * 60 });
    const t0 = armeLEcheance();
    get().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    get().fenetreValider('repos');
    expect(get().pendingRest, 'Dormir a été refusé').toBeNull();
    draineCascade(get, 30);
    attendQueLEcheanceTire(t0);
  });

  it('voyage terrestre (`travelFlow`) : la marche du jour tire l’échéance', () => {
    const carte: WorldMap = {
      id: 'c', label: 'c',
      places: [
        { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a' } },
        { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b' } },
      ],
      routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 12, modes: ['pied'], perilDie: 0 }],
    };
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) });
    get().chargerLeProjet({ scenes: [scene('lieu-a'), scene('lieu-b')], entryId: 'lieu-a', worldMap: carte, projet: null });
    set({ gameTime: campaignStart(), flags: {}, scheduledEffects: [] });
    const t0 = armeLEcheance();
    get().partirEnVoyage('r1', 'pied');
    attendQueLEcheanceTire(t0);
  });

  it('voyage fluvial : le jour en barge tire l’échéance et les Tests de Contraction de sa durée (LDB 20 l.200)', () => {
    const gunnar = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar', seed: 11, id: 'r-gunnar' });
    for (const [id, advances, spec] of [['ramer', 50, undefined], ['voile', 45, 'chaland']] as const) {
      const sk = gunnar.skills.find((x) => x.id === id && (x.spec ?? null) === (spec ?? null));
      if (sk) sk.advances = Math.max(sk.advances, advances);
      else gunnar.skills.push({ id, spec, characteristic: skillCharacteristicById(id), advances } as never);
    }
    const reik: WorldMap = {
      id: 'm', label: 'Le Reik',
      places: [
        { id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } },
        { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } },
      ],
      routes: [{ id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 45, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, inns: true, perilDie: 0 }],
    };
    const quai = (id: string) => buildScene({ id, label: id, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });
    seedBattleRng(7);
    const passager = tousLesHerosDeScenario(idsDeTest)[0];
    gunnar.diseases = [contractDisease('verole-de-test', { incubation: 'instant', duration: enJours(5) })!];
    get().fixerLeGroupe([gunnar, passager]);
    get().chargerLeProjet({ scenes: [quai('quai-a'), quai('quai-b')], entryId: 'quai-a', worldMap: reik, projet: null });
    set({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [], flags: {}, scheduledEffects: [] });
    verserEnBourse(get, set, gunnar.id, { gold: 500, silver: 0, brass: 0 });
    const t0 = armeLEcheance();
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const exposes = draineEtapes(get, 80, (etape) => (etape.kind === 'contagion' ? 1 : undefined))
      .filter((etape) => etape.kind === 'contagion').flatMap((etape) => etape.participants!.map((r) => r.id));
    attendQueLEcheanceTire(t0);
    expect(get().pendingCascade).toBeNull();
    expect(exposes).toEqual(Array(Math.ceil((get().gameTime - t0) / 60)).fill(passager.id));
  });

  it('journée de mer (`voyageEnMer/`) : la traversée jusqu’au crépuscule tire l’échéance', () => {
    const mer: WorldMap = {
      id: 'm', label: 'Mer des Griffes',
      places: [
        { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
        { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
      ],
      routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
    };
    set({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 3), worldMap: mer, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 8 * 60, lastUpkeepDay: 0, suspendedCascades: [],
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() },
    } as never);
    const t0 = armeLEcheance();
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    draineCascade(get, 30);
    attendQueLEcheanceTire(t0);
  });
});

/** L'équipage collectif (`CampaignVessel.porteurDeLEquipage`) avance avec l'horloge, sans cycle de fiche, au port comme
 *  en mer ; à quai, chaque journée franchie compte un repas frais. MDG 72 l.34, MDG 75 l.31 ; #4243 */
describe('l’équipage collectif avance avec l’horloge (#4243)', () => {
  /** La cogue de campagne à 15 inscrits, à quai à `escale` ou en mer, dont l'équipage porte `equipage`. */
  function navire(equipage: CampaignVessel['porteurDeLEquipage'], escale?: string): void {
    set({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), scene: emptyScene('scene-test', 10, 10), gameTime: campaignStart(),
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }], porteurDeLEquipage: equipage, ...(escale ? { escale: lieuDeTest(escale) } : {}) },
    });
  }

  it.each([['à quai', 'port'], ['en mer', undefined]] as const)('%s, sa maladie guérit au bout de sa Durée', (_lieu, escale) => {
    navire({ diseases: [contractDisease('verole-de-test', { incubation: 'instant', duration: enJours(2) })!] }, escale);
    get().avancerLeTemps(3 * MINUTES_PER_DAY);
    expect(get().vessel!.porteurDeLEquipage?.diseases ?? []).toEqual([]);
    expect(faitsDe(get().journal)).toContainEqual({ genre: 'maladie', cible: WORLD_STEP_OWNER, camp: 'groupe', id: 'verole-de-test', issue: 'guerie', valeur: -1 });
  });

  it('à quai, son scorbut décompte sa Durée ; en mer aux biscuits, non (MDG 75 l.31)', () => {
    const scorbut = () => maladieAuxDes('carence-de-test', makeRNG(2))!;
    const aux = { joursSansVivreFrais: 30, joursDeSoupe: 0 };
    navire({ diseases: [scorbut()], regimeDeBord: aux }, 'port');
    const avant = get().vessel!.porteurDeLEquipage!.diseases![0].minutesLeft;
    const auPremierMinuit = minutesUntilNext(get().gameTime, 0);
    for (const minutes of [auPremierMinuit + 100, MINUTES_PER_DAY - 100, 600]) get().avancerLeTemps(minutes);
    expect(get().vessel!.porteurDeLEquipage!.diseases![0].minutesLeft).toBe(avant - MINUTES_PER_DAY - 600);
    navire({ diseases: [scorbut()], regimeDeBord: aux }, 'port');
    get().avancerLeTemps(auPremierMinuit + MINUTES_PER_DAY + 600);
    expect(get().vessel!.porteurDeLEquipage!.diseases![0].minutesLeft, 'd’un seul pas').toBe(avant - MINUTES_PER_DAY - 600);
    navire({ diseases: [scorbut()], regimeDeBord: aux });
    get().avancerLeTemps(MINUTES_PER_DAY);
    expect(get().vessel!.porteurDeLEquipage!.diseases![0].minutesLeft).toBe(avant);
  });
});
