import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { shipboardSouls } from './registresDuBord';
import { entreeDeDonnee, entreeDeJalon } from '../engine/journal';
import { redigerLEntree } from '../hote/journal';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { ouvrirLeBanc } from './banc.testkit';
import { coqueDeDescente, buildRiverPlan, hasBatelier } from './etatDeLaDescente';
import { buildRiverDayCascade, runRiverDays, continueRiverDayAfterCascade, reparationDeCommande } from './riverVoyageFlow';
import { hasCondition } from '../engine/conditions';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { applierDe } from './cascade';
import { inexplique, draineCascade } from './cascade.testkit';
import { testeurPrevu } from './jetDeGroupe';
import { composeRollLabel } from './libellesDeJet';
import { t } from '../i18n';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { totalDesBourses } from './bourseFlow';
import { fromBrass, toBrass } from '../engine/money';
import { devisDeTrajet } from './devisDeTrajet';
import { refusDeDepart } from './travelFlow';
import { profilNavalDe } from '../engine/coque';
import { applyEffects } from './effets/effets';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { lotDeCargaison } from './carriers';
import { battleRng, seedBattleRng } from './battleRng';
import { RULE_REF } from '../engine/ruleRefs';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { modificateurDeDifficulte } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { setClotureDeCascade } from './tableDEtape';
import { dispatchCascadeDone } from './combat/clotureDeLaCascade';
import { aucunDe, deFixe, desEnSuite } from '../engine/dice.testkit';
import { garanti } from '../lib/garanti';
import { type MapRoute } from './worldMap';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { equipageDeBarge, perilsAEchouageCertain } from './descente.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { banc, BE_DE_LA_BARGE, get, launch, malus, rateLaDetection, rouvrirLeBanc, savoirFluvial, set, survenir } from './descenteDuFleuve.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

beforeEach(() => rouvrirLeBanc());

describe('buildRiverPlan — la descente exige un batelier et une embarcation', () => {
  beforeEach(() => launch());

  it('construit un plan fluvial (mode barge, coque, état de vent) avec un batelier', () => {
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    expect(plan.mode).toBe('barge-fluviale');
    expect(plan.river).toBeTruthy();
    expect(plan.vehicle!.wounds.max).toBe(60); // coque de barge (vehicles.json : B60)
    expect(['calme', 'leger', 'modere', 'fort', 'tres-fort']).toContain(plan.river!.windForce);
  });

  it('sans batelier (aucune avance Voile/Ramer) → null → repli transport payant', () => {
    const { catalogue } = get();
    const noSailors = equipageDeBarge().map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'ramer' && s.id !== 'voile') }));
    expect(hasBatelier(noSailors, { id: 'voile', spec: 'chaland' }, catalogue)).toBe(false);
    expect(hasBatelier(equipageDeBarge(), { id: 'voile', spec: 'chaland' }, catalogue)).toBe(true);
    set({ party: noSailors });
    const des = vi.spyOn(battleRng(), 'int').mockImplementation(aucunDe.int);
    try {
      expect(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')).toBeNull();
      expect(des).not.toHaveBeenCalled();
    } finally {
      des.mockRestore();
    }
  });

  // LDB 51 l.172
  it('sans navire, le billet d’auteur de la route embarque le groupe chez son transporteur, batelier ou non ; avec le sien, il tient sa barre', () => {
    const route: MapRoute = { ...get().worldMap!.routes[0], billets: { 'barge-fluviale': { price: { pont: 0 }, source: { book: 'livre-de-base', page: 306 } } } };
    expect(coqueDeDescente(get(), route, 'barge-fluviale', get().catalogue)).toBeNull();
    set({ vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest() } });
    try {
      expect(coqueDeDescente(get(), route, 'barge-fluviale', get().catalogue)).toMatchObject({ creatureId: 'barge-fluviale' });
    } finally {
      set({ vessel: null });
    }
  });

  // MSRC 29 l.31, l.47
  it('coque à 0 Blessure + batelier → descente jouée ; sans batelier → repli', () => {
    const r = get().worldMap!.routes[0];
    set({ vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest(), wounds: { current: 0, max: 60 } } });
    try {
      expect(coqueDeDescente(get(), r, 'barge-fluviale', get().catalogue)).toMatchObject({ creatureId: 'barge-fluviale' });
      const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), r, 'barge-fluviale');
      expect(plan).not.toBeNull();
      expect(plan!.vehicle!.wounds.current).toBe(0);
      expect(plan!.vehicle!.navireDeCampagneUid).toBe('navire-1');
      set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'ramer' && s.id !== 'voile') })) });
      expect(coqueDeDescente(get(), r, 'barge-fluviale', get().catalogue)).toBeNull();
      expect(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), r, 'barge-fluviale')).toBeNull();
    } finally {
      set({ vessel: null });
    }
  });
});

