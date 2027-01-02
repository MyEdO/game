import { verserEnBourse } from './bourse.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { composer, regle } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { feedFromMeal } from '../engine/provisions';
import { draineCascade } from './cascade.testkit';
/**
 * Budget d'heures de voyage PAR JOUR CALENDAIRE + portes d'heure de départ + nuit forcée (#340).
 *
 * Le budget RAW de 6 h sans Test (LDB 51 l.195) se compte PAR JOUR, pas par trajet : des trajets à pied
 * ENCHAÎNÉS le même jour cumulent leur budget (l'accumulateur unique `travelDayHours` (état du jeu) keyé sur
 * `dayIndex(gameTime)`) ; l'allure choisie au départ borne la journée, et la marche forcée (case cochée)
 * se teste dès que le cumul dépasse 6 h (un seul Test/jour). Portes maison : départ terrestre/fluvial de l'aube au crépuscule
 * (`voyage-heure-de-depart`), privation de sommeil au jour franchi sans nuit (`voyage-privation-de-sommeil`).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { Scene } from './monde/scene';
import { WorldMap } from './worldMap';
import { maxHoursPerDay } from './devisDeTrajet';
import { sceneLieu } from './lieuDuRepos';
import { campaignStart, dayIndex, duskMinute, MINUTES_PER_DAY } from '../engine/clock';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { stacks } from '../engine/pionsDEtat';
import { applyEffects } from './effets/effets';
import { lesDesA } from './battleRng.testkit';
import { encumbrancePenalties } from '../engine/encumbrance';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();

const hero = (p: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'Hilda', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 20, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: [], movement: 4, ...p,
}) as Combatant);

function sceneA(): Scene { const s = emptyScene('scene-test', 10, 10); s.id = 'lieu-a-scene'; s.label = 'A'; return s; }
function sceneB(): Scene { const s = emptyScene('scene-test', 10, 10); s.id = 'lieu-b-scene'; s.label = 'B'; return s; }
function map(km = 16): WorldMap {
  return { id: 'c', label: 'c', places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a-scene' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b-scene' } },
  ], routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km, modes: ['pied'], perilDie: 0 }] };
}
function setup(km = 16, party: Combatant[] = [hero()]): void {
  banc.setState({ party, gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  get().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap: map(km), projet: null });
  banc.setState({ gameTime: campaignStart() });
}

describe('#340 / #2533 — budget d’heures PAR JOUR CALENDAIRE (LDB 51 l.195)', () => {
  // `LDB 51 l.195` — le groupe ne dépasse le budget que s'il l'a CHOISI au départ (case « marche forcée »).
  it('case NON cochée : un 2ᵉ tronçon le même jour s’arrête au budget de 6 h — halte, aucun Test de marche forcée', () => {
    // À pied, 4 km/h (Mouvement 4). Route 16 km = 4 h par trajet.
    setup(16);

    // Trajet 1 (08:00 → 12:00) : cumul 4 h.
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelDayHours.foot).toBeCloseTo(4, 1);

    // Trajet 2 : il RESTE 2 h au jour — le groupe marche 2 h (8 km) puis fait halte.
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelDayHours.foot).toBeCloseTo(6, 1);
    expect(get().travelPlan?.kmDone).toBeCloseTo(8, 1);
    expect(get().travelDayHours.marched).toBe(false);
    const halte = get().pendingRest!;
    expect(halte.travelHalt).toBe(true);
    expect(halte.travelMarch ?? []).toEqual([]); // aucun Test de Résistance : 6 h n'ont pas été dépassées
  });

  it('case NON cochée, budget du jour déjà épuisé au DÉPART d’un tronçon : nuit sur place, aucun jour de 0 h', () => {
    setup(24);
    get().partirEnVoyage('r1', 'pied'); // 24 km = 6 h : arrivée, budget du jour épuisé
    expect(get().travelDayHours.foot).toBeCloseTo(6, 1);
    const t0 = get().gameTime;
    const sceneArrivee = get().scene?.id;
    get().partirEnVoyage('r1', 'pied');
    expect(get().gameTime).toBe(t0); // aucune minute de marche
    expect(get().travelPlan).toBeNull(); // aucun « Étape 0 »
    expect(get().pendingCascade).toBeNull(); // ni météo ni péripétie d'un jour vide
    expect(get().pendingDeparture?.cause).toBe('budget');
    get().fenetreValider('depart'); // patron de la porte de départ : la nuit se passe SUR PLACE
    const nuit = get().pendingRest!;
    expect(nuit.lieu).toEqual(sceneLieu(get));
    expect(nuit.travelHalt).toBeFalsy();
    expect(get().scene?.id).toBe(sceneArrivee);
  });

  it('case COCHÉE : Test au-delà de 6 h CUMULÉES, un seul par jour', () => {
    setup(16);
    const forcee = maxHoursPerDay(get().worldMap); // ce que la case envoie (`WorldMapView`)
    get().partirEnVoyage('r1', 'pied', { hoursPerDay: forcee }); // 4 h
    expect(get().travelDayHours.marched).toBe(false);

    // Trajet 2 : cumul 8 h > 6 h → marche forcée TESTÉE, marquée pour le jour.
    get().partirEnVoyage('r1', 'pied', { hoursPerDay: forcee });
    expect(draineCascade(get)).toEqual(['marche-forcee']);
    expect(get().travelDayHours.foot).toBeCloseTo(8, 1);
    expect(get().travelDayHours.marched).toBe(true);

    // Trajet 3 : il reste 2 h à l'allure choisie → halte de nuit ; pas de second Test ce jour-là.
    get().partirEnVoyage('r1', 'pied', { hoursPerDay: forcee });
    expect(get().travelDayHours.foot).toBeCloseTo(forcee, 1);
    expect(get().pendingRest?.travelHalt).toBe(true);
    expect(get().pendingRest?.travelMarch ?? []).toEqual([]);
  });

  /** MUTATIONS : `heuresDeRoute` réduit à `prior.foot` ; `overBudget` lu sur `totalFoot` — rouges. */
  it.each([['en selle', { mount: 6 }], ['en véhicule', { roule: 6 }]])('6 h déjà faites %s : le groupe ne repart pas à pied le même jour, sinon en marche forcée, testée : #4827', (_mode, faites) => {
    setup(40);
    const travelDayHours = { day: dayIndex(get().gameTime), foot: 0, mount: 0, marched: false, ...faites };
    banc.setState({ travelDayHours });
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelPlan).toBeNull();
    expect(get().pendingDeparture?.cause).toBe('budget');

    banc.setState({ pendingDeparture: null });
    get().partirEnVoyage('r1', 'pied', { hoursPerDay: 8 });
    expect(get().travelDayHours).toMatchObject({ ...travelDayHours, foot: expect.closeTo(2, 1), marched: true });
    expect(get().pendingRest?.travelMarch).toEqual(['h']);
  });

  it.each([
    ['en selle, huit heures', 'monture', { allure: 'trot', hoursPerDay: 8 }, ['h']],
    ['en voiture, à sa cadence de six heures', 'diligence', {}, []],
  ] as const)('%s : la route fatigue comme à pied, la charge puis la marche forcée ; LDB 51 l.195 ; LDB 61 l.33, l.48 ; MyEdO/game#6409', (_quoi, mode, allure, marcheForcee) => {
    reglerLaPartie('voyage-allures', true);
    const charge = hero({ items: [{ uid: 'enclume', trappingId: null, label: 'Enclume', enc: 7, qualities: [] }] as never });
    setup(200, [charge]);
    const { worldMap } = get();
    banc.setState({
      worldMap: { ...worldMap!, routes: worldMap!.routes.map((r) => ({ ...r, modes: [mode] })) },
      possessions: [{ uid: 'm1', ownerId: 'h', nature: 'bete', ref: { id: 'cheval-de-monte' }, location: { kind: 'avec-son-proprietaire' }, items: [] }],
    });
    verserEnBourse(get, banc.setState, 'h', { gold: 50, silver: 0, brass: 0 });
    const surcharge = encumbrancePenalties(get().party[0], get().catalogue).travelFatigue;
    expect(surcharge, 'prémisse : la charge fatigue').toBeGreaterThan(0);
    get().partirEnVoyage('r1', mode, allure);
    expect([stacks(get().party[0], COND.extenue), get().travelPlan?.land?.marchHeroes ?? get().pendingRest?.travelMarch]).toEqual([surcharge, marcheForcee]);
  });

  it('une monture perdue en route : le jour chevauché est fait, la reprise à pied est la halte : #4827', () => {
    setup(80);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineCascade(get);
    banc.setState({ pendingRest: null, pendingCascade: null, travelDayHours: { day: dayIndex(get().gameTime), foot: 0, mount: 6, marched: false } });
    const { kmDone } = get().travelPlan!;
    banc.setState({ travelPlan: { ...get().travelPlan!, interrupted: true } });
    get().reprendreLeVoyage();
    expect(get().travelPlan!.kmDone).toBe(kmDone);
    expect(get().pendingRest?.travelHalt).toBe(true);
  });

  it('le budget est remis à neuf au jour calendaire suivant', () => {
    setup(16);
    const forcee = maxHoursPerDay(get().worldMap);
    get().partirEnVoyage('r1', 'pied', { hoursPerDay: forcee }); // 4 h
    get().partirEnVoyage('r1', 'pied', { hoursPerDay: forcee }); // cumul 8 h, même jour
    draineCascade(get);
    expect(get().travelDayHours.foot).toBeCloseTo(8, 1);
    const day0 = get().travelDayHours.day;

    // Une nuit jouée fait passer au jour suivant → l'accumulateur repart de zéro au prochain trajet.
    get().reposerLeGroupe(1);
    draineCascade(get);
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelDayHours.day).toBe(dayIndex(get().gameTime));
    expect(get().travelDayHours.day).not.toBe(day0);
    expect(get().travelDayHours.foot).toBeCloseTo(4, 1); // seul le trajet du nouveau jour compte
  });
});

