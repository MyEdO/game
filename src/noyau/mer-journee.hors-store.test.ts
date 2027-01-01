/** La journée en mer : le plan de traversée, sa cascade, sa clôture et sa chronique. */
import { garanti } from '../lib/garanti';
import type { CielEcrit } from '../data/schemas/grammaire/valeurs/meteo';
import type { CielDeMer } from '../engine/ciel';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { rangeeDeVoyage, TABLES_DE_VOYAGE } from '../engine/travelTables';
import { CALENDRIER_DE_FIXTURE } from '../engine/profilsDeVoyageDeTest.testkit';
import { windForces } from '../engine/navigationAuVent';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { buildSeaPlan } from './voyageEnMer/traversee';
import { runSeaDay, continueSeaDayAfterCascade, continueSeaDayAfterExhaustion } from './voyageEnMer/journee';
import { damageVesselHull, healVesselHull } from './voyageEnMer/coque';
import type { SeaVoyageState } from './voyageEnMer/etat';
import type { MapRoute } from './worldMap';
import { battleRng, seedBattleRng } from './battleRng';
import { lotsDeCale } from '../engine/caleDeTest.testkit';
import { reprendreLeVoyage, type TravelRecapDay } from './travelFlow';
import { noteEvent } from './evenementDuJour';
import { voyageEnVue } from './voyageEnVue';
import { applyEffects } from './effets/effets';
import { dayIndex, EPOCH_YEAR, fromDate, joursParSemaine, MINUTES_PER_DAY, semainesCompletes } from '../engine/clock';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { seaMilesPerDay } from '../engine/seaNavigation';
import { entreeDeDonnee } from '../engine/journal';
import type { RecapEvent } from './recapLine';
import { hullNavalTraits } from '../engine/navalTraits';
import { aucunDe, desEnSuite } from '../engine/dice.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { freshState, get, set, banc, stepCascade, cataloguesDuJour, estLaMeteo, poserLeBancDeMer } from '../voyageEnMer.testkit';

poserLeBancDeMer();