it('le devis et la journée lisent le même profil fluvial dans le catalogue de la partie', () => {
  launch();
  const origine = get().catalogue;
  ouvrirLeBanc({ catalogue: origine });
  const trajet = garanti(get().worldMap, 'r-reik', 'carte du voyage').routes[0];
  const catalogueDeLaBarge = (vitesse: number, blessures: number) => catalogueDeTest({
    ...livreDe(origine),
    'vehicles.json': origine['vehicles.json'].map((fiche) => fiche.id === 'barge-fluviale' ? {
      ...fiche,
      hull: { ...fiche.hull!, char: { ...fiche.hull!.char, B: blessures } },
      voies: fiche.voies.map((v) => ({ ...v, m: vitesse })),
    } : fiche),
  });
  const a = catalogueDeLaBarge(8, 60);
  const b = catalogueDeLaBarge(5, 48);
  for (const [catalogue, kmh, max] of [[a, 8, 60], [b, 5, 48], [a, 8, 60]] as const) {
    const getDuVoyage = () => ({ ...get(), catalogue });
    const devis = devisDeTrajet(getDuVoyage(), 'groupe', trajet, lieuDeTest('A'), 'barge-fluviale');
    expect(devis.kmh).toBe(kmh);
    expect(devis.coqueFluviale?.wounds.max).toBe(max);
    const plan = garanti(planDeDescente(getDuVoyage, trajet.id, lieuDeTest('A'), lieuDeTest('B'), trajet, 'barge-fluviale'), trajet.id, 'plan fluvial');
    expect(plan.vehicle?.wounds.max).toBe(max);
    set({ travelPlan: plan });
    buildRiverDayCascade(getDuVoyage, set, trajet);
    expect(get().travelPlan?.river?.day?.baseKm).toBe(kmh * devis.hours);
    expect(get().catalogue).toBe(origine);
  }
});

it.each([[10, [3, 0]], [3000, [1, 0]]])('une descente de %i km en trois Étapes tire une rencontre à chaque Étape que sa journée ouvre, une fois (Lustria 83 l.108, l.131)', (km, tirees) => {
  const origine = get().catalogue, TABLE = 'rencontres-de-descente-de-fixture';
  banc.recomposer(catalogueAvec({
    'tables.json': [{
      type: 'tables', kind: 'tiree', id: TABLE, label: 'Descente', source: { book: 'mort-sur-le-reik-compagnon', page: 20 }, die: { n: 1, sides: 10 }, nature: 'rencontre', lieu: { id: 'riviere' },
      stake: { key: { dataset: 'voyage', kind: 'etape-rencontre' } }, entries: [{ id: 'calme-de-descente', label: 'Calme', min: 1, max: 10, ops: [] }],
    }],
    'profils-de-voyage.json': [{ ...origine['profils-de-voyage.json'][0], id: 'descente-de-fixture', parDefaut: undefined, tablesDEtape: [TABLE], modificateurs: [] }],
  } as never, { ...origine.composition, regles: { ...origine.composition.regles, 'voyage-etapes': true } }));
  const region = regionDeTest('region-de-la-descente'); launch(false, km, { etapes: 3, region: { id: region } });
  set({ worldMap: { ...get().worldMap!, regions: [{ id: region, label: 'Descente', profilDeVoyage: { id: 'descente-de-fixture' as never }, provenanceDuProfilDeVoyage: { maison: 'Banc de la descente.' } }] } });
  const trajet = get().worldMap!.routes[0];
  set({ travelPlan: planDeDescente(get, trajet.id, lieuDeTest('A'), lieuDeTest('B'), trajet, 'barge-fluviale')! });
  expect([0, 1].map(() => buildRiverDayCascade(get, set, trajet).steps.filter((s) => s.table?.tableId === TABLE).length)).toEqual(tirees);
});