describe('#340 — porte d’heure de départ (terre & fleuve, maison ON par défaut)', () => {
  it('départ à pied de nuit (23:00) → porte « Attendre l’aube » (aucun trajet lancé)', () => {
    setup(16);
    banc.setState({ gameTime: campaignStart() + 15 * 60 }); // 08:00 + 15 h = 23:00 (nuit)
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelPlan).toBeNull();
    expect(get().pendingDeparture).not.toBeNull();
    expect(get().pendingDeparture!.mode).toBe('pied');
    expect(get().pendingDeparture!.dawnAt).toBeGreaterThan(get().gameTime); // prochain départ possible = l'aube

    // « Attendre l'aube » : joue une nuit (repos) et lève la porte.
    get().fenetreValider('depart');
    expect(get().pendingDeparture).toBeNull();
    expect(get().pendingRest).not.toBeNull();
  });

  it('en plein jour (08:00) le départ passe la porte normalement', () => {
    setup(16);
    get().partirEnVoyage('r1', 'pied');
    expect(get().pendingDeparture).toBeNull();
    // trajet court d'un jour → arrivée (plus de plan) ou halte, mais jamais bloqué par la porte.
    expect(get().travelDayHours.foot).toBeGreaterThan(0);
  });

  it('porte débrayable : désactivée, un départ de nuit part directement', () => {
    reglerLaPartie('voyage-heure-de-depart', false);
    setup(16);
    banc.setState({ gameTime: campaignStart() + 15 * 60 });
    get().partirEnVoyage('r1', 'pied');
    expect(get().pendingDeparture).toBeNull();
  });
});