it('le départ, son annonce et les crans du lendemain lisent le catalogue du voyage', () => {
  const origine = get().catalogue;
  for (const { version, cat, ordre } of cataloguesDuJour()) {
    banc.abandonner();
    freshState();
    set({
      pendingSeaActivities: null, vessel: { ...get().vessel!, daysToEvent: 5 },
      party: get().party.map((h, i) => i === 0 ? { ...h, skills: [...h.skills, { id: 'voile', spec: 'cogue', characteristic: 'agilite' as const, advances: 10 }] } : h),
    });
    const getDuVoyage = () => ({ ...get(), catalogue: cat });
    const a = version === 'A';
    const weather: CielDeMer = a
      ? { precipitations: 'aucune', temperature: 'froide', visibilite: 'degage', vent: 'legere-brise' }
      : { precipitations: 'legeres', temperature: 'chaude', visibilite: 'brume', vent: 'brise-fraiche' };
    const windFrom = a ? 'nord' : 'sud';
    expect(get().catalogue).toBe(origine);
    expect(windForces(cat)).toEqual(ordre);
    const des = vi.spyOn(battleRng(), 'int');
    try {
      des.mockImplementation(desEnSuite([6, 8, 2, 6, 7]).int);
      const plan = buildSeaPlan(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      expect(des, 'le départ ne tire rien').not.toHaveBeenCalled();
      set({ travelPlan: plan });
      runSeaDay(getDuVoyage, set);
      expect(des, 'un dé par axe, un pour la direction').toHaveBeenCalledTimes(5);
      expect(get().travelPlan!.sea).toMatchObject({ weather, windFrom, heading: 'est' });
      des.mockClear().mockImplementation(aucunDe.int);
      expect(get().travelPlan!.sea!.lines, 'la météo ne s’inscrit qu’au journal').toEqual([]);
      expect(get().journal.filter(estLaMeteo)).toEqual([entreeDeDonnee({ category: 'weather', id: 'mer-des-griffes' }, { nature: 'meteoEnMer', meteo: weather, ventDe: windFrom, cap: 'est' })]);
      const cascade = get().pendingCascade!;
      const choix = cascade.participants[cascade.cursor];
      expect(choix).toMatchObject({ id: 'merProgressionChoix', kind: 'merProgressionChoix' });
      expect(choix.options?.map((option) => option.key)).toEqual(['crew', 'nav']);
      expect(des).toHaveBeenCalledTimes(0);

      banc.abandonner();
      const duMatin = get().travelPlan!;
      set({ pendingCascade: null, travelPlan: { ...duMatin, sea: { ...duMatin.sea!, daysAtSea: joursParSemaine() - 1, milesToday: 0 } } });
      continueSeaDayAfterExhaustion(getDuVoyage, set);
      expect(des, 'le soir ne tire pas le lendemain').not.toHaveBeenCalled();
      expect(get().pendingSeaActivities?.day).toMatchObject({ kmFrom: 0, kmTo: 0, sea: { meteo: weather, windFrom, heading: 'est' } });
      const faces = a ? [5, 2, 8, 1, 2, 6] : [5, 2, 8, 1, 7, 6, 7];
      des.mockClear().mockImplementation(desEnSuite(faces).int);
      set({ pendingSeaActivities: null, pendingRest: null });
      runSeaDay(getDuVoyage, set);
      expect(des).toHaveBeenCalledTimes(faces.length);
      expect(get().travelPlan!.sea).toMatchObject({
        daysAtSea: joursParSemaine(), windFrom: a ? 'ouest' : 'sud',
        weather: { precipitations: 'aucune', temperature: 'mediane', visibilite: a ? 'brume' : 'degage', vent: a ? 'brise-fraiche' : 'calme-plat' },
      });
    } finally {
      des.mockRestore();
    }
  }
});

describe('buildSeaPlan — appareillage sur le navire de campagne', () => {
  beforeEach(freshState);

  it('exige un navire de campagne ; la coque de trajet repart des Blessures PERSISTÉES (#30)', () => {
    set({ vessel: null } as never);
    expect(planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])).toBeNull();
    freshState();
    set({ vessel: { ...get().vessel!, wounds: { current: 20, max: 50 } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    expect(plan.mode).toBe('mer');
    expect(plan.sea!.heading).toBe('est');
    expect(plan.vehicle!.wounds.current).toBe(20); // Blessures de coque persistantes
  });

  it('jette sans défaut silencieux si la route mer n\'a pas de seaHeading (#416, pit #408)', () => {
    expect(() => planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), { id: 'mer', km: 550 })).toThrow(/seaHeading/);
  });

  it('la traversée en vue compte en milles, la distance de la route telle quelle (MDG 78 l.56-78)', () => {
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
    expect(voyageEnVue(get())).toMatchObject({ voie: 'maritime', unite: 'milles', km: 550, fait: 0 });
  });
});

describe('#296 — state.vessel SOURCE UNIQUE de la coque de trajet (non-divergence)', () => {
  beforeEach(freshState);

  it('un Dégât de coque en cours de traversée se lit IDENTIQUEMENT sur vessel (damageVesselHull)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: plan });
    damageVesselHull(get, set, get().travelPlan!.vehicle!, 12, { label: 'Écueil' });
    expect(get().vessel!.wounds!.current).toBe(get().travelPlan!.vehicle!.wounds.current);
    expect(get().vessel!.wounds!.current).toBe(plan.vehicle!.wounds.max - 8);
    healVesselHull(get, set, get().travelPlan!.vehicle!, 3, { label: 'Calfatage' });
    expect(get().vessel!.wounds!.current).toBe(get().travelPlan!.vehicle!.wounds.current);
    expect(get().vessel!.wounds!.current).toBe(plan.vehicle!.wounds.max - 5);
  });

  it('reprise après une interruption (combat naval) : la coque de trajet, périmée, est RECHARGÉE depuis vessel.wounds — la reprise n’écrase plus le writeback du combat', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, interrupted: true } }); // voyage interrompu, coque de trajet = état D'AVANT combat
    const intactMax = plan.vehicle!.wounds.max;
    // `finalizeBattle` (combat/finDeCombat.ts) a déjà écrit la fin du combat naval sur `vessel.wounds` — la copie
    // de travail embarquée dans `travelPlan.vehicle` n'a pas bougé (objet distinct de la coque de bataille).
    set({ vessel: { ...get().vessel!, wounds: { current: intactMax - 15, max: intactMax } } });
    expect(get().travelPlan!.vehicle!.wounds.current).not.toBe(intactMax - 15); // toujours périmée avant la reprise
    reprendreLeVoyage(get, set);
    // Le rechargement a eu lieu AVANT que `runSeaDay` ne reprenne — aucun Dégât ultérieur ne peut avoir
    // déjà écrasé vessel avec l'ancienne valeur (c'était le bug caché du #296).
    expect(get().vessel!.wounds!.current).toBe(intactMax - 15);
  });

  it('#308 — effet adjustVessel (valeur ABSOLUE d\'auteur) pendant une traversée active : travelPlan.vehicle et vessel restent d\'accord', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: plan });
    applyEffects(get, set, [{ type: 'adjustVessel', hullCurrent: 12, hullMax: plan.vehicle!.wounds.max }]);
    expect(get().vessel!.wounds!.current).toBe(12);
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(12);
  });

  it('la journée close ne porte que le DELTA de coque ; après un soin, la coque vive suit et la chronique du jour clos garde son delta', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const hull0 = get().travelPlan!.vehicle!.wounds.current;
    damageVesselHull(get, set, get().travelPlan!.vehicle!, 14, { label: 'Écueil' });
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      if (!get().pendingCascade) break;
      stepCascade();
    }
    const day = get().travelPlan!.log!.slice(-1)[0]!;
    expect(day.sea!.hullDelta).toBe(-10); // ce que la journée a coûté à la coque
    // Réparation APRÈS la clôture : la surface vive suit, et la chronique du jour clos garde son delta.
    healVesselHull(get, set, get().travelPlan!.vehicle!, 10, { label: 'Calfatage' });
    expect(get().vessel!.wounds!.current).toBe(hull0);
    expect(day.sea!.hullDelta).toBe(-10);
  });
});