it('le vent annoncé, inscrit au jour clos et tiré pour le lendemain suit le catalogue de la descente', () => {
  launch(false, 500);
  const origine = get().catalogue;
  ouvrirLeBanc({ catalogue: origine });
  setClotureDeCascade((done) => dispatchCascadeDone(get, set, done)); // la clôture reste à la descente, `origine` au jeu branché
  const depart = get().gameTime;
  const doc = origine['river-navigation.json'];
  const source = { book: 'livre-de-vent-fluvial', page: 1 };
  const catalogueDuVent = (version: 'A' | 'B') => {
    const ordre = version === 'A' ? ['calme', 'leger', 'modere', 'fort', 'tres-fort'] : ['calme', 'modere', 'leger', 'fort', 'tres-fort'];
    const directions = version === 'A' ? ['arriere', 'cote', 'contraire'] : ['contraire', 'cote', 'arriere'];
    return catalogueDeTest({
      ...livreDe(origine),
      'books.json': [...origine['books.json'], { id: source.book, type: 'books', label: 'Vent fluvial de test', abbr: 'TEST', langue: 'VF', folder: null }],
      'river-navigation.json': {
        ...doc, source,
        windTickDie: { n: 1, sides: 10 }, windTickThreshold: version === 'A' ? 1 : 2, windTicksPerDay: version === 'A' ? 1 : 2,
        windForces: { ...doc.windForces, entries: ordre.map((id, i) => {
          const force = doc.windForces.entries.find((r) => r.id === id)!;
          const label = ['leger', 'modere', 'fort'].includes(id) ? `${force.label} ${version}` : force.label;
          return { ...force, label, min: 2 * i + 1, max: 2 * i + 2, source };
        }) },
        windDirections: { ...doc.windDirections, entries: doc.windDirections.entries.map((bande, i) => {
          const direction = doc.windDirections.entries.find((r) => r.id === directions[i])!;
          return { ...direction, min: bande.min, max: bande.max, source };
        }) },
      },
    });
  };
  const a = catalogueDuVent('A');
  const b = catalogueDuVent('B');
  for (const cat of [a, b, a]) {
    banc.abandonner();
    set({ travelPlan: null, pendingRest: null, pendingCascade: null, gameTime: depart, journal: [] });
    banc.recomposer(cat);
    expect(get().catalogue).toBe(cat);
    expect(catalogueDu({})).toBe(origine);
    const second = cat === b;
    const vent = { force: second ? 'leger' : 'modere', direction: second ? 'contraire' as const : 'arriere' as const };
    const des = vi.spyOn(battleRng(), 'int');
    try {
      des.mockImplementation(desEnSuite([5, 1]).int);
      set({ travelPlan: buildRiverPlan(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale', { cadence: 'jourParJour' })! });
      expect(des, 'le départ ne tire rien').not.toHaveBeenCalled();
      runRiverDays(get, set);
      expect(get().travelPlan!.river).toMatchObject({ windForce: vent.force, windDir: vent.direction, daysAfloat: 0 });
      expect(des.mock.calls).toEqual([[1, 10], [1, 10]]);
      des.mockClear().mockImplementation(aucunDe.int);
      expect(get().journal).toEqual([
        ...([['step.ciel.vent', 5], ['step.windDirection', 1]] as const).map(([cle, de]) => ({ sorte: 'de', nom: null, libelle: t(cle), roll: de, total: de })),
        entreeDeDonnee({ category: 'riverNavigation', id: 'river-navigation' }, { nature: 'ventDuFleuve', force: vent.force, direction: vent.direction })]);
      const cascade = get().pendingCascade!;
      expect(cascade.purpose).toBe('travelDay');
      const nav = cascade.participants[cascade.cursor];
      expect(nav.kind).toBe('fleuveNavigation');
      expect(nav.result ?? null).toBeNull();
      expect(des).not.toHaveBeenCalled();

      des.mockImplementation(desEnSuite([12]).int);
      expect(draineCascade(get)).toEqual(['fleuveNavigation']);
      expect(get().pendingCascade).toBeNull();
      expect(des.mock.calls, 'le soir ne tire pas le lendemain').toEqual([[1, 100]]);
      const jours = get().travelPlan!.log!;
      expect(jours).toHaveLength(1);
      expect(jours[jours.length - 1].river?.vent).toEqual(vent);
      expect(get().pendingRest?.travelHalt).toBe(true);

      const faces = second ? [1, 6, 6] : [1, 2];
      des.mockClear().mockImplementation(desEnSuite(faces).int);
      set({ pendingRest: null });
      runRiverDays(get, set);
      expect(des.mock.calls).toEqual(faces.map(() => [1, 10]));
      expect(get().travelPlan!.river).toMatchObject({ daysAfloat: 1, windForce: second ? 'modere' : 'fort', windDir: vent.direction });
    } finally {
      des.mockRestore();
    }
  }
});

it('applique au même équipage les effets, les malus et le redressement du catalogue de la descente', () => {
  launch(true, 500);
  const initial = get();
  const carte = garanti(initial.worldMap, 'r-reik', 'carte du voyage');
  const trajet = carte.routes[0];
  const origine = initial.catalogue;
  const doc = origine['river-navigation.json'];
  const source = { book: 'livre-des-effets-fluviaux', page: 1 };
  const catalogueDesEffets = (variante: boolean) => catalogueDeTest({
    ...livreDe(origine),
    'books.json': [...origine['books.json'], { id: source.book, type: 'books', label: 'Effets fluviaux de test', abbr: 'TEST', langue: 'VF', folder: null }],
    'river-navigation.json': {
      ...doc, source,
      windForces: { ...doc.windForces, entries: doc.windForces.entries.map((force) => {
        if (force.id === 'leger') return { ...force, source, effet: { ...force.effet, arriere: variante ? { derive: true } : { pourcentage: 25 } } };
        if (force.id === 'fort') return { ...force, source, effet: { ...force.effet, cote: { pourcentage: variante ? 30 : 10, louvoyage: true } } };
        return force;
      }) },
      driftPctOfSpeed: variante ? 40 : 25, driftNavPenalty: variante ? -30 : -10,
      navBaseDifficulty: variante ? 'difficile' : 'intermediaire', tackDifficulty: variante ? 'complexe' : 'accessible',
      savoirVoiesFluvialesDR: variante ? 3 : 1,
      capsize: { removeSailDifficulty: variante ? 'difficile' : 'accessible', rightDifficulty: variante ? 'tresDifficile' : 'accessible',
        rightCumulativePenalty: variante ? -15 : -5, failCritLocation: { id: 'greement' }, source },
      horsDeControle: { navPenalty: variante ? -35 : -20, source },
    },
  });
  const a = catalogueDesEffets(false);
  const b = catalogueDesEffets(true);
  for (const cat of [a, b, a]) {
    banc.abandonner();
    set({ worldMap: { ...carte, params: { ...carte.params, hoursPerDay: 5 } }, party: initial.party,
      gameTime: initial.gameTime, travelPlan: null, pendingRest: null, pendingCascade: null, journal: [] });
    expect(get().catalogue).toBe(origine);
    const getDuVoyage = () => ({ ...get(), catalogue: cat });
    const plan = garanti(planDeDescente(getDuVoyage, trajet.id, lieuDeTest('A'), lieuDeTest('B'), trajet, 'barge-fluviale'), trajet.id, 'plan');
    const river = garanti(plan.river, trajet.id, 'descente');
    const coque = garanti(plan.vehicle, trajet.id, 'coque');
    const jour = (force: string, dir: typeof river.windDir, debris = false) => {
      set({ travelPlan: {
        ...plan, vehicle: { ...coque, characteristics: { ...coque.characteristics, endurance: 20 } },
        river: { ...river, windForce: force, windDir: dir },
      } });
      if (debris) for (const id of ['derive', 'hors-de-controle']) poserSurLaCoqueDuTrajet(banc, id);
      const { steps } = buildRiverDayCascade(getDuVoyage, set, debris ? { ...trajet, riverPerils: [{ perilId: 'debris', chance: 100 }] } : trajet);
      return (kind: CascadeStep['kind']) => garanti(steps.find((s) => s.kind === kind), kind, 'étape du jour');
    };
    const appliquer = (step: CascadeStep, echec?: number) => {
      const etape = echec === undefined ? step : { ...step, result: { roll: 95, target: garanti(step.target, step.id, 'cible'), success: verdictFixe(false), sl: drFixe(echec) } };
      return garanti(applierDe(step.kind), step.kind, 'applier')(getDuVoyage, set, etape, get().party.find((h) => h.id === step.actorId), { steps: [etape], index: 0 });
    };
    const second = cat === b;
    const difficulte = second ? 'difficile' : 'intermediaire';
    const louvoyage = second ? 'complexe' : 'accessible';
    const voile = second ? 'difficile' : 'accessible';
    const redressement = second ? 'tresDifficile' : 'accessible';
    const derive = second ? -30 : -10;
    const horsDeControle = second ? -35 : -20;
    const cumul = second ? -15 : -5;

    const nav = jour('leger', 'arriere')('fleuveNavigation');
    const pilote = garanti(testeurPrevu({ membres: get().party }, { skill: { id: 'voile', spec: 'chaland' } }), nav.actorId, 'pilote');
    expect(nav.actorId).toBe(pilote.id);
    expect(nav.difficulty).toBe(difficulte);
    expect(malus(nav).map((m) => [m.ref, m.value])).toEqual(second ? [[RULE_REF['navigation-derive'], -30]] : []);
    expect(get().travelPlan?.river?.day).toMatchObject({ baseKm: 40, pourcentageDuVent: second ? 0 : 25, forceDrift: second });
    expect(nav.stake).toEqual(stakeRef('voyage', 'fleuve-navigation', { values: { driftKm: second ? 16 : 10, driftPct: second ? 40 : 25 } }, cat));

    const vent = vi.spyOn(battleRng(), 'int').mockImplementation(deFixe(8).int);
    try {
      continueRiverDayAfterCascade(getDuVoyage, set);
      const km = second ? 16 : 50;
      expect(get().travelPlan?.kmDone).toBe(km);
      expect(get().travelPlan?.log).toMatchObject([{ kmFrom: 0, kmTo: km, river: { derive: second, pourcentageDuVent: second ? 0 : 25, vent: { force: 'leger', direction: 'arriere' } } }]);
      expect(get().travelPlan?.river?.windForce).toBe('leger');
    } finally {
      vent.mockRestore();
    }
    banc.abandonner();
    set({ pendingRest: null, pendingCascade: null });
    const etapeDeCote = jour('fort', 'cote');
    const tack = etapeDeCote('fleuveVirementDeBord');
    expect(tack.difficulty).toBe(louvoyage);
    expect(tack.target).toBe(pilote.value + modificateurDeDifficulte(louvoyage, '4e'));
    expect(tack.stake).toEqual(stakeRef('voyage', 'fleuve-louvoyage', { values: { pourcentageDuVent: second ? 30 : 10 } }, cat));
    const navigation = etapeDeCote('fleuveNavigation');
    expect(navigation.actorId).toBe(nav.actorId);
    expect(navigation.target).toBe(pilote.value + modificateurDeDifficulte(difficulte, '4e'));
    expect(get().travelPlan?.river?.day?.forceDrift).toBe(false);
    appliquer(navigation, -2);
    expect(get().travelPlan?.river?.day?.forceDrift).toBe(true);

    const obstacles = jour('leger', 'arriere', true);
    expect(reparationDeCommande(getDuVoyage)?.stake).toEqual(stakeRef('voyage', 'fleuve-reparation-greement', { values: {
      malusDeDerive: derive, malusHorsDeControle: horsDeControle,
    } }, cat));
    const verif = obstacles('fleuveTestDePeril');
    const evitement = garanti(survenir(verif, [], getDuVoyage).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation'), verif.id, 'évitement');
    expect(evitement.difficulty).toBe(difficulte);
    expect(malus(evitement).map((m) => [m.ref, m.value])).toEqual([[RULE_REF['navigation-greement'], horsDeControle]]);
    expect(inexplique(evitement)).toBe(0);

    const greement = jour('tres-fort', 'contraire')('fleuveGreement');
    expect(greement.difficulty).toBe(voile);
    expect(greement.target).toBe(pilote.value + modificateurDeDifficulte(voile, '4e'));
    expect(greement.stake).toEqual(stakeRef('voyage', 'fleuve-preserver-greement', { values: { malusHorsDeControle: horsDeControle } }, cat));
    const chavirage = jour('tres-fort', 'cote')('fleuveChavirage');
    expect(chavirage.difficulty).toBe(voile);
    expect(chavirage.target).toBe(pilote.value + modificateurDeDifficulte(voile, '4e'));
    expect(chavirage.stake).toEqual(stakeRef('voyage', 'fleuve-chavirage', { values: { rounds: 2 } }, cat));
    const premier = garanti(appliquer(chavirage, -6)?.insert?.find((s) => s.kind === 'fleuveRedressement'), chavirage.id, 'premier round');
    expect(premier.difficulty).toBe(redressement);
    expect(premier.stake).toEqual(stakeRef('voyage', 'fleuve-redressement', { values: { nextPenalty: cumul, rounds: 2 } }, cat));
    expect(malus(premier)).toEqual([]);
    const cible = pilote.value + modificateurDeDifficulte(redressement, '4e');
    expect(premier.target).toBe(cible);
    // MSRC 27 l.7
    for (const st of [greement, chavirage, premier, evitement]) expect(st.modsDR, st.kind).toEqual([savoirFluvial(second ? 3 : 1)]);
    // LDB 12 l.13, l.94
    expect(appliquer(premier, 0)?.insert, 'un échec à 0 DR reste un échec').toHaveLength(1);
    const suivant = garanti(appliquer(premier, -6)?.insert?.find((s) => s.kind === 'fleuveRedressement'), premier.id, 'deuxième round');
    expect(suivant.difficulty).toBe(redressement);
    expect(malus(suivant).map((m) => [m.ref, m.value])).toEqual([[RULE_REF['navigation-chavirage'], cumul]]);
    expect(suivant.target).toBe(cible + cumul);
  }
});

describe('devis et départ fluviaux', () => {
  // MSRC 32 l.23, l.25 ; LDB 51 l.178, l.193-195
  it.each([
    { mode: 'barque-fluviale', speed: undefined, kmh: 4, baseKm: 24 },
    { mode: 'barge-fluviale', speed: undefined, kmh: 8, baseKm: 48 },
    { mode: 'barque-fluviale', speed: { 'barge-fluviale': 9, 'barque-fluviale': 7 }, kmh: 7, baseKm: 42 },
    { mode: 'barque-fluviale', speed: { 'barque-fluviale': 0 }, kmh: 0, baseKm: 0 },
  ] as const)('applique au jour la vitesse $kmh du mode $mode annoncée au devis', ({ mode, speed, kmh, baseKm }) => {
    launch(false, 100, { modes: ['barge-fluviale', 'barque-fluviale'], speed });
    const r = get().worldMap!.routes[0];
    const opts = { cadence: 'jourParJour' } as const;

    const devis = devisDeTrajet(get(), 'groupe', r, lieuDeTest('A'), mode, opts);
    expect(devis).toMatchObject({ kmh, hours: 6, passage: null, coqueFluviale: { creatureId: mode } });
    expect(refusDeDepart(get(), r.id, mode, opts)).toBeNull();

    get().partirEnVoyage('r-reik', mode, opts);

    expect(get().travelPlan).toMatchObject({
      mode,
      vehicle: { creatureId: mode, voie: 'fluvial' },
      river: { day: { baseKm } },
    });
    expect(get().pendingCascade?.participants).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'fleuveNavigation' })]));
  });

  it('la barge du groupe reste à son quai pendant un trajet à pied puis sur une barge de route de même type', () => {
    launch(false, 1);
    applyEffects(get, set, [
      { type: 'setVessel', navire: { id: 'barge-fluviale' }, hullMax: 60, hullCurrent: 41 },
      { type: 'ops', on: 'navire', ops: [{ op: 'cargaison', enc: 3 }] },
      { type: 'givePossession', nature: 'vehicule', possession: { type: 'vehicle', id: 'charrette' } },
    ]);
    draineCascade(get);
    const [lot] = get().vessel!.cargo!;
    const [charrette] = get().possessions;
    const bargeAmarree = { uid: get().vessel!.uid, escale: 'A', wounds: { current: 41, max: 60 }, cargo: [lot] };
    expect(get().vessel).toMatchObject(bargeAmarree);
    expect(lotDeCargaison(get(), lot.uid)?.lot).toBe(lot);

    get().partirEnVoyage('r-reik', 'pied');
    draineCascade(get);
    expect(positionDuGroupe(get())?.lieu).toBe('B');
    expect(lotDeCargaison(get(), lot.uid)).toBeUndefined();
    get().deplacerLaCargaison(lot.uid, charrette.uid, 1);
    expect(get().possessions[0].cargo ?? []).toEqual([]);
    expect(get().vessel).toMatchObject(bargeAmarree);

    const carte = get().worldMap!;
    const [route] = carte.routes;
    const maritime: MapRoute = { ...route, modes: ['mer'], voie: { id: 'maritime' } };
    const depuisB = { ...get(), worldMap: { ...carte, routes: [maritime] } };
    expect(refusDeDepart(depuisB, maritime.id, 'mer')).toEqual({ motif: 'pasAQuai' });
    expect(refusDeDepart({ ...depuisB, vessel: { ...get().vessel!, escale: undefined } }, maritime.id, 'mer')).toBeNull();

    const destination = { id: lieuDeTest('C'), label: 'Quai aval', pos: { x: 100, y: 0 }, scene: { id: 'quai-c' } };
    const descente: MapRoute = { ...route, a: route.b, b: { id: destination.id }, aval: { id: destination.id }, modes: ['barge-fluviale'] };
    set({ worldMap: { ...carte, places: [...carte.places, destination], routes: [descente] } });
    const devis = devisDeTrajet(get(), 'groupe', descente, lieuDeTest('B'), 'barge-fluviale');
    expect(devis.coqueFluviale).toMatchObject({ creatureId: 'barge-fluviale' });
    expect(estLeNavireDeCampagne(devis.coqueFluviale, get().vessel)).toBe(false);
    seedBattleRng(9);
    get().partirEnVoyage(descente.id, 'barge-fluviale', { cadence: 'jourParJour' });
    expect(get().travelPlan?.vehicle).toMatchObject({ creatureId: 'barge-fluviale' });
    expect(estLeNavireDeCampagne(get().travelPlan?.vehicle, get().vessel)).toBe(false);
    expect(lotDeCargaison(get(), lot.uid)).toBeUndefined();
    draineCascade(get, 200, () => 1);
    expect(positionDuGroupe(get())?.lieu).toBe(destination.id);
    expect(get().vessel).toMatchObject(bargeAmarree);
  });

  // LDB 51 l.185-187
  it.each([
    { classeId: 'pont', prixParKm: 2 },
    { classeId: 'cabine', prixParKm: 5 },
  ] as const)('facture le tarif $classeId quand aucun batelier ne peut jouer la descente', ({ classeId, prixParKm }) => {
    launch(false, 100);
    const party = get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'ramer' && s.id !== 'voile') }));
    set({ party });
    const prix = 100 * prixParKm * party.length;
    const avant = toBrass(totalDesBourses(party));
    const opts = { classeId } as const;

    const devis = devisDeTrajet(get(), 'groupe', get().worldMap!.routes[0], lieuDeTest('A'), 'barge-fluviale', opts);
    expect(devis).toMatchObject({ kmh: 8, coqueFluviale: null, passage: { classeId, cost: fromBrass(prix) } });

    get().partirEnVoyage('r-reik', 'barge-fluviale', opts);

    expect(get().travelPlan?.mode).toBe('barge-fluviale');
    expect(get().travelPlan?.river).toBeUndefined();
    expect(avant - toBrass(totalDesBourses(get().party))).toBe(prix);
  });
});