describe('la halte d’un jour de route tombe au soir : LDB 51 l.195 ; MyEdO/game#2552', () => {
  const aLHeure = (heure: number) => campaignStart() - (campaignStart() % MINUTES_PER_DAY) + heure * 60;

  it('un jour de six heures fait halte au crépuscule, sans une heure de route de plus', () => {
    setup(40);
    banc.setState({ gameTime: aLHeure(6) });
    get().partirEnVoyage('r1', 'pied');
    expect(get().gameTime).toBe(aLHeure(0) + duskMinute(get().catalogue));
    expect(get().travelDayHours.foot).toBeCloseTo(6, 1);
    expect(get().travelPlan?.kmDone).toBeCloseTo(24, 1);
    expect(get().pendingRest?.travelHalt).toBe(true);
  });

  it('une arrivée garde l’heure de sa marche', () => {
    setup(16);
    banc.setState({ gameTime: aLHeure(6) });
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelPlan).toBeNull();
    expect(get().gameTime).toBe(aLHeure(10));
  });

  it('une marche qui finit de nuit fait halte à son heure', () => {
    reglerLaPartie('voyage-heure-de-depart', false);
    setup(40);
    banc.setState({ gameTime: aLHeure(17) });
    get().partirEnVoyage('r1', 'pied');
    expect(get().gameTime).toBe(aLHeure(23));
    expect(get().pendingRest?.travelHalt).toBe(true);
  });
});

describe('#340 — nuit forcée (privation de sommeil, maison, défaut ON [arbitrage user 2026-07-11])', () => {
  it('ACTIVÉE PAR DÉFAUT : jour calendaire franchi SANS nuit jouée → +1 Exténué « privation de sommeil »', () => {
    setup(16);
    banc.setState({ gameTime: campaignStart(), lastNightDay: dayIndex(campaignStart()), lastUpkeepDay: dayIndex(campaignStart()) });
    const before = stacks(get().party[0], 'extenue');
    get().avancerLeTemps(24 * 60); // franchit un jour sans dormir
    expect(stacks(get().party[0], 'extenue')).toBeGreaterThan(before);
  });

  it('débrayable : désactivée, franchir un jour sans dormir ne coûte pas d’Exténué', () => {
    banc.recomposer(catalogueDuBanc({ 'voyage-privation-de-sommeil': false }));
    setup(16);
    banc.setState({ gameTime: campaignStart(), lastNightDay: dayIndex(campaignStart()), lastUpkeepDay: dayIndex(campaignStart()) });
    const before = stacks(get().party[0], 'extenue');
    get().avancerLeTemps(24 * 60);
    expect(stacks(get().party[0], 'extenue')).toBe(before);
  });
});