describe('journée en mer — la journée est UNE cascade `purpose:travelDay` (#275 Ronde 2 cran 3)', () => {
  beforeEach(freshState);

  it('partirEnVoyage(mer) déroule la journée : Progression et Orientation sont des étapes de la cascade ; la nuit = halte de repos', () => {
    const kinds: string[] = [];
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    // La cascade se déroule étape par étape — garde-fou 30 pas (événements/crises possibles).
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur) kinds.push(cur.kind);
      stepCascade();
    }
    expect(kinds).toContain('equipage-progression'); // Test quotidien de Progression (MDG 73 l.7, MDG 78 l.77)
    expect(kinds).toContain('equipage-orientation'); // « un Test par jour de voyage » (MDG 64 l.7)
    expect(get().pendingRest).toBeTruthy(); // halte de nuit — machinerie de repos EXISTANTE
    expect(get().travelPlan!.sea!.daysAtSea).toBe(1);
    // La journée de mer s'arrête au CRÉPUSCULE (18:00) : la nuit de sommeil (halte) enjambe minuit —
    // un seul franchissement de jour par cycle jour+nuit (l'entretien s'y résout, après le repas).
    expect(get().gameTime).toBe(18 * 60); // départ 08:00 jour 0 → crépuscule du même jour
  });
});

describe('progression — cause « encalminé »/« affalé » pilotée par la STRUCTURE (sailsDown / m===null), pas par le libellé FR du vent', () => {
  beforeEach(freshState);

  // Mer calme (calme-plat → cellule `encalmine` sur TOUS les aspects, MDG 63 l.117) → eff.m === null,
  // indépendamment de `sailsDown` (posé par un jour de vent violent PRÉCÉDENT, ne dépend pas de la météo courante).
  function planAtProgression(sailsDown: boolean) {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const sea = { ...plan.sea!, weather: { ...plan.sea!.weather, vent: 'calme-plat' as const }, sailsDown };
    set({ travelPlan: { ...plan, sea } });
  }

  it('mer calme (eff.m === null), voiles NON affalées → cause « encalminé »', () => {
    planAtProgression(false);
    runSeaDay(get, set);
    expect(get().travelPlan!.sea!.causeDuJour).toMatchObject({ cause: 'encalmine' });
  });

  it('voiles affalées (sailsDown), MÊME mer calme → cause « affalé » (la structure prime sur le libellé du vent)', () => {
    planAtProgression(true);
    runSeaDay(get, set);
    expect(get().travelPlan!.sea!.causeDuJour).toMatchObject({ cause: 'affale' });
  });
});