// LDB 09 l.30 ; MSRC 28 l.25
describe('jour fluvial sans personne qui sache : les refus sont des entrées `refus`', () => {
  beforeEach(() => launch());

  it('ni Navigation ni réparation du gréement possibles : refus du groupe, relevé sans réparateur ; l’Agilité tient la barre', () => {
    const r = get().worldMap!.routes[0];
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), r, 'barge-fluviale'), r.id, 'plan fluvial');
    set({ travelPlan: plan });
    poserSurLaCoqueDuTrajet(banc, 'derive');
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'ramer' && s.id !== 'voile' && s.id !== 'metier') })) });
    const competence = propulsionsDuNavire(plan.vehicle!.creatureId, plan.vehicle!.upgrades, 'fluvial', get().catalogue)[0].competence;
    const { log, steps } = buildRiverDayCascade(get, set, r);
    const refus = log.filter((e) => e.sorte === 'refus');
    expect(refus).toEqual([
      { sorte: 'refus', raison: { motif: 'reparationNonTentable', reparation: 'greement' } },
      { sorte: 'refus', raison: { motif: 'nonTentable', qui: null, quoi: { skill: competence } } },
    ]);
    expect(steps.map((s) => s.kind)).toContain('fleuveBarreurSansVoile');
    expect(get().travelPlan?.river?.day).toMatchObject({ sansReparateur: true });
    expect(get().travelPlan?.river?.day).not.toHaveProperty('sansBarreur');
  });
});