describe('#340 — voguer de nuit (÷2 mer, MDG 78 l.75) câblé sur une règle maison', () => {
  it('la capacité de navigation nocturne est portée par `mer-voguer-de-nuit` (défaut ON)', () => {
    expect(regle('mer-voguer-de-nuit', get().catalogue)).toBe(true); // navire équipé pour la nuit → distance pleine
    reglerLaPartie('mer-voguer-de-nuit', false);
    expect(regle('mer-voguer-de-nuit', get().catalogue)).toBe(false); // OFF → seaMilesPerDay(m, false) applique le ÷2
  });
});

// CRB 038 l.13. Un trajet de nuit n’est pas un jour passé au repos.
it('en 5e le voyage à pied attend le jet de minuit avant les trois heures restantes', () => {
  banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off', 'voyage-heure-de-depart': false } }));
  const h = hero({ wounds: blessuresDeBase(12, 3) });
  feedFromMeal(h);
  setup(16, [h]);
  banc.setState({ gameTime: 23 * 60, lastUpkeepDay: 0 });
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  expect(get().gameTime).toBe(MINUTES_PER_DAY);
  expect(get().pendingCascade?.purpose).toBe('travelDay');
  expect(get().travelPlan).not.toBeNull();
  expect(get().party[0].wounds.current).toBe(3);
  banc.setState({ pendingCascade: structuredClone(get().pendingCascade), travelPlan: structuredClone(get().travelPlan) });
  const jets = draineCascade(get, 20, () => 99);
  expect(jets.filter((k) => k === 'recuperation')).toHaveLength(1);
  expect(get().party[0].wounds.current).toBe(3);
  expect(get().lastUpkeepDay).toBe(1);
  expect(get().gameTime).toBe(MINUTES_PER_DAY + 3 * 60);
  expect(get().travelPlan).toBeNull();
});

// CRB 042 l.53-55, CRB 038 l.13. La perte de sang précède la récupération.
it('en route, deux Rounds puis un effet programmé rendent la main avant le seul entretien de minuit', () => {
  const catalogue = composer(livreDe(get().catalogue), { coeur: '5e', regles: {
    'maladie-mode': 'off', 'voyage-heure-de-depart': false,
  } });
  banc = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const malade = hero({ wounds: blessuresDeBase(12, 1), fate: 0, progression: '5e',
    conditions: [{ id: COND.hemorragique, value: 1 }] });
  const autre = hero({ id: 'autre', wounds: blessuresDeBase(12, 3) });
  [malade, autre].forEach(feedFromMeal);
  setup(16, [malade, autre]);
  banc.setState({ gameTime: 23 * 60, lastUpkeepDay: 0 });
  const suite = { kind: 'effet', effet: { type: 'setFlag', flag: 'arrivee-a-minuit' } } as const;
  applyEffects(get, banc.setState, [{ type: 'delayedEffect', afterMinutes: 60,
    flow: { kind: 'test', test: { characteristic: 'endurance' }, reussite: suite, echec: suite } }]);
  get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  expect(get().gameTime).toBe(23 * 60);
  expect(get().lastUpkeepDay).toBe(0);
  expect(get().party[0].wounds.current).toBe(0);
  const reprendre = () => banc.setState(structuredClone({
    pendingCascade: get().pendingCascade, suspendedCascades: get().suspendedCascades, travelPlan: get().travelPlan,
  }));
  reprendre();
  const jets: string[] = [];
  let pertes = 0;
  lesDesA(1, 95, () => {
    for (let i = 0; i < 30 && get().pendingCascade; i++) {
      const p = get().pendingCascade!;
      if (p.participants[p.cursor]?.kind === 'hemorragieInconscient') {
        expect(get().flags['arrivee-a-minuit']).toBeUndefined();
        expect(get().lastUpkeepDay).toBe(0);
        expect(get().party[0].wounds.current).toBe(0);
        reprendre();
        pertes++;
      }
      jets.push(...draineCascade(get, 1, ({ de }) => (de ? undefined : pertes === 1 ? 10 : 95)));
    }
  });
  expect(jets.filter((k) => ['testDeScene', 'hemorragieInconscient', 'recuperation'].includes(k)))
    .toEqual(['hemorragieInconscient', 'hemorragieInconscient', 'testDeScene', 'recuperation']);
  expect(get().party[0].deces).toEqual({ genre: 'hemorragie' });
  expect(get().flags['arrivee-a-minuit']).toBe(true);
  expect(get().lastUpkeepDay).toBe(1);
  expect(get().gameTime).toBe(MINUTES_PER_DAY + 3 * 60);
  expect(get().suspendedCascades).toHaveLength(0);
  expect(get().travelPlan).toBeNull();
});