describe('voiles affalées sans ancre : la dérive est créditée le long du trajet (MDG 63 l.130, l.98-106)', () => {
  function derive(windFrom: 'ouest' | 'est' | 'nord', upgrades?: { id: string }[], cadence: 'jourParJour' | 'commande' = 'jourParJour'): { miles: number; cause: SeaVoyageState['causeDuJour'] } {
    freshState();
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence })!;
    const vehicle = upgrades ? { ...plan.vehicle!, upgrades } : plan.vehicle!;
    set({ travelPlan: { ...plan, vehicle, kmDone: 100, sea: { ...plan.sea!, windFrom, sailsDown: true } } });
    runSeaDay(get, set);
    return { miles: get().travelPlan!.sea!.milesToday, cause: get().travelPlan!.sea!.causeDuJour };
  }

  it('cap est : vent d’ouest → vers l’avant, vent d’est → vers l’arrière, vent du nord → nul ; même dérive', () => {
    const arriere = derive('ouest');
    const face = derive('est');
    const lateral = derive('nord');
    expect(hullNavalTraits(get().travelPlan!.vehicle!).some((r) => r.id === 'ancre')).toBe(false);
    expect(arriere.miles).toBeGreaterThan(0);
    expect(face.miles).toBe(-arriere.miles);
    expect(lateral.miles).toBe(0);
    expect([arriere.cause, face.cause, lateral.cause]).toEqual([
      { cause: 'affale', derive: arriere.miles, vent: 1 }, { cause: 'affale', derive: arriere.miles, vent: -1 }, { cause: 'affale', derive: arriere.miles, vent: 0 },
    ]);
  });

  const ANCRE = [{ id: 'ancre' }];
  const choixDeLAncre = () => get().pendingCascade?.participants.find((e) => e.kind === 'mer-ancre-ou-derive');

  it.each([
    ['ouest', 'derive', 'Le vent pousse le navire de'], ['est', 'ancre', 'Le vent repousse le navire de'],
  ] as const)('une Ancre à bord, vent d’%s : le groupe choisit, à l’office « %s »', (vent, office, detail) => {
    const { milles, cause } = { milles: Math.abs(derive(vent).miles), cause: get().travelPlan!.sea!.causeDuJour };
    expect(choixDeLAncre(), 'sans Ancre, nul choix').toBeUndefined();
    for (const key of ['ancre', 'derive']) {
      expect(derive(vent, ANCRE).cause, 'rien avant le choix').toBeUndefined();
      const etape = choixDeLAncre()!;
      expect(etape.options!.map((o) => o.key)).toEqual(['ancre', 'derive']);
      expect(etape.defaultChoice).toBe(office);
      expect(etape.options![1].detail).toContain(`${detail} ${milles} milles`);
      avanceEtapeCascade(get, undefined, () => key);
      const { milesToday, causeDuJour } = get().travelPlan!.sea!;
      expect([milesToday, causeDuJour]).toEqual(key === 'ancre' ? [0, { cause: 'affale', ancre: true }] : [vent === 'ouest' ? milles : -milles, cause]);
    }
  });

  it('en traversée commandée, l’option d’office se joue : dériver vers la destination, jeter l’Ancre contre le vent', () => {
    const progression = () => get().travelPlan!.log!.slice(-1)[0].sea!.progression;
    derive('ouest', ANCRE, 'commande');
    expect(progression()).toMatchObject({ cause: 'affale', vent: 1 });
    derive('est', ANCRE, 'commande');
    expect(progression()).toEqual({ cause: 'affale', ancre: true });
  });

  it('une dérive qui ne change rien à la route ne se demande pas : l’Ancre est jetée', () => {
    expect(derive('nord', ANCRE)).toEqual({ miles: 0, cause: { cause: 'affale', ancre: true } });
    expect(choixDeLAncre()).toBeUndefined();
  });
});