describe('cascade du JOUR fluvial — tous les jets sont influençables (purpose travelDay)', () => {
  beforeEach(() => launch());

  it('C9 — le départ fluvial nomme le bateau du trajet, en eaux fluviales (#7051)', () => {
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    expect(get().journal.filter((e) => e.sorte === 'jalon')).toEqual([entreeDeJalon({
      flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'Altdorf' }, distance: { valeur: 45, unite: 'km' },
      moyen: { navire: { id: 'vehicle-barge-fluviale', nom: 'Barge fluviale' }, eaux: 'fleuve' },
    })]);
  });

  it('partirEnVoyage(barge) OUVRE une cascade travelDay dont les étapes-jet sont influençables', () => {
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const pc = get().pendingCascade;
    expect(pc?.purpose).toBe('travelDay'); // le jour ne s'auto-résout plus : il ouvre la cascade
    // Au moins une étape-jet influençable (Navigation) est présente dans les participants.
    const jetSteps = pc!.participants.filter((s) => s.target != null);
    expect(jetSteps.length).toBeGreaterThan(0);
    expect(pc!.participants.some((s) => s.kind === 'fleuveNavigation')).toBe(true);
    // La 1ʳᵉ étape porte un jet à lancer (result null tant qu'on n'a pas roulé) → INFLUENÇABLE.
    const cur = pc!.participants[pc!.cursor];
    expect(cur.target).not.toBeNull();
    expect(cur.result ?? null).toBeNull();
  });

  // MSRC 27 l.5-11 ; MDG 54 l.88, l.90
  it.each([
    ['barge-fluviale', { id: 'voile', spec: 'chaland' }, 48],
    ['barque-fluviale', { id: 'ramer' }, 24],
  ] as const)('le navire de campagne %s ouvre le Test de Navigation avec un seul pilote', (vehicleId, competence, baseKm) => {
    const pilote = get().party[0];
    const effectifNominal = entreeDe('vehicles', vehicleId, get().catalogue)!.ship!.crew;
    set({
      party: [pilote],
      vessel: { uid: 'navire-1', vehicleId, jauges: moralDeTest() },
    });
    expect(shipboardSouls(get())).toEqual({ heroes: 1, crew: 0, troupe: 0, total: 1 });
    expect(effectifNominal).toBeGreaterThan(1);

    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });

    expect(get().travelPlan?.vehicle).toMatchObject({ creatureId: vehicleId, navireDeCampagneUid: 'navire-1' });
    expect(get().travelPlan?.river?.day?.baseKm).toBe(baseKm);
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    expect(get().pendingCascade?.participants.find((s) => s.kind === 'fleuveNavigation')).toMatchObject({
      actorId: pilote.id,
      label: composeRollLabel(undefined, t('step.navigation'), { skill: competence }),
    });
  });

  it('tant que la journée est ouverte, `runRiverDays` n’en ouvre pas une seconde (aucune étape doublée)', () => {
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const ouverte = get().pendingCascade!.participants.map((s) => s.id);
    runRiverDays(get, set);
    expect(get().pendingCascade!.participants.map((s) => s.id)).toEqual(ouverte);
  });

  it('le jour affiche le vent + le Test de Navigation une fois la cascade déroulée', () => {
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get);
    const j = get().journal.map((e) => redigerLEntree(e) ?? '').join('\n');
    expect(j).toContain('Vent du jour'); // table des vents (MSRC 28 l.5)
    // ENCHAÎNEMENT : la journée s'achève sur une halte de nuit OU l'arrivée (45 km ≈ une journée de barge).
    expect(get().pendingRest || positionDuGroupe(get())?.lieu === 'B').toBeTruthy();
  });

  it('sur une barque, le rameur tient la Navigation (MSRC 27 l.7)', () => {
    launch(false, 45, { modes: ['barque-fluviale', 'pied'] });
    get().partirEnVoyage('r-reik', 'barque-fluviale', { cadence: 'jourParJour' });
    const pc = get().pendingCascade!;
    expect(pc.participants.find((s) => s.kind === 'fleuveNavigation')?.label).toBe(composeRollLabel(undefined, t('step.navigation'), { skill: { id: 'ramer' } }));
  });

  it('un pilote doté de Savoir (Voies fluviales) le voit nommé au Test de Navigation (+1 DR, MSRC 27 l.7)', () => {
    launch(true);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    expect(garanti(get().pendingCascade?.participants.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation').modsDR).toEqual([savoirFluvial(1)]);
  });

  it('le navire de campagne trop chargé perd 1 DR par tranche de 10 %, la barge louée non (MSRC 32 l.31)', () => {
    const navigation = (enc?: number) => {
      launch(false, 45);
      if (enc !== undefined) {
        applyEffects(get, set, [
          { type: 'setVessel', navire: { id: 'barge-fluviale' }, hullMax: 60 },
          { type: 'ops', on: 'navire', ops: [{ op: 'cargaison', enc }] },
        ]);
        draineCascade(get);
      }
      get().partirEnVoyage('r-reik', 'barge-fluviale');
      return garanti(get().pendingCascade?.participants.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation').modsDR;
    };
    const contenance = garanti(profilNavalDe({ bodyShape: 'vehicule', creatureId: 'barge-fluviale' }, get().catalogue)?.capacity, 'barge-fluviale', 'contenance');
    expect(navigation(contenance * 0.5)).toBeUndefined();
    expect(navigation(contenance * 1.25)).toEqual([expect.objectContaining({ dr: -2, famille: 'circonstance', ref: { category: 'riverNavigation', id: 'river-navigation' } })]);
    expect(navigation()).toBeUndefined();
  });
});

/**
 * GOLDEN RNG (à graine fixe) : la mise en scène en cascade ne change RIEN aux issues RAW — km
 * parcourus, Dégâts de coque et état fluvial FIGÉS par graine (probe) : seed 7/45km → 12 km,
 * coque 60/60 ; seed 9 + débris → 12 km, coque 48/60 ; seed 3 + Très fort de côté (chavirage)
 * → 12 km (dérive), coque 60/60, non coulé.
 */
describe('GOLDEN — km / Dégâts de coque figés à graine égale', () => {
  it('seed 7 / 45 km / sans Savoir → 12 km, coque intacte, halte de nuit', () => {
    launch(false, 45);
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get);
    const plan = get().travelPlan!;
    expect(plan.kmDone).toBe(12);
    expect(plan.vehicle!.wounds.current).toBe(60);
    expect(plan.river!.daysAfloat).toBe(1);
    expect(get().pendingRest).toBeTruthy(); // halte de nuit (45 km non atteints en un jour)
  });

  it('seed 9 / débris (chance 100 %) → 12 km, coque 48/60 (deux chocs de 10 Dégâts, le BE de la coque déduit de chacun, MSRC 29 l.5)', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    seedBattleRng(9);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get);
    const plan = get().travelPlan!;
    expect(plan.kmDone).toBe(12);
    expect(plan.vehicle!.wounds.current).toBe(60 - 2 * (10 - BE_DE_LA_BARGE));
    expect(get().journal.map((e) => redigerLEntree(e) ?? '').join('\n')).toContain('Débris');
  });

  it('seed 3 / Très fort de côté → chavirage joué, dérive 12 km, coque 60/60, non coulé', () => {
    launch(false, 45);
    seedBattleRng(3);
    const plan0 = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan0, river: { ...plan0.river!, windForce: 'tres-fort', windDir: 'cote' } }, journal: [] });
    runRiverDays(get, set);
    // Chavirage évité : aucun Round de redressement inséré. MSRC 28 l.24
    expect(draineCascade(get)).toEqual(['fleuveNavigation', 'fleuveChavirage']);
    const plan = get().travelPlan!;
    expect(hasCondition(plan.vehicle!, 'naufrage', get().catalogue)).toBe(false);
    expect(plan.kmDone).toBe(12); // dérive = 25 % de la vitesse de base
    expect(plan.vehicle!.wounds.current).toBe(60);
  });
});