// MDG 63 l.130, l.134 ; sea-navigation.json `vent.encalmine.maison` (#6869)
describe('le jour de mer clos porte la cause de sa Progression dans son chrome, la distance dans kmFrom/kmTo', () => {
  beforeEach(freshState);

  /** Le jour dont l'état naval passe par `poser`, joué jusqu'à la halte du soir ; rend son relevé. */
  function jourClos(poser: (sea: SeaVoyageState) => Partial<SeaVoyageState>, upgrades?: { id: string }[]) {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, ...(upgrades ? { vehicle: { ...plan.vehicle!, upgrades } } : {}), kmDone: 100, log: [{ kmFrom: 0, kmTo: 100, hours: 24, lines: [] }], sea: { ...plan.sea!, ...poser(plan.sea!) } } });
    runSeaDay(get, set);
    for (let i = 0; i < 80 && get().pendingCascade && !get().pendingRest; i++) stepCascade();
    expect(get().pendingRest, 'prémisse : le jour se clôt sur la halte').toBeTruthy();
    return get().travelPlan!.log![1];
  }

  it('encalminé sans ancre : la cause porte la dérive au courant de la donnée, et le jour ne gagne aucun mille (C8-a)', () => {
    const origine = get().catalogue;
    const navigation = garanti(origine['sea-navigation.json'], 'sea-navigation.json', 'document');
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'sea-navigation.json': { ...navigation, vent: { ...navigation.vent, encalmine: { ...navigation.vent.encalmine, currentM: 3 } } } }));
    const jour = jourClos((sea) => ({ weather: { ...sea.weather!, vent: 'calme-plat' } }));
    expect(jour.sea!.progression).toEqual({ cause: 'encalmine', derive: Math.round(seaMilesPerDay(3, true, 0, get().catalogue)) });
    expect(jour.kmTo).toBe(jour.kmFrom);
  });

  it('encalminé, son embarcation de bord le remorque au Mouvement 1 (MDG 63 l.136)', () => {
    const jour = jourClos((sea) => ({ weather: { ...sea.weather!, vent: 'calme-plat' } }), [{ id: 'embarcation-de-bord' }]);
    expect(jour.sea!.progression).toEqual({ cause: 'remorque' });
    const [avance, aUn] = [jour.kmTo - jour.kmFrom, seaMilesPerDay(1, true, 0, get().catalogue)];
    expect(avance).toBeGreaterThan(0);
    expect(Math.abs(avance / aUn - 1), 'dix pour cent par DR, du Mouvement 1').toBeLessThan(1);
  });

  it('affalé sous un vent de face : la cause porte la dérive et le vent, et le jour recule d’autant (C8-b)', () => {
    const jour = jourClos(() => ({ windFrom: 'est', sailsDown: true }));
    expect(jour.sea!.progression).toEqual({ cause: 'affale', derive: jour.kmFrom - jour.kmTo, vent: -1 });
    expect(jour.kmTo).toBeLessThan(jour.kmFrom);
  });
});

describe('Clôture du jour de mer — le récap porte les events, `travelPlan.evenements` se vide (#371 LOT 4, #4005)', () => {
  beforeEach(freshState);

  it('`continueSeaDayAfterCascade` : le `TravelRecapDay` (`travelPlan.log`) porte les events du jour ; le trajet n’en sert plus (pas de fuite au lendemain)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const def = rangeeDeVoyage('bord', 'calme-plat', get().catalogue)!;
    const carried: RecapEvent = { source: { table: TABLES_DE_VOYAGE.bord, id: 'calme-plat' }, title: def.label, text: def.desc, jet: { naturel: 21, effectif: 21 } };
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, milesToday: 5 } } });
    const meteoDuJour = get().travelPlan!.sea!.weather;
    noteEvent(get, set, carried);
    continueSeaDayAfterCascade(get, set);
    draineCascade(get); // les Tests de l'entretien-survie se jouent dans LEUR fenêtre (#1479), la clôture suit
    const log = get().travelPlan!.log!;
    expect(log).toHaveLength(1);
    expect(log[0].events).toEqual([carried]); // la carte du jour porte l'événement
    expect(voyageEnVue(get())!.evenements).toEqual([]); // vidé — pas de fuite au jour suivant
    const [journee] = voyageEnVue(get())!.journees;
    expect([journee.depuis, journee.jusqua], 'le jour clos, en milles exacts').toEqual([0, 5]);
    expect(journee.mer, 'le jour de mer en données : sa météo par axe, le vent, le cap, le bord').toEqual({
      meteo: meteoDuJour, windFrom: expect.any(String), heading: expect.any(String), hullDelta: expect.any(Number),
      morale: expect.any(Number), humeur: expect.any(Number), waterLitres: log[0].sea!.waterLitres, daysLeft: expect.any(Number),
    });
  });
});

describe('#5168 — la chronique du trajet en mer porte chaque journée, celle de l’accostage comprise', () => {
  beforeEach(freshState);

  it.each(([
    ['en haute mer', {}],
    ['contre le courant d’un Détroit (MDG 67 l.43)', { detroit: { id: 'faible' }, courantDuDetroit: 'ouest' }],
  ] as [string, Pick<MapRoute, 'detroit' | 'courantDuDetroit'>][]).flatMap(([eaux, detroit]) => [1, 3, 4, 6].map((graine) => [eaux, graine, detroit] as const)))(
    '%s, graine %i : une journée par jour de mer, chacune où la veille a fini, la dernière au récit de l’arrivée, jusqu’au port', (_eaux, graine, detroit) => {
    seedBattleRng(graine);
    set({ worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], ...detroit }] } });
    // Départ la veille de l'hiver du calendrier de fixture, l'entretien et le Moral à jour à cette date. Le climat
    // imposé au navire (MDG 79 l.73) tient la mer et la cale pleine nourrit le bord : ni Exposition, ni tempête, ni
    // faim qui retienne la traversée. Navigateur aguerri : #5168, MDG 64 l.27.
    const { debut } = CALENDRIER_DE_FIXTURE.hiver;
    const t = fromDate({ annee: EPOCH_YEAR, mois: debut.mois, jour: debut.jour, heure: 8, minute: 0 }, get().catalogue) - MINUTES_PER_DAY;
    const merTenue: CielEcrit = { precipitations: { id: 'aucune' }, temperature: { id: 'mediane' }, visibilite: { id: 'degage' }, vent: { id: 'vent-modere' } };
    set({ gameTime: t, lastUpkeepDay: dayIndex(t), vessel: {
      ...get().vessel!, jauges: { ...moralDeTest({ semaine: semainesCompletes(dayIndex(t), get().catalogue) }), 'humeur-de-manann': { score: 1000 } }, daysToEvent: 99,
      meteosImposees: [{ label: 'Mer tenue de fixture', jusqua: t + 400 * MINUTES_PER_DAY, meteo: merTenue }],
      waterLitres: 100_000, provisions: lotsDeCale({ 'ration-nourriture-preservee': 10_000 }, t),
    } });
    set({ party: get().party.map((h, i) => i === 0 ? { ...h, shipRole: 'navigateur' as const, skills: [...h.skills, { id: 'orientation', characteristic: 'intelligence' as const, advances: 60 }] } : h) });
    const journees: TravelRecapDay[] = [];
    banc.subscribe((s, p) => {
      const avant = p.travelPlan?.log ?? [];
      const apres = s.travelPlan?.log ?? [];
      if (apres.length > avant.length) journees.push(...apres.slice(avant.length));
      else if (s.travelRecap && s.travelRecap !== p.travelRecap) journees.push(...s.travelRecap.days);
    });
    get().partirEnVoyage('r1', 'mer', { cadence: 'commande' });
    for (let i = 0; i < 3000 && get().travelPlan; i++) {
      if (get().pendingCascade) avanceEtapeCascade(get);
      else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
      else if (get().pendingRest) get().fenetreValider('repos');
      else break;
      banc.reprendreTout();
    }
    expect(get().travelPlan, 'la traversée a accosté').toBeNull();
    expect(get().pendingShoreLeave?.to.id).toBe(lieuDeTest('B'));
    expect(get().travelRecap).toMatchObject({ status: 'arrived', depart: lieuDeTest('A'), arrivee: lieuDeTest('B'), route: 'r1' });
    expect(get().travelRecap!.days, 'le récit de l’arrivée porte la journée de l’accostage').toHaveLength(1);
    expect(journees.length).toBeGreaterThanOrEqual(3);
    journees.forEach((jour, k) => {
      expect(jour.kmFrom, `jour ${k + 1}`).toBe(k === 0 ? 0 : journees[k - 1].kmTo);
      expect(jour.lines.length, `jour ${k + 1}`).toBeGreaterThan(0);
      expect(jour.sea, `jour ${k + 1}`).toBeTruthy();
    });
    expect(journees[journees.length - 1]).toBe(get().travelRecap!.days[0]);
    expect(journees[journees.length - 1].kmTo, 'la dernière journée finit à l’accostage').toBe(get().travelRecap!.km);
  });
});