it('l’évitement et les Dégâts d’échouage suivent le catalogue de la même descente', () => {
  launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
  const origine = get().catalogue;
  const trajet = get().worldMap!.routes[0];
  const plan = planDeDescente(get, trajet.id, lieuDeTest('A'), lieuDeTest('B'), trajet, 'barge-fluviale')!;
  const navigation = origine['river-navigation.json'];
  const perils = origine['river-perils.json'];
  const debris = perils.perils.find((peril) => peril.id === 'debris')!;
  const catalogueDuPeril = (variante: boolean) => catalogueDeTest({
    ...livreDe(origine),
    'river-navigation.json': { ...navigation, echouage: { ...navigation.echouage, hullDamage: variante ? 7 : 12 } },
    'river-perils.json': { ...perils, perils: [{ ...debris, label: variante ? 'Arbres charriés' : 'Débris flottants',
      echec: variante ? { hullHits: 3, damagePerHit: 6 } : { hullHits: 2, damagePerHit: 10 } }, ...perilsAEchouageCertain(origine).perils.filter((p) => p.id === 'eaux-peu-profondes')] },
  });
  const a = catalogueDuPeril(false);
  const b = catalogueDuPeril(true);
  for (const cat of [a, b, a]) {
    banc.recomposer(cat);
    set({ travelPlan: structuredClone(plan) });
    const variante = cat === b;
    const coque = () => get().travelPlan!.vehicle!.wounds.current;
    const avant = coque();
    const { steps } = buildRiverDayCascade(get, set, trajet);
    const peril = steps.find((step) => step.kind === 'fleuveTestDePeril')!;
    expect(peril.label).toBe(variante ? 'Arbres charriés' : 'Débris flottants');
    const [evitement] = survenir(peril).ouvertes;
    expect(evitement.kind).toBe('fleuvePerilNavigation');
    expect(evitement.stake).toMatchObject({ values: variante ? { hits: 3, damagePerHit: 6 } : { hits: 2, damagePerHit: 10 } });
    const rate = { ...evitement, result: { roll: 99, target: evitement.target!, sl: drFixe(-3), success: verdictFixe(false) } };
    applierDe(rate.kind)!(get, set, rate, get().party[0], { steps: [rate], index: 0 });
    const apresCollision = avant - (variante ? 3 * (6 - BE_DE_LA_BARGE) : 2 * (10 - BE_DE_LA_BARGE));
    expect(coque()).toBe(apresCollision);
    const echouage = (variante ? 7 : 12) - BE_DE_LA_BARGE;
    expect(rateLaDetection().applique).toContainEqual(expect.objectContaining({
      sorte: 'fait', source: { libelle: t('fleuve.sourceEchouage') }, fait: expect.objectContaining({ genre: 'blessures', valeur: -echouage }),
    }));
    expect(coque()).toBe(apresCollision - echouage);
  }
});
