import { idsDeTest } from '../engine/idsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  entreeDeDonnee,
  entreeDeJalon,
  entreeDeSansObjet,
  type EntreeDuJournal,
  entreeDeRefus,
  entreeDeNarration,
} from '../engine/journal';
import { redigerLEntree } from '../hote/journal';
import { describe, it, expect, beforeEach, onTestFinished, vi } from 'vitest';
import { setDesFixes } from '../engine/fixedDie';
import { faitsDe } from '../engine/faits';
import {
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  livreDe,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { fixtureText } from '../i18n/fixtureText';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { shipboardSouls } from './shipCrew';
import {
  coqueDeDescente,
  vitesseDeDescente,
  buildRiverDayCascade,
  buildRiverPlan,
  runRiverDays,
  continueRiverDayAfterCascade,
  continueRiverDayAfterExposure,
  hasBatelier,
  reparationDeCommande,
} from './riverVoyageFlow';
import { hasCondition, stacks } from '../engine/conditions';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { devisDeChantier } from './voyageEnMer/chantier';
import { reparationTemporaireTient } from './voyageEnMer/reparationTemporaire';
import { voyageShip } from './voyageEnMer/coque';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { findRiverPeril } from '../engine/riverNavigation';
import { applierDe } from './cascade';
import { appliquerEnChaine, inexplique, soutienDe, avanceEtapeCascade, cascadeDeTest, draineCascade, draineEtapes, TESTE_DE_TEST } from './cascade.testkit';
import { candidatsDeLEtape, composeRollLabel, libelleDuTeste, testeurPrevu } from './rollSeam';
import { t } from '../i18n';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { feedFromMeal } from '../engine/provisions';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { interpolerLEnjeu, texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { creditBourse, totalDesBourses } from './bourseFlow';
import { fromBrass, toBrass } from '../engine/money';
import { baseHoursPerDay, devisDeTrajet, refusDeDepart } from './travelFlow';
import { profilNavalDe } from '../engine/coque';
import { applyEffects } from './effets/effets';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { lotDeCargaison } from './carriers';
import { battleRng, seedBattleRng } from './battleRng';
import { createHero, skillCharacteristicById } from '../engine/character';
import { RULE_REF } from '../engine/ruleRefs';
import { lignesDe } from '../engine/modLine.testkit';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { refusPersonneNePeutTenter, skillBaseValue, testValue } from '../engine/skills';
import { nomDe } from '../engine/nom';
import { modificateurDeDifficulte } from '../engine/types';
import { buildScene } from './mapSpec';
import type { Combatant, SkillInstance } from '../engine/types';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { RecapLine } from './recapLine';
import type { TravelRecapDay } from './travelFlow';
import * as cascadeNs from './cascade';
import { setClotureDeCascade } from './cascade';
import { dispatchCascadeDone } from './combat/clotureDeLaCascade';
import { jeuBranche } from './branchement';
import { contractDisease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { aucunDe, deFixe, deMin, desEnSuite } from '../engine/dice.testkit';
import { garanti } from '../lib/garanti';
import type { Possession } from '../engine/possession';
import { lieuDuGroupe, type MapRoute, type MapRouteTrace, type WorldMap } from './worldMap';
import { critiquesDeNavireDe, jetDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLesTablesDuJour } from '../engine/profilsDeVoyageDeTest.testkit';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

/**
 * VOYAGE FLUVIAL (MSRC 7) — la descente du Reik en barge JOUÉE jour par jour. Depuis la Phase B, TOUS
 * les jets du JOUR (Agilité, Navigation, Louvoyage, sauvegardes de vent, évitement des périls)
 * passent par la MÊME cascade influençable (Chance/Pacte/Résilience) que la nuit — aucune auto-résolution
 * inline. La cascade du jour (`purpose:'travelDay'`) se clôt sur le calcul des km puis enchaîne la
 * halte de nuit / l'arrivée ; la nuit reste la cascade de repos (Phase A).
 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const enjeuxDeVoyage = () => get().catalogue['stakes.json'].filter((e) => e.cascade === 'voyage');

function enjeuDe(etape: CascadeStep['stake']) {
  if (!etape || !('key' in etape)) throw new Error('Enjeu attendu dans le catalogue');
  const contenu = garanti(texteDeLEnjeu(etape.key, get().catalogue), etape.key.kind, 'enjeu');
  return { text: interpolerLEnjeu(etape, contenu.texte), foyer: contenu.foyer };
}


function skill(c: Combatant, skillId: string, advances: number, spec?: string): void {
  const ex = c.skills.find((s) => s.id === skillId && (s.spec ?? null) === (spec ?? null));
  if (ex) ex.advances = Math.max(ex.advances, advances);
  else c.skills.push({ id: skillId, spec, characteristic: skillCharacteristicById(skillId), advances } as SkillInstance);
}

/** La ligne de DR du Savoir (Voies fluviales). MSRC 7 l.13 */
const savoirFluvial = (dr: number) => ({ label: refLabel('skills', { id: 'savoir', spec: 'voies-fluviales' }, undefined, get().catalogue), famille: 'jet', dr, ref: { category: 'skills', id: 'savoir' } });

/** Un équipage de barge : Gunnar le batelier (Ramer/Voile), plus deux passagers sans compétence de marin. */
function crew(withSavoir = false): Combatant[] {
  const gunnar = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar', seed: 11, id: 'r-gunnar' });
  skill(gunnar, 'ramer', 50);
  skill(gunnar, 'voile', 45, 'chaland');
  skill(gunnar, 'metier', 40, 'construction-de-bateaux'); // spec par ID (#1341) — la donnée en stocke un
  const otto = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Otto', seed: 12, id: 'r-otto' });
  const lise = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'erudit', label: 'Lise', seed: 13, id: 'r-lise' });
  const trio = [gunnar, otto, lise];
  if (withSavoir) for (const h of trio) skill(h, 'savoir', 40, 'voies-fluviales');
  return trio;
}

const route = (km: number, extra: Partial<MapRouteTrace> = {}): MapRoute => ({
  id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, inns: true, perilDie: 0, ...extra,
});

function riverMap(km: number, extra: Partial<MapRouteTrace> = {}): WorldMap {
  return {
    id: 'm', label: 'Le Reik',
    places: [
      { id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } },
      { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } },
    ],
    routes: [route(km, extra)],
  };
}

const quai = (id: string, label: string) => buildScene({ id, label, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

/** Charge le projet (2 quais + carte) et l'équipage, au quai de Grünburg. */
function launch(withSavoir = false, km = 45, extra: Partial<MapRouteTrace> = {}): void {
  seedBattleRng(7);
  const g = get();
  g.fixerLeGroupe(crew(withSavoir));
  g.chargerLeProjet({ scenes: [quai('quai-a', 'Grünburg'), quai('quai-b', 'Altdorf')], entryId: 'quai-a', worldMap: riverMap(km, extra), projet: null });
  set({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  creditBourse(get, set, get().party[0].id, { gold: 500, silver: 0, brass: 0 }); // bourse du groupe (péages/auberges) — SOCLE POSSESSIONS #531
}

/** Le péril `eaux-peu-profondes` du catalogue `cat`, réécrit pour échouer le bateau à coup sûr, sans Dégâts propres. */
const perilsAEchouageCertain = (cat: Catalogue): Catalogue['river-perils.json'] => {
  const perils = cat['river-perils.json'];
  return { ...perils, perils: perils.perils.map((p) => (p.id === 'eaux-peu-profondes' ? { ...p, onHit: { hullDamage: 0, echouageChancePct: 100 } } : p)) };
};

/** La Détection ratée du péril `eaux-peu-profondes` par le premier héros : rend ce qui s'ensuit, dés du monde au plus bas. MSRC 7 l.142-144 */
function rateLaDetection(): ReturnType<typeof appliquerEnChaine> {
  const detect = {
    id: 'river-peril-0', kind: 'fleuveDetectionDePeril' as const, actorId: get().party[0].id, icon: 'nautique/louvoyage' as const, label: fixtureText('Détection'),
    result: { roll: 99, target: 30, sl: drFixe(-6), success: verdictFixe(false) }, meta: { perilId: 'eaux-peu-profondes' },
  };
  return appliquerEnChaine(get, set, detect, deMin);
}

/** Le péril `check` du jour, sa chance tombée au plus bas, derrière les étapes `avant` : ce que ses appliers ont dit, et le
 *  Test qui attend un joueur. MSRC 7 l.119-166 */
const survenir = (check: CascadeStep, avant: CascadeStep[] = [], lire = get) => appliquerEnChaine(lire, set, check, deMin, { avant });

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
    const noSailors = crew().map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'ramer' && s.id !== 'voile') }));
    expect(hasBatelier(noSailors, { id: 'voile', spec: 'chaland' }, catalogue)).toBe(false);
    expect(hasBatelier(crew(), { id: 'voile', spec: 'chaland' }, catalogue)).toBe(true);
    set({ party: noSailors });
    const des = vi.spyOn(battleRng(), 'int').mockImplementation(aucunDe.int);
    try {
      expect(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')).toBeNull();
      expect(des).not.toHaveBeenCalled();
    } finally {
      des.mockRestore();
    }
  });

  // MSRC 07 l.74, l.90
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
        windTickThreshold: version === 'A' ? 1 : 2, windTicksPerDay: version === 'A' ? 1 : 2,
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
      expect(get().journal).toEqual([entreeDeDonnee({ category: 'riverNavigation', id: 'riverNavigation' }, { nature: 'ventDuFleuve', force: vent.force, direction: vent.direction })]);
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
    // MSRC 7 l.13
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
  // MSRC 07 l.174, l.176 ; LDB 51 l.178, l.193-195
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
      { type: 'givePossession', nature: 'vehicule', ref: { type: 'vehicle', id: 'charrette' } },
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
    const descente: MapRoute = { ...route, a: route.b, b: { id: destination.id }, modes: ['barge-fluviale'] };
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

// LDB 09 l.30 ; MSRC 07 l.41
describe('jour fluvial sans personne qui sache : les refus sont des entrées `refus`', () => {
  beforeEach(() => launch());

  it('ni Navigation ni réparation du gréement possibles : refus du groupe, dérive au journal, relevé sans réparateur', () => {
    const r = get().worldMap!.routes[0];
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), r, 'barge-fluviale'), r.id, 'plan fluvial');
    set({ travelPlan: plan });
    poserSurLaCoqueDuTrajet(banc, 'derive');
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'ramer' && s.id !== 'voile' && s.id !== 'metier') })) });
    const competence = propulsionsDuNavire(plan.vehicle!.creatureId, plan.vehicle!.upgrades, 'fluvial', get().catalogue)[0].competence;
    const { log } = buildRiverDayCascade(get, set, r);
    const refus = log.filter((e) => e.sorte === 'refus');
    expect(refus).toEqual([
      { sorte: 'refus', raison: { motif: 'reparationNonTentable', reparation: 'greement' } },
      { sorte: 'refus', raison: { motif: 'nonTentable', qui: null, quoi: { skill: competence } } },
    ]);
    expect(get().travelPlan?.river?.day).toMatchObject({ sansReparateur: true, sansBarreur: true });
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

  // MSRC 07 l.11-17 ; MDG 12 l.89, l.91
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
    expect(j).toContain('Vent du jour'); // table des vents (l.21)
    // ENCHAÎNEMENT : la journée s'achève sur une halte de nuit OU l'arrivée (45 km ≈ une journée de barge).
    expect(get().pendingRest || positionDuGroupe(get())?.lieu === 'B').toBeTruthy();
  });

  it('sur une barque, le rameur tient la Navigation (MSRC 7 l.13)', () => {
    launch(false, 45, { modes: ['barque-fluviale', 'pied'] });
    get().partirEnVoyage('r-reik', 'barque-fluviale', { cadence: 'jourParJour' });
    const pc = get().pendingCascade!;
    expect(pc.participants.find((s) => s.kind === 'fleuveNavigation')?.label).toBe(composeRollLabel(undefined, t('step.navigation'), { skill: { id: 'ramer' } }));
  });

  it('un pilote doté de Savoir (Voies fluviales) le voit nommé au Test de Navigation (+1 DR, MSRC 7 l.13)', () => {
    launch(true);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    expect(garanti(get().pendingCascade?.participants.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation').modsDR).toEqual([savoirFluvial(1)]);
  });

  it('le navire de campagne trop chargé perd 1 DR par tranche de 10 %, la barge louée non (MSRC 07 l.182)', () => {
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
    expect(navigation(contenance * 1.25)).toEqual([expect.objectContaining({ dr: -2, famille: 'circonstance', ref: { category: 'riverNavigation', id: 'riverNavigation' } })]);
    expect(navigation()).toBeUndefined();
  });
});

/** Le Bonus d'Endurance de la coque de la barge fluviale, déduit de chaque Dégât qu'elle subit. MSRC 07 l.46 */
const BE_DE_LA_BARGE = 4;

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

  it('seed 9 / débris (chance 100 %) → 12 km, coque 48/60 (deux chocs de 10 Dégâts, le BE de la coque déduit de chacun, MSRC 07 l.46)', () => {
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
    // Chavirage évité : aucun Round de redressement inséré. MSRC 7 l.40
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

/**
 * BARRAGE de débris (MSRC 7 l.128) — CHOIX joueur : forcer au bélier (+10 Dégâts à la coque) ou déblayer
 * à la main (3d10 objets × 4d10 Enc, coque intacte, temps perdu). Aucun défaut : la décision revient au joueur.
 */
describe('barrage fluvial (l.128) — forcer au bélier OU déblayer à la main', () => {
  /** Déroule la cascade, tranchant chaque étape « choix » avec `key`. */
  function drainChoosing(key: string): void {
    draineCascade(get, 300, undefined, () => key);
  }

  it('cadence COMMANDÉE (#2545) : le choix sans défaut rouvre la fenêtre du JOUR, et le jour reprend après lui', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }] });
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    const pc = get().pendingCascade!;
    expect(pc.purpose, 'le pilote du jour s’arrête sur la décision, en fenêtre de JOUR').toBe('travelDay');
    const cur = pc.participants[pc.cursor];
    expect(cur.kind).toBe('fleuveChoixDObstacle');
    expect(cur.options!.map((o) => o.key).sort()).toEqual(['deblayer', 'forcer']);
    expect(cur.defaultChoice, 'MSRC 7 l.128 : le choix revient aux Personnages').toBeUndefined();
    expect(get().pendingRest || positionDuGroupe(get())?.lieu === 'B', 'le jour est suspendu au choix').toBeFalsy();
    drainChoosing('forcer');
    expect(get().pendingRest || positionDuGroupe(get())?.lieu === 'B', `journal :\n${get().journal.map((e) => texteRedige(e)).join('\n')}`).toBeTruthy();
  });

  it('cadence COMMANDÉE (#2545) : après la décision, la suite du jour (Débris) se résout d’un bloc — aucun jet n’attend le joueur', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }, { perilId: 'debris', chance: 100 }] });
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    const pc = get().pendingCascade!;
    const choix = pc.participants[pc.cursor];
    expect(choix.kind, 'le jour s’arrête sur la décision').toBe('fleuveChoixDObstacle');
    expect(pc.participants.slice(pc.cursor + 1).some((s) => s.kind === 'fleuveTestDePeril'), 'le péril de Débris suit la décision').toBe(true);
    // Le barrage tient tant qu'il lui reste des Blessures : chaque coup de bélier est un choix du joueur, et lui seul.
    for (let p = get().pendingCascade; p?.purpose === 'travelDay' && p.participants[p.cursor]?.kind === 'fleuveChoixDObstacle'; p = get().pendingCascade) {
      avanceEtapeCascade(get, undefined, () => 'forcer');
    }
    const apres = get().pendingCascade;
    expect(apres?.purpose ?? null, `la fenêtre du JOUR s’est refermée — journal :\n${get().journal.map((e) => texteRedige(e)).join('\n')}`).not.toBe('travelDay');
    expect(get().pendingRest || positionDuGroupe(get())?.lieu === 'B', 'le jour est allé à son terme').toBeTruthy();
  });

  // 1d10 × 10 d'Endurance, 2d10 Blessures ; 10 Dégâts moins le BE.
  it.each([
    { endurance: 3, blessures: 7, coups: 1 },
    { endurance: 3, blessures: 8, coups: 2 },
    { endurance: 9, blessures: 3, coups: 3 },
  ])('FORCER au bélier : un barrage de BE $endurance et $blessures Blessures cède au coup $coups, dix Dégâts à la coque chaque fois, son BE déduit (l.128 ; MSRC 07 l.46)', ({ endurance, blessures: tirees, coups }) => {
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!, journal: [] });
    const check = buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril')!;
    const { etapes, ouvertes } = appliquerEnChaine(get, set, check, desEnSuite([1, endurance, Math.floor(tirees / 2), Math.ceil(tirees / 2)]));
    expect(etapes.map((e) => e.de?.spec).filter(Boolean)).toEqual([{ n: 1, sides: 10 }, { n: 2, sides: 10 }]);
    const nombre = get().journal.length;
    let choix: CascadeStep | undefined = ouvertes[0];
    let joues = 0;
    for (; choix; joues++) {
      const issue = appliquerEnChaine(get, set, { ...choix, chosen: 'forcer' }, aucunDe);
      issue.applique.forEach((e) => get().ecrireAuJournal(e));
      choix = issue.ouvertes[0];
    }
    expect([joues, nombre]).toEqual([coups, 0]);
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(60 - (10 - BE_DE_LA_BARGE) * coups);
    const blessures = get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'blessures' ? [{ fait: e.fait, source: e.source }] : []));
    expect(blessures).toEqual(Array.from({ length: coups }, () => ({
      fait: { genre: 'blessures', cible: get().travelPlan!.vehicle!.id, camp: 'groupe', valeur: BE_DE_LA_BARGE - 10, mitigation: { be: 'deduit', pa: 'touches' } },
      source: { libelle: findRiverPeril('barrage', get().catalogue)!.label },
    })));
  });

  it('un barrage dont le BE vaut les Dégâts du bélier ne se force pas : l’option le refuse, le déblayage reste (EDO 11 l.95)', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!, journal: [] });
    const check = buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril')!;
    const [choix] = appliquerEnChaine(get, set, check, desEnSuite([1, 10, 1, 1])).ouvertes;
    expect(choix.options!.map((o) => [o.key, o.refus])).toEqual([['deblayer', undefined], ['forcer', { motif: 'belierSansEffet', degats: 10, bonusDEndurance: 10 }]]);
  });

  it('DÉBLAYER à la main → coque INTACTE ; les objets, puis leur Encombrement, se tirent au monde, et leurs heures amputent le jour (MSRC 7 l.128)', () => {
    setDesFixes(true);
    onTestFinished(() => setDesFixes(false));
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }] });
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    const clear = findRiverPeril('barrage', get().catalogue)!.clear!;
    const poses: Record<string, number> = { 'fleuve-barrage-objets': 10, 'fleuve-barrage-encombrement': 3 * clear.encPerHour - 1 };
    const heuresDues = new Set<number>();
    banc.subscribe((e) => { const h = e.travelPlan?.river?.heuresDues; if (h !== undefined) heuresDues.add(h); });
    const des = [];
    for (let i = 0; i < 300 && get().pendingCascade; i++) {
      const p = get().pendingCascade!;
      const cur = p.participants[p.cursor];
      avanceEtapeCascade(get, (st) => poses[st.kind], () => 'deblayer');
      if (cur && cur.kind in poses) des.push([cur.kind, cur.worldOwner, cur.de!.spec]);
    }
    expect(des).toEqual([
      ['fleuve-barrage-objets', true, clear.objects.dice],
      ['fleuve-barrage-encombrement', true, { ...clear.encPerObject.dice, n: 10 * clear.encPerObject.dice.n }],
    ]);
    expect([...heuresDues], 'trois heures de la journée de marche').toEqual([3]);
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(60);
    expect(get().journal.flatMap((e) => (e.sorte === 'compte' ? [e.compte] : []))).toEqual([{ flux: 'voyage', quoi: 'travaux', minutes: 180 }]);
  });
});

describe('renflouage à l\'échouage (l.99) — l\'Enc de la CARGAISON entre dans le malus de Force', () => {
  /** La Détection ratée d'Eaux peu profondes échoue le bateau, cargaison `cargoEnc` embarquée : rend son issue. */
  function strand(cargoEnc: number) {
    launch();
    banc.recomposer(catalogueDeTest({ ...livreDe(get().catalogue), 'river-perils.json': perilsAEchouageCertain(get().catalogue) }));
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    // La cargaison vit sur un porteur RÉEL embarqué (chariot de convoi, Possession — SOCLE POSSESSIONS
    // #617/#618) — `partyCargoTotalEnc` la lit (#327).
    const ownerId = get().party[0].id;
    const possessions: Possession[] = [
      { uid: 'convoi-1', ownerId, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [], cargo: cargoEnc > 0 ? [{ uid: 'lot-1', cargoId: 'vin-eau-de-vie', enc: cargoEnc, basePriceGold: 10 }] : [] },
    ];
    set({ possessions, travelPlan: plan, journal: [] });
    seedBattleRng(7);
    const issue = rateLaDetection();
    return { applique: issue.applique, renflouage: issue.ouvertes.find((st) => st.kind === 'fleuveEchouageForce') };
  }
  /** Le malus de renflouage de l'Encombrement `enc` (bateau et cargaison). MSRC 7 l.99 */
  const malusDEnc = (enc: number) => expect.objectContaining({ value: -enc, famille: 'circonstance', ref: RULE_REF['navigation-echouage'] });

  it('une barge vide s’échoue : l’État « Échoué » sur la coque au camp du groupe, et le renflouage porte le malus de son propre Encombrement', () => {
    const { applique, renflouage } = strand(0);
    const coque = get().travelPlan!.vehicle!;
    expect(applique.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat')).toEqual([
      expect.objectContaining({ source: { libelle: t('fleuve.sourceEchouage') }, fait: expect.objectContaining({ genre: 'etat', id: 'echoue', cible: coque.id, camp: 'groupe', valeur: 1 }) }),
    ]);
    expect(renflouage?.mods).toContainEqual(malusDEnc(100));
  });

  it('CHARGÉE lourdement → Force Intermédiaire, malus = Enc totale (bateau + cargaison), l.99', () => {
    const { renflouage } = strand(80);
    expect(renflouage?.difficulty).toBe('intermediaire');
    expect(renflouage?.mods).toContainEqual(malusDEnc(180));
  });

  it('cargaison légère ≠ cargaison lourde → malus DIFFÉRENT (l\'Enc suivie)', () => {
    expect(strand(20).renflouage?.mods).toContainEqual(malusDEnc(120));
    expect(strand(120).renflouage?.mods).toContainEqual(malusDEnc(220));
  });

  it('la coque encaisse 12 Dégâts à l\'échouage (l.99), son BE déduit, cargaison ou non', () => {
    strand(50);
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(60 - (12 - BE_DE_LA_BARGE));
  });
});

describe('influence effective — Résilience sur un jet du jour fluvial', () => {
  it('la Résilience force la réussite d\'un jet du jour (le mécanisme UNIQUE de cascade s\'applique)', () => {
    launch();
    // Un héros doté de points de Résilience à dépenser sur son jet du jour.
    set({ party: get().party.map((h) => (h.id === 'r-gunnar' ? { ...h, resilience: 2 } : h)) });
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const pc = get().pendingCascade!;
    expect(pc.purpose).toBe('travelDay');
    // La 1ʳᵉ étape-jet est bien un participant influençable de la cascade.
    const cur = pc.participants[pc.cursor];
    expect(cur.target).not.toBeNull();
    // On force la réussite (forceSuccess) AVANT de rouler : l'API de cascade l'accepte (mécanisme partagé).
    get().jetForcerLaReussite('cascade', cur.id);
    const after = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(after.result?.success).toBe(true);
  });
});

describe('exposition hydrique de la descente (MSRC 16 l.5-13) — dé d’auteur puis Test de Résistance par héros', () => {
  /** Les entrées de dé du Test d'Exposition (Résistance). */
  const lignesDeResistance = () => get().journal.filter((e) => jetDe({ skill: 'resistance' }).asymmetricMatch(e));

  it('route COMMANDÉE : tirage garanti → aucune fenêtre, une ligne de Résistance au journal par héros exposé', () => {
    launch(false, 45, { riverExposure: { source: 'aval-grande-ville-8km', mode: 'ingestion', chance: 100 } });
    seedBattleRng(4);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    expect(get().pendingCascade, 'ni la fenêtre du jour, ni celle du dé, ni celle des Tests').toBeNull();
    const exposes = get().party.filter((h) => !h.dead);
    const lignes = lignesDeResistance();
    expect(lignes.length, `journal :\n${JSON.stringify(get().journal)}`).toBe(exposes.length);
    for (const h of exposes) expect(lignes.filter((l) => l.sorte === 'jet' && l.camp.nom === h.label), h.label).toHaveLength(1);
  });

  it('cadence JOUR-PAR-JOUR (déclarée au départ) : le dé de MONDE puis les Tests s’ouvrent en fenêtre, sans ligne de dé au journal', () => {
    launch(false, 45, { riverExposure: { source: 'aval-grande-ville-8km', mode: 'ingestion', chance: 100 } });
    seedBattleRng(4);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    let g = 0;
    while (get().pendingCascade?.purpose === 'travelDay' && g++ < 200) avanceEtapeCascade(get);
    const chance = get().pendingCascade!;
    expect(chance.participants[chance.cursor].kind, 'le dé d’auteur est joué par le siège du monde (#1426)').toBe('fleuveExpositionTirage');
    expect(chance.purpose, 'purpose dédié : sa clôture reprend la fin du jour (#344)').toBe('riverExposure');
    avanceEtapeCascade(get);
    // Le dé réussi insère dans SA cascade un Test d'Exposition par héros : une seule clôture pour le dé et ses Tests.
    const pc = get().pendingCascade;
    expect(pc?.purpose).toBe('riverExposure');
    expect(pc?.participants.slice(pc.cursor).map((s) => s.kind)).toEqual(get().party.filter((h) => !h.dead).map(() => 'fleuveExposition'));
    expect(lignesDeResistance(), 'la fenêtre montre les dés : le journal ne les redit pas').toEqual([]);
  });

  it('#344 : jour → Exposition → halte de nuit DIFFÉRÉE → jour suivant se ré-arme (aucun soft-lock)', () => {
    // 24 km (1 jour ne suffit pas : ~plusieurs étapes de descente) avec exposition GARANTIE chaque jour.
    launch(false, 24, { riverExposure: { source: 'grande-ville-marais', mode: 'ingestion', chance: 100 } });
    seedBattleRng(4);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    // Draine la cascade du JOUR puis, ENCHAÎNÉE, la cascade d'Exposition (purpose riverExposure).
    draineCascade(get);
    // La halte de nuit s'est ouverte APRÈS l'Exposition (jamais court-circuitée) — plus aucune cascade pendante.
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
    // La nuit franchie, la journée SUIVANTE se ré-arme (nouvelle cascade travelDay) — le voyage repart.
    get().fenetreValider('repos');
    expect(get().pendingRest).toBeNull();
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    expect(get().travelPlan?.river).toBeTruthy();
    expect(get().travelPlan?.interrupted).toBe(false);
  });

  it('un héros peut CONTRACTER la maladie sur échec du Test d\'Exposition (contraction directe, MSRC 16)', () => {
    launch(false, 45, { riverExposure: { source: 'grande-ville-marais', mode: 'ingestion', chance: 100 } });
    set({ party: get().party.map((h) => ({ ...h, characteristics: { ...h.characteristics, endurance: 1 } })) });
    seedBattleRng(1);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get); // draine le jour PUIS l'exposition (chaînés)
    const anyDiseased = get().party.some((h) => (h.diseases ?? []).length > 0);
    expect(anyDiseased).toBe(true);
  });
});

describe('entretien du jour de voyage — la Faim se résout À LA HALTE, après le repas (LDB 18 l.337-343)', () => {
  const stripRations = () => set({ party: get().party.map((h) => ({ ...h, items: (h.items ?? []).filter((i) => i.trappingId !== 'ration'), hunger: undefined })) });

  it('AUCUN Test de Faim n\'est roulé EAGER pendant le jour de descente (avant la halte)', () => {
    launch(false, 45);
    stripRations();
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get); // draine la cascade du jour → halte de nuit
    expect(get().pendingRest).toBeTruthy();
    expect(get().journal.map((e) => texteRedige(e)).join('\n')).not.toMatch(/Faim : Test de Résistance/);
    for (const h of get().party) expect(h.hunger?.days ?? 0).toBe(0);
  });

  it('le repas d\'auberge à la halte couvre la journée → PERSONNE n\'est affamé au réveil', () => {
    launch(false, 45);
    stripRations();
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get);
    expect(get().pendingRest).toBeTruthy();
    for (const h of get().party) get().fenetreChoisir('repos', 'pitance', 'repas', h.id);
    get().fenetreValider('repos');
    draineCascade(get);
    for (const h of get().party) {
      expect(h.hunger?.days ?? 0).toBe(0);
      expect(h.hunger?.failures ?? 0).toBe(0);
    }
  });

  it('SANS repas ni ration (belle étoile, ventre vide), la Faim suit son cours — étape de cascade, pas de régression', () => {
    launch(false, 45);
    stripRations();
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get);
    expect(get().pendingRest).toBeTruthy();
    for (const h of get().party) { get().fenetreChoisir('repos', 'couchage', 'dehors', h.id); get().fenetreChoisir('repos', 'pitance', 'rien', h.id); }
    get().fenetreValider('repos');
    draineCascade(get);
    for (const h of get().party) expect(h.hunger?.days ?? 0).toBe(1);
  });
});

describe('descente end-to-end — le Reik jusqu\'à Altdorf (cascades jour + nuit enchaînées)', () => {
  beforeEach(() => launch(false, 120, { riverPerils: [{ perilId: 'debris', chance: 40 }] }));

  it('la barge descend jusqu\'à destination (jours + haltes traversés), le voyage retombe à null', () => {
    seedBattleRng(9);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    for (let i = 0; i < 120; i++) {
      if (!get().travelPlan && positionDuGroupe(get())?.lieu === 'B') break;
      if (get().pendingCascade) { draineCascade(get); continue; }
      if (get().pendingRest) { get().fenetreValider('repos'); draineCascade(get); continue; }
      if (!get().travelPlan) break;
    }
    expect(get().travelPlan).toBeNull();
    expect(positionDuGroupe(get())?.lieu).toBe('B'); // arrivée à Altdorf
    expect(get().gameTime).toBeGreaterThanOrEqual(24 * 60); // au moins une journée a passé
  });
});

/**
 * #270 / #1657 B3-2 — CONSÉQUENCE d'un Critique au gréement sur les personnes à bord (MSRC 07 l.78 :
 * « Toute personne présente sur le pont doit faire un Test d'Initiative ou subir +5 Dégâts, et gagner
 * un État *Empêtré* »). Le jet ne se dérive plus au voyage : c'est le MÊME nœud `test` de la rangée
 * que lit le combat naval, ouvert par la PORTE canonique. La SURFACE reste la seule variable, et elle
 * est tranchée par le socle : porteurs tenus par un siège → UNE bande de N rangées ; personne à bord
 * n'est piloté par un humain → voie INLINE, journalisée.
 */
describe('#270 / #1657 B3-2 — Critique au gréement : le coup à l’équipage passe par la porte', () => {
  function riggingFailStep(actorId: string) {
    return cascadeDeTest([{ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: 'rig', kind: 'fleuveGreement', actorId, rollLabel: 'Voile', base: 40, target: 40,
      result: { roll: 90, target: 40, sl: drFixe(-5), success: verdictFixe(false) } }], { title: 'Journée', purpose: 'travelDay' });
  }

  /** MSRC 07 l.78 : « Toute personne présente sur le pont » — la rangée vise la STATION, et personne
   *  n'y est sans épinglage joueur (`Combatant.station`, aucun défaut inféré). */
  const surLePont = () => set({ party: get().party.map((x) => ({ ...x, station: 'pont' })) });

  it('personnes PILOTÉES PAR UN HUMAIN → UNE bande influençable (une rangée par siège), rien de résolu d’office', () => {
    launch();
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: plan, journal: [] });
    seedBattleRng(1);
    surLePont();
    const h = get().party[0];
    set({ pendingCascade: riggingFailStep(h.id) as never });
    get().jetValider('cascade'); // valide l'échec → Critique au gréement
    const pc = get().pendingCascade;
    expect(pc).toBeTruthy();
    const bande = pc!.participants.find((s) => s.kind === 'testDeclencheEnBande');
    expect(bande, 'aucune bande : le Test d’Initiative de la rangée est resté silencieux').toBeTruthy();
    expect(bande!.participants!.map((p) => p.id)).toEqual(get().party.map((x) => x.id));
    expect(bande!.participants!.every((p) => p.interactive && !p.result), 'un dé est déjà tombé').toBe(true);
    expect(get().party.find((x) => x.id === h.id)!.dead).toBeFalsy(); // pas encore résolu
  });

  it('même Critique, personnes IA (`aiControlled`) → voie INLINE de la porte (aucune bande), et le journal PORTE les jets', () => {
    launch();
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: plan, journal: [] });
    seedBattleRng(1);
    set({ party: get().party.map((x) => ({ ...x, aiControlled: true, station: 'pont' })) });
    const h = get().party[0];
    set({ pendingCascade: riggingFailStep(h.id) as never });
    get().jetValider('cascade');
    expect(get().pendingCascade).toBeNull(); // 1 seule étape, tout résolu inline → cascade close
    // MSRC 07 l.72-78
    expect(critiquesDeNavireDe(get().journal).map((c) => c.localisation)).toEqual(['greement']);
    // Le journal est la SEULE surface d'un porteur que personne ne tient : il PORTE le jet (une ligne
    // par personne à bord), au lieu de ne rendre que son issue.
    expect(get().journal.filter((e) => jetDe({ characteristic: 'initiative' }).asymmetricMatch(e)), 'un jet inline n’est pas dit au journal')
      .toHaveLength(get().party.length);
  });
});

/** Qui tient la barre : à la voile, le groupe le désigne ; aux avirons, le rameur qui a le plus de points de Compétence.
 *  MSRC 7 l.13 */
describe('barre fluviale — qui jette le Test de Navigation (MSRC 7 l.13)', () => {
  const VOILE = { skill: { id: 'voile', spec: 'chaland' } };

  it('à la voile, chaque marin qui peut tenter est candidat, le meilleur proposé', () => {
    launch(false, 45);
    skill(get().party[1], 'voile', 10, 'chaland');
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation');
    expect(nav.actorId).toBe('r-gunnar');
    expect(nav.candidats?.map((c) => c.id)).toEqual(['r-gunnar', 'r-otto']);
    expect(nav.rollLabel).toBe(libelleDuTeste(VOILE, get().catalogue));
  });

  it('aux avirons, le meilleur rameur tient la barre : seul candidat à jeter, l’autre marin ne peut que le soutenir', () => {
    launch(false, 45, { modes: ['barque-fluviale'] });
    skill(get().party[1], 'ramer', 70);
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barque-fluviale'), 'r-reik', 'plan');
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation');
    expect(nav.actorId).toBe('r-otto');
    expect(nav.candidats?.map((c) => [c.id, c.eligibles.map((a) => a.id)])).toEqual([['r-otto', ['r-gunnar']]]);
  });

  // MSRC 12 l.255 ; MDG 12 l.311
  it('à la vapeur, le vent ne pèse sur rien : ni pourcentage, ni dérive, ni Test qu’il impose ; la barre est à l’Ingénieur', () => {
    const VAPEUR = [{ id: 'propulsion-a-vapeur' as const }];
    const journee = (upgrades: typeof VAPEUR | undefined, windForce: string, windDir: string) => {
      launch(false, 45);
      skill(get().party[1], 'metier', 40, 'ingenieur');
      const plan = garanti(buildRiverPlan(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
      set({ travelPlan: { ...plan, vehicle: { ...plan.vehicle!, upgrades }, river: { ...plan.river!, windForce, windDir } } } as never);
      const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
      const { pourcentageDuVent, forceDrift } = get().travelPlan!.river!.day!;
      return {
        jour: [pourcentageDuVent, forceDrift],
        duVent: steps.map((s) => s.kind).filter((k) => ['fleuveVirementDeBord', 'fleuveChavirage', 'fleuveGreement'].includes(k)),
        barre: garanti(steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation'),
      };
    };
    const vents = get().catalogue['river-navigation.json'];
    const duVentALaVoile = new Set<string>();
    for (const { id: force } of vents.windForces.entries) for (const { id: direction } of vents.windDirections.entries) {
      const vapeur = journee(VAPEUR, force, direction);
      expect([vapeur.jour, vapeur.duVent], `${force}, ${direction}`).toEqual([[0, false], []]);
      expect(vapeur.barre).toMatchObject({ actorId: 'r-otto', rollLabel: libelleDuTeste({ skill: { id: 'metier', spec: 'ingenieur' } }, get().catalogue) });
      for (const kind of journee(undefined, force, direction).duVent) duVentALaVoile.add(kind);
    }
    expect([...duVentALaVoile].sort()).toEqual(['fleuveChavirage', 'fleuveGreement', 'fleuveVirementDeBord']);
  });

  it('le Savoir (Voies fluviales) se lit sur chaque candidat à la barre, et ne change pas un échec en réussite (LDB 12 l.13, l.94)', () => {
    launch(false, 45);
    skill(get().party[1], 'voile', 10, 'chaland');
    skill(get().party[1], 'savoir', 40, 'voies-fluviales');
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation');
    expect(nav.candidats?.map((c) => [c.id, c.lignes[0].modsDR])).toEqual([['r-gunnar', undefined], ['r-otto', [savoirFluvial(1)]]]);
    const issue = (reussi: boolean) => {
      const jouee = { ...nav, actorId: 'r-otto', result: { roll: 45, target: garanti(nav.target, nav.id, 'cible'), success: verdictFixe(reussi), sl: drFixe(0) } };
      set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, day: { ...get().travelPlan!.river!.day!, forceDrift: false } } } });
      const rendu = applierDe('fleuveNavigation')!(get, set, jouee, get().party[1], { steps: [jouee], index: 0 });
      return { rendu, derive: get().travelPlan?.river?.day?.forceDrift };
    };
    expect(issue(false)).toEqual({ rendu: undefined, derive: true });
    expect(issue(true)).toEqual({ rendu: undefined, derive: false });
  });

  it('le louvoyage raté perd le pourcentage du vent, réussi le garde, sans redite au journal (MSRC 7 l.39)', () => {
    launch(false, 45);
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
    const issue = (reussi: boolean) => {
      set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'fort', windDir: 'cote' } } });
      const louvoyage = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveVirementDeBord'), 'r-reik', 'louvoyage');
      const vent = get().travelPlan!.river!.day!.pourcentageDuVent;
      expect(vent).toBeGreaterThan(0);
      const joue = { ...louvoyage, result: { roll: 45, target: 50, success: verdictFixe(reussi), sl: drFixe(0) } };
      return { rendu: applierDe('fleuveVirementDeBord')!(get, set, joue, undefined, { steps: [joue], index: 0 }), garde: get().travelPlan!.river!.day!.pourcentageDuVent === vent, pct: get().travelPlan!.river!.day!.pourcentageDuVent };
    };
    expect(issue(false)).toEqual({ rendu: undefined, garde: false, pct: 0 });
    expect(issue(true)).toMatchObject({ rendu: undefined, garde: true });
  });

  it('hors de contrôle, le bateau dérive à 25 % de sa vitesse, plus le vent, sans louvoyer (MSRC 7 l.39, l.41)', () => {
    launch(false, 500);
    const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
    const descendre = (force: string, dir: 'arriere' | 'cote' | 'contraire', etats: string[]) => {
      banc.abandonner();
      set({ pendingRest: null, pendingCascade: null, travelPlan: { ...plan, vehicle: structuredClone(plan.vehicle), river: { ...plan.river!, windForce: force, windDir: dir } } });
      for (const id of etats) poserSurLaCoqueDuTrajet(banc, id);
      const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
      const { baseKm } = get().travelPlan!.river!.day!;
      const enjeu = steps.find((s) => s.kind === 'fleuveNavigation')?.stake;
      continueRiverDayAfterCascade(get, set);
      const part = Math.round((100 * get().travelPlan!.kmDone) / baseKm);
      expect(enjeu).toEqual(stakeRef('voyage', 'fleuve-navigation', { values: { driftKm: Math.round((baseKm * part) / 100), driftPct: part } }, get().catalogue));
      return { part, vent: get().travelPlan!.log![get().travelPlan!.log!.length - 1].river!.pourcentageDuVent, louvoie: steps.some((s) => s.kind === 'fleuveVirementDeBord') };
    };
    const horsDeControle = ['derive', 'hors-de-controle'];
    expect(descendre('fort', 'arriere', horsDeControle)).toEqual({ part: 45, vent: 20, louvoie: false });
    expect(descendre('fort', 'contraire', horsDeControle)).toEqual({ part: 5, vent: -20, louvoie: false });
    expect(descendre('fort', 'cote', horsDeControle)).toEqual({ part: 25, vent: 0, louvoie: false });
    expect(descendre('tres-fort', 'contraire', horsDeControle)).toEqual({ part: 0, vent: -25, louvoie: false });
    expect(descendre('fort', 'arriere', ['derive'])).toEqual({ part: 25, vent: 0, louvoie: false });
  });

  describe('la barre et la dérive se lisent à l’instant du Test', () => {
    const sousLeVent = (force: string, dir: 'arriere' | 'contraire', km: number, route: Partial<MapRoute> = {}) => {
      launch(false, km, route);
      const plan = garanti(planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale'), 'r-reik', 'plan');
      set({ pendingRest: null, pendingCascade: null, travelPlan: { ...plan, river: { ...plan.river!, windForce: force, windDir: dir } } });
    };

    it('le gréement perdu dans la journée pèse −20 sur l’évitement du péril qui suit (MSRC 7 l.41)', () => {
      sousLeVent('tres-fort', 'contraire', 500, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
      const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
      const peril = garanti(steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
      const greement = garanti(steps.find((s) => s.kind === 'fleuveGreement'), 'greement', 'étape');
      const rate = { ...greement, result: { roll: 95, target: greement.target!, success: verdictFixe(false), sl: drFixe(-3) } };
      applierDe('fleuveGreement')!(get, set, rate, get().party[0], { steps: [rate], index: 0 });
      const evitement = garanti(survenir(peril).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation'), 'debris', 'évitement');
      expect(malus(evitement).map((m) => m.value)).toEqual([-20]);
    });

    it('le vent ne pèse ni sur la barre ni sur la dérive d’un bateau à vapeur (MSRC 12 l.255)', () => {
      const vapeur = (etats: string[]) => {
        set({ party: get().party.map((h, i) => (i ? h : { ...h, skills: [...h.skills, { id: 'metier', spec: 'ingenieur', advances: 20 }] as Combatant['skills'] })) });
        set({ travelPlan: { ...get().travelPlan!, vehicle: { ...get().travelPlan!.vehicle!, upgrades: [{ id: 'propulsion-a-vapeur' }] } } });
        for (const id of etats) poserSurLaCoqueDuTrajet(banc, id);
        const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
        const { baseKm } = get().travelPlan!.river!.day!;
        const nav = garanti(steps.find((s) => s.kind === 'fleuveNavigation'), 'navigation', 'étape');
        continueRiverDayAfterCascade(get, set);
        return [malus(nav).map((m) => m.value), Math.round((100 * get().travelPlan!.kmDone) / baseKm)];
      };
      sousLeVent('calme', 'arriere', 500);
      expect(vapeur([])).toEqual([[], 100]);
      sousLeVent('fort', 'arriere', 500);
      expect(vapeur(['hors-de-controle'])).toEqual([[-20], 25]);
    });

    it('réparé au matin, il descend sans malus sous tout son vent, et trouve son écluse (MSRC 7 l.41, l.115)', () => {
      const matin = (roll: number) => {
        sousLeVent('fort', 'contraire', 60, { ecluses: 1 });
        for (const id of ['derive', 'hors-de-controle']) poserSurLaCoqueDuTrajet(banc, id);
        set({ travelPlan: { ...get().travelPlan!, kmDone: 25 } });
        runRiverDays(get, set);
        const vues: CascadeStep[] = [];
        for (let i = 0; i < 12 && get().pendingCascade; i++) {
          const e = get().pendingCascade!.participants[get().pendingCascade!.cursor];
          vues.push(e);
          if (e.kind === 'fleuveNavigation') break;
          avanceEtapeCascade(get, () => roll);
        }
        const kinds = get().pendingCascade!.participants.map((s) => s.kind);
        return { malus: malus(garanti(vues[vues.length - 1], 'navigation', 'étape')).map((m) => m.value), derive: get().travelPlan!.river!.day!.forceDrift, ecluse: kinds.includes('fleuveEcluse'), reparations: kinds.filter((k) => k === 'fleuveReparationDeCommande').length };
      };
      expect(matin(1)).toEqual({ malus: [], derive: false, ecluse: true, reparations: 1 });
      expect(matin(100)).toEqual({ malus: [-20], derive: true, ecluse: false, reparations: 1 });
    });
  });

  it('sans personne à la barre, les débris heurtent la coque et le journal dit le refus du Test (MSRC 7 l.125 ; LDB 09 l.30)', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const check = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'voile') })) });
    const avant = get().travelPlan!.vehicle!.wounds.current;
    const rendu = survenir(check);
    expect(rendu.ouvertes).toEqual([]);
    expect(rendu.applique[0]).toEqual(entreeDeRefus(refusPersonneNePeutTenter(VOILE)));
    expect(rendu.applique.slice(1).map((e) => e.sorte)).toEqual(['fait', 'fait']);
    expect(get().travelPlan!.vehicle!.wounds.current).toBeLessThan(avant);
  });

  it('le timonier du jour, qui a jeté la Navigation, connaît le passage des rochers (MSRC 7 l.136)', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'rochers', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const check = garanti(steps.find((s) => s.kind === 'fleuveTestDePeril'), 'rochers', 'péril');
    const nav = garanti(steps.find((s) => s.kind === 'fleuveNavigation'), 'rochers', 'navigation');
    expect(check.worldOwner).toBe(true);
    const peril = garanti(findRiverPeril('rochers', get().catalogue), 'rochers', 'péril');
    const passe = entreeDeSansObjet(nomDe(get().party[0]), { motif: 'passageConnu', peril: peril.label });
    expect(survenir(check).applique).not.toContainEqual(passe);
    applierDe('fleuveNavigation')!(get, set, { ...nav, result: { roll: 5, target: 50, sl: drFixe(4), success: verdictFixe(true) } }, undefined, { steps: [], index: 0 });
    expect(survenir(check)).toMatchObject({ applique: [passe], ouvertes: [] });
  });

  it('l’évitement d’un péril est un Test de Navigation, sa ligne nomme la Compétence', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const check = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
    const nav = garanti(survenir(check).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation'), check.id, 'évitement');
    expect(nav.rollLabel).toBe(libelleDuTeste(VOILE, get().catalogue));
  });

  it.each<[string, string, 'intermediaire' | 'accessible', boolean]>([
    ['le barreur dispensé jusqu’à la Difficulté du péril', 'r-gunnar', 'intermediaire', true],
    ['le barreur dispensé sous cette Difficulté', 'r-gunnar', 'accessible', false],
    ['un passager qui ne tient pas la barre', 'r-otto', 'intermediaire', false],
  ])('la dispense d’un Talent devant un péril : %s (CRB 021 l.530)', (_cas, porteurId, jusqua, dispense) => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    const origine = get().catalogue;
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'talents.json': [...origine['talents.json'], {
      id: 'passeur-du-banc', type: 'talents', label: 'Passeur du banc', source: { book: 'core-rulebook-5e', page: 1 }, max: 1,
      test: { matches: [{ skill: { id: 'voile' }, contexte: 'perilDesEaux', jusqua, donne: 'dispense' }] },
    }] }));
    set({ party: get().party.map((h) => (h.id === porteurId ? { ...h, talents: [...h.talents, { talentId: 'passeur-du-banc', times: 1 }] } : h)) });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const check = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
    const coque = () => get().travelPlan!.vehicle!.wounds.current;
    const avant = coque();
    const issue = survenir(check);
    expect(issue.ouvertes.map((s) => s.kind)).toEqual(dispense ? [] : ['fleuvePerilNavigation']);
    expect(issue.applique).toEqual(dispense ? [entreeDeSansObjet(fixtureText('Gunnar'), { motif: 'dispenseDuTest', talent: 'passeur-du-banc' })] : []);
    expect(coque()).toBe(avant);
  });

  /** Le Reik dans la région au Savoir `reikland`, le barreur porteur d'un Talent dont l'entrée `match` vise la Voile, et sachant `savoir`. */
  const auReikland = (match: object, savoir: string): void => {
    launch(false, 45, { region: { id: 'region-du-banc' as never }, riverPerils: [{ perilId: 'debris', chance: 100 }] });
    const origine = get().catalogue;
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'talents.json': [...origine['talents.json'], {
      id: 'passeur-du-banc', type: 'talents', label: 'Passeur du banc', source: { book: 'core-rulebook-5e', page: 1 }, max: 1, test: { matches: [{ skill: { id: 'voile' }, ...match }] },
    }] } as never));
    set({
      ...avecLaPosition(get(), null),
      worldMap: { ...get().worldMap!, regions: [{ id: 'region-du-banc', label: 'Reikland', savoir: 'reikland' }] } as never,
      party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'savoir'), ...(h.id === 'r-gunnar' ? { talents: [...h.talents, { talentId: 'passeur-du-banc', times: 1 }] } : {}) })),
    });
    skill(get().party[0], 'savoir', 10, savoir);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
  };
  it.each([['reikland', []], ['averland', ['fleuvePerilNavigation']]])('sur des eaux connues, le Savoir (%s) du barreur décide du Test d’un péril (CRB 021 l.530)', (savoir, tests) => {
    auReikland({ contexte: 'perilDesEaux', when: { kind: 'surLesEaux', connues: true }, donne: 'dispense' }, savoir);
    const check = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril'), 'debris', 'péril');
    expect(survenir(check).ouvertes.map((s) => s.kind)).toEqual(tests);
  });
  it.each([['fluvial', 1], ['maritime', 0]])('les unités du dé d’un Talent des eaux « %s » au Test de Navigation du fleuve (CRB 021 l.452, l.732)', (voie, sources) => {
    auReikland({ when: { kind: 'surLesEaux', voie: { id: voie } }, donne: 'unites' }, 'reikland');
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'r-reik', 'navigation');
    const lignes = [nav, ...(nav.candidats ?? []).flatMap((c) => c.lignes)].flatMap((l) => ('sources' in l && l.sources) || []);
    expect(new Set(lignes.filter((l) => l.sens === 'unites').map((l) => l.cause)).size).toBe(sources);
  });
});

/**
 * #1104(a) — REDRESSEMENT d'un bateau renversé (MSRC 7 l.40) : « Les Personnages peuvent faire un seul
 * Test de Navigation Accessible (+20) par Round […] ; chaque Test échoué ajoute un malus de -5 au Test
 * suivant. S'il n'est pas redressé, le bateau coule en un nombre de tours égal à son Bonus d'Endurance. »
 * Un Round = UNE étape influençable (jamais des sous-jets synchrones invisibles).
 */
describe('chavirage — le redressement s’ouvre Round par Round (#1104a)', () => {
  const capsizeStep = () => ({
    id: 'fleuve-chavirage', kind: 'fleuveChavirage' as const, actorId: get().party[0].id, icon: 'nautique/vent' as const,
    label: fixtureText('Retirer la voile (chavirage)'), rollLabel: 'Voile', teste: { skill: { id: 'voile', spec: 'chaland' } }, base: 40, difficulty: 'accessible' as const,
    target: 60, result: { roll: 95, target: 60, sl: drFixe(-3), success: verdictFixe(false) }, interactive: true,
  });

  it('un chavirage insère le Round 1 (Navigation Accessible, aucune chip de malus)', () => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const step = capsizeStep();
    const out = applierDe('fleuveChavirage')!(get, set, step, undefined, { steps: [step], index: 0 });
    const r1 = out?.insert?.find((s) => s.kind === 'fleuveRedressement');
    expect(r1, 'le Round 1 du redressement est une étape INFLUENÇABLE').toBeTruthy();
    expect(r1!.difficulty).toBe('accessible'); // +20 RAW, jamais fondu dans un +N anonyme
    // Le redressement est un Test de NAVIGATION : le barreur et son Soutien sont RE-RÉSOLUS au moment
    // de l'insertion (#1153 décision (c)) — la cible suit la composition RÉELLE du bord, pas une valeur
    // figée à la construction du jour.
    const pilote = testeurPrevu({ membres: get().party }, { skill: { id: 'voile', spec: 'chaland' } })!;
    expect(r1!.base).toBe(skillBaseValue(get().party.find((h) => h.id === pilote.id)!, { skill: { id: 'voile', spec: 'chaland' } })); // Niveau de Compétence NU
    expect(r1!.target).toBe(pilote.value + modificateurDeDifficulte('accessible', '4e'));
    expect(malus(r1!)).toEqual([]); // aucun MALUS de navigation au 1ᵉʳ Round
    expect(inexplique(r1!)).toBe(0); // …et rien d'anonyme : le Soutien lui-même est nommé
    expect(r1!.rollLabel).toBe(libelleDuTeste({ skill: { id: 'voile', spec: 'chaland' } }, get().catalogue)); // la ligne NOMME la Compétence
  });

  it('un Round échoué insère le suivant avec le −5 cumulatif en chip NOMMÉE ; le dernier échec coule le bateau', () => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const be = 3;
    const round0 = {
      id: 'river-capsize-right-0', kind: 'fleuveRedressement' as const, actorId: get().party[0].id, icon: 'nautique/louvoyage' as const,
      label: fixtureText('Redressement du bateau — Round 1/3'), rollLabel: 'Voile', teste: { skill: { id: 'voile', spec: 'chaland' } }, base: 40, difficulty: 'accessible' as const,
      target: 60, result: { roll: 98, target: 60, sl: drFixe(-4), success: verdictFixe(false) }, interactive: true,
      meta: { rightRound: 0, rightRounds: be },
    };
    const out0 = applierDe('fleuveRedressement')!(get, set, round0, undefined, { steps: [round0], index: 0 });
    const round1 = out0?.insert?.find((s) => s.kind === 'fleuveRedressement');
    expect(round1, 'le Round 2 s’insère tant qu’il reste des Rounds (BE)').toBeTruthy();
    // MSRC 7 l.40
    expect(lignesDe(round1!.mods, RULE_REF['navigation-chavirage']))
      .toEqual([{ label: t('fleuve.cumulDeRedressement', { n: 2 }), value: -5, famille: 'circonstance', ref: RULE_REF['navigation-chavirage'] }]);
    const pilote2 = testeurPrevu({ membres: get().party }, { skill: { id: 'voile', spec: 'chaland' } })!;
    expect(round1!.target).toBe(pilote2.value + modificateurDeDifficulte('accessible', '4e') - 5);
    expect(inexplique(round1!)).toBe(0);
    expect(hasCondition(get().travelPlan!.vehicle!, 'naufrage', get().catalogue)).toBe(false);

    // Dernier Round (index BE−1) échoué → naufrage.
    const last = { ...round1!, meta: { ...round1!.meta, rightRound: be - 1 }, result: { roll: 99, target: 50, sl: drFixe(-5), success: verdictFixe(false) } };
    applierDe('fleuveRedressement')!(get, set, last, undefined, { steps: [last], index: 0 });
    expect(hasCondition(get().travelPlan!.vehicle!, 'naufrage', get().catalogue)).toBe(true);
  });

  it('personne ne peut tenter le redressement : chaque Round échoue sans jet, le bateau coule (LDB 09 l.30)', () => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const gunnar = get().party[0];
    gunnar.skills = gunnar.skills.filter((s) => s.id !== 'voile');
    const step = capsizeStep();
    const out = applierDe('fleuveChavirage')!(get, set, step, undefined, { steps: [step], index: 0 });
    expect(out?.insert ?? []).toEqual([]);
    expect(hasCondition(get().travelPlan!.vehicle!, 'naufrage', get().catalogue)).toBe(true);
  });

  it('un Round réussi redresse le bateau — aucun Round de plus n’est inséré', () => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const round0 = {
      id: 'river-capsize-right-0', kind: 'fleuveRedressement' as const, actorId: get().party[0].id, icon: 'nautique/louvoyage' as const,
      label: fixtureText('Redressement du bateau — Round 1/3'), rollLabel: 'Voile', teste: { skill: { id: 'voile', spec: 'chaland' } }, base: 40, difficulty: 'accessible' as const,
      target: 60, result: { roll: 12, target: 60, sl: drFixe(4), success: verdictFixe(true) }, interactive: true,
      meta: { rightRound: 0, rightRounds: 3 },
    };
    const out = applierDe('fleuveRedressement')!(get, set, round0, undefined, { steps: [round0], index: 0 });
    expect(out?.insert ?? []).toEqual([]);
    expect(hasCondition(get().travelPlan!.vehicle!, 'naufrage', get().catalogue)).toBe(false);
  });
});

/** Lignes de mod d'une étape hors LIGNE DU JETEUR (Soutien, États, passifs) : ces cas jugent les
 *  malus de NAVIGATION, pas la décomposition de la valeur du barreur. Le tri se fait par RÈGLE/
 *  provenance, jamais par libellé — les chips de navigation portent leur `RULE_REF` dédiée. */
const NAV_RULE_IDS = new Set([RULE_REF['navigation-derive'].id, RULE_REF['navigation-greement'].id, RULE_REF['navigation-chavirage'].id]);
const malus = (s: CascadeStep) => (s.mods ?? []).filter((m) => m.ref && NAV_RULE_IDS.has(m.ref.id));

/**
 * #1112 — le Test de Navigation du jour DIT sa Difficulté (RAW l.15) et NOMME ses malus : la dérive
 * (l.38, −10) et le hors-de-contrôle (l.41, −20) sont des MODIFICATEURS, pas des Difficultés.
 */
describe('Navigation du jour — Difficulté déclarée, malus NOMMÉS (#1112)', () => {
  it('sans dérive : Difficulté RAW du Test, aucune chip', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const nav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(nav.difficulty).toBe('intermediaire');
    expect(malus(nav)).toEqual([]);
  });

  it('hors de contrôle : la Difficulté RESTE celle du RAW, le −20 est une chip NOMMÉE comprise dans la cible', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    poserSurLaCoqueDuTrajet(banc, 'hors-de-controle');
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const nav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(nav.difficulty).toBe('intermediaire'); // le malus n'est PAS une Difficulté
    expect(malus(nav)).toEqual([{ label: t('fleuve.modificateurHorsDeControle'), value: -20, famille: 'circonstance', ref: RULE_REF['navigation-greement'] }]);
    // Le malus est compris dans la cible, et la ligne explique TOUT l'écart (cliquet).
    expect(inexplique(nav)).toBe(0);
  });

  it('le gouvernail brisé pèse −30 sur la Navigation du jour, nommé dans la cible (MSRC 7 l.86)', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    poserSurLaCoqueDuTrajet(banc, 'gouvernail-brise');
    const nav = garanti(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveNavigation'), 'navigation', 'étape');
    expect((nav.mods ?? []).filter((m) => m.ref?.id === 'gouvernail-brise').map((m) => m.value)).toEqual([-30]);
    expect(inexplique(nav)).toBe(0);
  });
});

/**
 * #1112 (audit) — le Test d'ÉVITEMENT d'un péril porte les MÊMES malus NOMMÉS que celui du jour :
 * dérive (l.38, « les Tests de **Navigation** subissent un malus de –10 » — général) et hors de
 * contrôle (l.41, « les Tests de **Navigation** pour tenter de diriger le bateau »), l'évitement d'une
 * collision (l.125) étant tenu pour un Test de direction — lecture déclarée, l.125 ne dit pas « diriger ».
 */
describe('péril fluvial — l’évitement porte les malus de dérive/hors-contrôle (#1112)', () => {
  it('hors de contrôle : l’étape insérée porte la chip NOMMÉE et une cible qui l’inclut', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    poserSurLaCoqueDuTrajet(banc, 'hors-de-controle');
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const check = built.steps.find((s) => s.kind === 'fleuveTestDePeril')!;
    const nav = survenir(check).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation')!;
    expect(malus(nav)).toEqual([{ label: t('fleuve.modificateurHorsDeControle'), value: -20, famille: 'circonstance', ref: RULE_REF['navigation-greement'] }]);
    expect(nav.difficulty).toBe('intermediaire'); // le malus n'est pas une Difficulté
    expect(inexplique(nav), 'le malus est compris dans la cible, et TOUT l’écart est nommé').toBe(0);
    // Le Test de Navigation du JOUR et l'évitement voient le MÊME modificateur (une seule règle).
    const dayNav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(malus(dayNav)).toEqual(malus(nav));
  });

  it('sans dérive ni perte de contrôle : aucune chip, cible = base + Difficulté', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'debris', chance: 100 }] });
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const check = built.steps.find((s) => s.kind === 'fleuveTestDePeril')!;
    const nav = survenir(check).ouvertes.find((s) => s.kind === 'fleuvePerilNavigation')!;
    expect(malus(nav)).toEqual([]);
    expect(inexplique(nav), 'cible = base + Soutien + Difficulté, rien d’anonyme').toBe(0);
  });
});

/** #1112 (audit) — un Bonus d'Endurance nul ne doit jamais afficher « Round 1/0 ». */
describe('chavirage — le compte de Rounds de redressement a un plancher (#1112)', () => {
  it('BE 0 → « Round 1/1 » (au moins une tentative), jamais « /0 »', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, vehicle: { ...plan.vehicle!, characteristics: { ...plan.vehicle!.characteristics, endurance: 0 } } } });
    const step = {
      id: 'fleuve-chavirage', kind: 'fleuveChavirage' as const, actorId: get().party[0].id, icon: 'nautique/vent' as const,
      label: fixtureText('Retirer la voile (chavirage)'), rollLabel: 'Voile', teste: { skill: { id: 'voile', spec: 'chaland' } }, base: 40, difficulty: 'accessible' as const,
      target: 60, result: { roll: 95, target: 60, sl: drFixe(-3), success: verdictFixe(false) }, interactive: true,
    };
    const out = applierDe('fleuveChavirage')!(get, set, step, undefined, { steps: [step], index: 0 });
    const r1 = (out?.insert ?? []).find((s) => s.kind === 'fleuveRedressement')!;
    expect(r1.label).toContain('Round 1/1');
    expect(r1.label).not.toContain('/0');
  });
});

/**
 * #1117 (arbitrage user : « Faudrait globaliser ça, histoire qu'on sache pourquoi on fait un jet ») —
 * chaque étape-jet de la journée fluviale porte son ENJEU, et cet enjeu vient de la DONNÉE ÉDITABLE
 * (`stakes.json`, gabarit par id) : le flux n'apporte QUE les valeurs calculées.
 */
describe('enjeu des étapes de voyage — data-driven, valeurs calculées (#1117)', () => {
  it('les étapes du jour fluvial portent un enjeu, chacun issu d’un gabarit du voyage', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    // Vent fort de côté : louvoyage ET sauvegardes de vent sont au programme du jour.
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'tres-fort', windDir: 'cote' } } });
    poserSurLaCoqueDuTrajet(banc, 'derive');
    const jets = [reparationDeCommande(get), ...buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps].flatMap((s) => (s?.target != null ? [s] : []));
    expect(jets.length).toBeGreaterThanOrEqual(3);
    for (const s of jets) {
      expect(s.stake, `étape ${s.kind} sans enjeu`).toBeTruthy();
      // Le gabarit de la donnée est la SOURCE : aucun trou non rempli ne sort à l'écran (le résolveur
      // UNIQUE jette sur un trou sans valeur — on vérifie ici le texte RENDU).
      expect(enjeuDe(s.stake!).text).not.toMatch(/\{[a-zA-Z]+\}/);
      const cle = s.stake && 'key' in s.stake ? s.stake.key : undefined;
      expect(cle?.dataset === 'voyage' && enjeuxDeVoyage().some((e) => e.id === cle.kind), `étape ${s.kind} : enjeu hors du catalogue du voyage`).toBe(true);
    }
  });

  it('le LOUVOYAGE — étape CONDITIONNELLE (vent de côté) — porte lui aussi son enjeu, avec son % réel', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    // Vent FORT de côté : la combinaison qui EXIGE le louvoyage (sans elle, l'étape n'existe pas —
    // c'est le trou qu'une mesure sur le seul scénario par défaut laissait passer).
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'fort', windDir: 'cote' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const tack = built.steps.find((s) => s.kind === 'fleuveVirementDeBord');
    expect(tack, 'le louvoyage est bien au programme du jour').toBeTruthy();
    expect(enjeuDe(tack!.stake!).text).toMatch(/^Réussi : \+\d+ % de vitesse ; échec : \+0 %\.$/);
  });

  it('les valeurs CALCULÉES entrent dans le gabarit (dérive en km, % de vent)', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const nav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(enjeuDe(nav.stake!).text).toMatch(/dérive \d+ km en aval \(25 % de la vitesse\)/); // km calculé, % de la donnée
  });

  it('le gabarit qui manque une valeur JETTE (la donnée et le flux ne divergent pas en silence)', () => {
    expect(() => enjeuDe(stakeRef('voyage', 'fleuve-navigation', undefined, get().catalogue))).toThrow(/driftKm/);
    // FAIL-CLOSED à l'autre bout : demander l'enjeu d'un `kind` SANS gabarit JETTE — une étape muette
    // en silence est exactement ce que #1117 supprime.
    expect(() => stakeRef('voyage', 'kind-inexistant', undefined, get().catalogue)).toThrow(/aucune entrée d'enjeu/);
  });
});

/**
 * #1117 (arbitrage user, recette 4) — la RÈGLE d'une étape est à UN CLIC : le gabarit d'enjeu porte
 * sa fiche (`stakes.json` → `rule`), l'étape la transporte (`stakeRule`), et `CascadeModal`
 * compose `CodexRef`. Les fiches de navigation sont créées AU VERBATIM (MSRC 7), taguées à leur source.
 */
describe('renvoi Codex au niveau ÉTAPE (#1117)', () => {
  it('les étapes du jour fluvial portent la référence de leur règle', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'fort', windDir: 'cote' } } });
    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const jets = built.steps.filter((s) => s.target != null);
    for (const s of jets) {
      const rule = enjeuDe(s.stake).foyer;
      expect(rule, `étape ${s.kind} sans renvoi de règle`).toBeTruthy();
      expect(rule!.type).toBe('regle');
    }
  });

  it('aucune fiche de navigation ORPHELINE (chacune est référencée par ≥1 gabarit)', () => {
    const referencees = new Set(enjeuxDeVoyage().flatMap((e) => (e.rule?.type === 'regle' ? [e.rule.id] : [])));
    const navigation = get().catalogue['regles.json'].filter((r) => r.id.startsWith('navigation-'));
    expect(navigation.length).toBeGreaterThan(0);
    for (const f of navigation) expect(referencees.has(f.id), `fiche orpheline : ${f.id}`).toBe(true);
  });

  it('les fiches créées portent leur SOURCE (livre + folio + ligne)', () => {
    // Périmètre : les fiches derrière les enjeux FLUVIAUX (`fleuve-*`) — le catalogue d'enjeux sert aussi
    // la mer, dont les fiches viennent d'un autre livre.
    const ids = new Set(enjeuxDeVoyage().filter((s) => s.id.startsWith('fleuve-')).flatMap((s) => (s.rule?.type === 'regle' ? [s.rule.id] : [])));
    expect(ids.size, 'des étapes fluviales portent bien une fiche').toBeGreaterThan(0);
    for (const f of get().catalogue['regles.json'].filter((r) => ids.has(r.id))) {
      expect(f.source.book).toBe('mort-sur-le-reik-compagnon');
      expect(f.source.page).toBeGreaterThan(0);
      const chapitre = /^MSRC 0?(\d) l\.\d+(?:-\d+)?$/.exec(f.source.note ?? '')?.[1];
      expect(['6', '7'], 'le chapitre du voyage ou des écluses').toContain(chapitre);
      expect(f.descRef).toMatchObject({ book: f.source.book, ch: `0${chapitre}` });
      expect(f.desc?.length, 'le verbatim est résolu à la Source').toBeGreaterThan(60);
    }
  });
});

/**
 * #1153 L2bis — une étape-jet fluviale pose le Niveau de Compétence NU (`LDB 09 l.17`) et sort le
 * Soutien (LDB 12 l.187-200) en ligne de mod NOMMÉE ; la CIBLE reste dérivée de la valeur SOUTENUE
 * (l.189-190), au point près. Un barreur sous ÉTAT le PROUVE : la pénalité d'État sépare la nue
 * (`skillBaseValue`) de la valeur jetée (`testValue`), qu'une base fondue confondrait.
 */
describe('Navigation du jour — base NUE + Soutien NOMMÉ, cible invariante (#1153 L2bis)', () => {
  it('barreur EMPOISONNÉ soutenu : `base` = Compétence NUE, chip « Soutien », cible = valeur soutenue', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    const competence = propulsionsDuNavire(plan.vehicle!.creatureId, plan.vehicle!.upgrades, 'fluvial', get().catalogue)[0].competence;
    // Tout l'équipage sait manœuvrer (chacun est donc ÉLIGIBLE au Soutien, l.195) et tout le monde
    // est EMPOISONNÉ (eau croupie du bord) : quel que soit le barreur retenu, l'État mord SA valeur
    // jetée sans toucher son Niveau de Compétence.
    const party = get().party.map((h) => {
      const c = { ...h, skills: h.skills.map((s) => ({ ...s })), conditions: [{ id: 'empoisonne', value: 1 }] as never };
      skill(c, competence.id, 5, competence.spec);
      return c;
    });
    set({ party, travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });

    const picked = testeurPrevu({ membres: get().party }, { skill: competence })!;
    const lead = get().party.find((h) => h.id === picked.id)!;
    const nue = skillBaseValue(lead, { skill: competence });
    const jetee = testValue(lead, { skill: competence });
    expect(jetee, 'l’État mord le jet, pas le Niveau de Compétence').toBeLessThan(nue);
    expect(picked.support.bonus, 'les camarades éligibles soutiennent (l.195)').toBeGreaterThan(0);

    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const nav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(nav.actorId).toBe(lead.id);
    expect(nav.base, 'Niveau de Compétence NU (LDB 09 l.17)').toBe(nue);
    expect(soutienDe(nav), 'le Soutien est une ligne de mod NOMMÉE').toBe(picked.support.bonus);
    // CIBLE INVARIANTE : valeur SOUTENUE + Difficulté (Intermédiaire +0, aucun malus de dérive ici).
    expect(nav.target).toBe(jetee + picked.support.bonus + modificateurDeDifficulte('intermediaire', '4e'));
    // CLIQUET « zéro chip anonyme » : l'État est NOMMÉ lui aussi, il ne reste aucun écart muet.
    expect(inexplique(nav), 'aucune chip « autres » : États compris, tout est nommé').toBe(0);
  });
});

/**
 * VOLET MONO du journal-projection (#1262 V3 Lj) sur le CHEMIN RÉEL : une journée de descente en
 * route COMMANDÉE se joue d'un bloc par le pilote IMMÉDIAT (`traverseeCommandee` → `runCascadeImmediate`),
 * donc AUCUNE fenêtre ne montre les dés. Avant ce lot, ces jets mono étaient MUETS au journal (seule
 * une bande en laissait trace, #1281). Chacun laisse son entrée de dé, une fois.
 *
 * Règle de CADENCE : la cadence commandée supprime des INTERRUPTIONS, jamais des TRACES.
 */
describe('#1262 V3 Lj — journée fluviale COMMANDÉE : chaque jet mono laisse SON entrée de dé (aucune fenêtre)', () => {
  /** Les entrées de jet du journal. */
  const jetsDuJournal = () => get().journal.flatMap((e) => (e.sorte === 'jet' ? [e] : []));

  it('aucune fenêtre ne s’ouvre sur le jour, et ses jets sont TRACÉS (un par jet, zéro doublon)', () => {
    launch();
    seedBattleRng(2);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    // Route COMMANDÉE : la journée s'est résolue d'un bloc — aucune cascade de JOUR n'est restée ouverte
    // (une halte de nuit peut suivre : c'est une AUTRE surface, elle ne montre pas les dés du jour).
    expect(get().pendingCascade?.purpose ?? null, 'aucune modale de JOUR').not.toBe('travelDay');
    const lignes = jetsDuJournal();
    expect(lignes.length, `journal :\n${JSON.stringify(get().journal)}`).toBeGreaterThanOrEqual(2);
    expect(new Set(lignes.map((l) => JSON.stringify(l))).size, 'aucune entrée de dé en DOUBLE (le jet ne se redit pas)').toBe(lignes.length);
    // Chaque entrée porte le dé, la cible ET l'issue — jamais un dé nu.
    for (const l of lignes) expect(l, JSON.stringify(l)).toMatchObject({ camp: { roll: expect.any(Number), cible: expect.any(Number) }, reussi: expect.any(Boolean) });
  });

  it('cadence JOUR-PAR-JOUR (la fenêtre s’ouvre) : AUCUNE ligne de dé au journal — la rangée les montre', () => {
    launch();
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    draineCascade(get); // le joueur roule chaque étape DANS la fenêtre
    expect(jetsDuJournal(), 'la fenêtre a montré les dés : le journal ne les redit pas').toEqual([]);
  });
});

describe('#1111 — le libellé de l’étape de Navigation est celui de `composeRollLabel` (Z1)', () => {
  it('partirEnVoyage → jour de fleuve : l’étape `fleuveNavigation` porte « Navigation (<Compétence du barreur>) » du composeur', () => {
    launch();
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const nav = get().pendingCascade!.participants.find((s) => s.kind === 'fleuveNavigation')!;
    const coque = get().travelPlan!.vehicle!;
    const competence = propulsionsDuNavire(coque.creatureId, coque.upgrades, 'fluvial', get().catalogue)[0].competence;
    expect(nav.label).toBe(composeRollLabel(undefined, t('step.navigation'), { skill: competence }));
    expect(nav.label).toBe(`Navigation (${refLabel('skills', { id: competence.id, spec: competence.spec }, undefined, get().catalogue)})`);
  });
});

/**
 * #1341 — la SPÉCIALISATION d'un Test se demande par son ID, jamais par son LIBELLÉ.
 *
 * `skills.json` stocke les spécialisations en `{ id, label }` (`construction-de-bateaux` / « Construction
 * de bateaux ») et un `SkillInstance` porte l'ID (`creatures.json` : `"spec": "armes-d-hast"`).
 * `testValue` compare STRICTEMENT (`refCouvre`, `engine/skills.ts`) : une demande par libellé ne
 * matche AUCUNE instance, la compétence est réputée absente et la valeur retombe sur la caractéristique
 * NUE — le personnage est jaugé sans ses avances, en silence.
 *
 * Le site RÉEL : la réparation temporaire (`VOIES_DU_CALFAT`, `riverVoyageFlow.ts`) demandait `'Construction de bateaux'` puis
 * `'Charpentier'` — le charpentier du bord était donc jaugé à sa Dextérité nue au lieu de sa compétence.
 * La FIXTURE de ce fichier portait le même libellé (l.45) : les deux côtés se trompaient de la même
 * façon, et le test restait VERT. Elle passe à l'id avec le code.
 */
describe('#1341 — la spec d’un Test se demande par ID (la donnée en stocke un), jamais par LABEL', () => {
  /** Un charpentier : Dextérité figée à 30, +30 avances en Métier (Charpentier) → 60 s'il est TROUVÉ. */
  function charpentier(): Combatant {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Bran', seed: 21, id: 'r-bran' });
    h.characteristics.dexterite = 30;
    skill(h, 'metier', 30, 'charpentier');
    return h;
  }

  it('testValue trouve la spécialisation par son ID — le LIBELLÉ ne matche rien et perd les avances', () => {
    const h = charpentier();
    expect(testValue(h, { skill: { id: 'metier', spec: 'charpentier' } }), 'par id : Dextérité 30 + 30 avances').toBe(60);
    // Le cas FAUTIF, gardé comme contre-preuve : la demande par libellé rend la carac NUE (silencieusement).
    const libelle = entreeDe('skills', 'metier', get().catalogue)?.specs?.find((s) => s.id === 'charpentier')?.label;
    expect(testValue(h, { skill: { id: 'metier', spec: libelle } }), 'par libellé : la compétence est réputée absente').toBe(30);
  });

  it('la porte du Test de groupe jauge le charpentier AVEC ses avances', () => {
    const h = charpentier();
    const parId = testeurPrevu({ membres: [h] }, { skill: { id: 'metier', spec: 'charpentier' } });
    expect(parId?.value, 'la porte du seam voit la compétence du charpentier').toBe(60);
  });

  it('la spec demandée par le flux fluvial EXISTE dans `skills.json` (id, pas libellé)', () => {
    const specs = entreeDe('skills', 'metier', get().catalogue)?.specs ?? [];
    for (const id of ['construction-de-bateaux', 'charpentier']) {
      expect(specs.some((s) => s.id === id), `spec « ${id} » absente de skills.json`).toBe(true);
    }
  });

  it('BOUT-EN-BOUT : l’étape de réparation du gréement porte la valeur RÉELLE du charpentier du bord', () => {
    // Le charpentier EMBARQUE (spec par id, comme la donnée) ; le gréement est brisé → la réparation
    // monte l'étape `fleuveReparationDeCommande`. Sa cible DOIT venir de Métier (Charpentier), pas de la carac nue.
    launch(false, 45);
    const bran = charpentier();
    get().fixerLeGroupe([...get().party, bran]);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: plan });
    poserSurLaCoqueDuTrajet(banc, 'derive');
    const repair = reparationDeCommande(get);
    expect(repair, 'gréement brisé → une étape de réparation est montée').toBeTruthy();
    // Gunnar a Métier (Construction de bateaux) 40 avances : c'est LUI le meilleur réparateur, et sa
    // valeur ne se lit que si la spec est demandée par ID.
    const attendu = testeurPrevu({ membres: get().party }, { skill: { id: 'metier', spec: 'construction-de-bateaux' } })!;
    expect(attendu.value, 'la fixture a bien un réparateur compétent').toBeGreaterThan(45);
    expect(repair!.base, 'Niveau de Compétence NU du réparateur (jamais la carac nue)')
      .toBe(skillBaseValue(get().party.find((h) => h.id === attendu.id)!, { skill: { id: 'metier', spec: 'construction-de-bateaux' } }));
  });
});

describe('chronique fluviale (#4574) : chaque jour clos pousse son `TravelRecapDay`, fait des étapes closes du jour', () => {
  /** Les lignes d'une cascade close, rangée par rangée (`stepRecapLines`, sans phase hors catalogue). */
  const lignesDeLEtape = (st: CascadeStep): RecapLine[] => (st.participants ? st.participants.flatMap((p) => p.outcome ?? []) : (st.outcome ?? []));
  const lignesDeLaCascade = (c: PendingCascade): RecapLine[] => c.participants.flatMap(lignesDeLEtape);
  /** Une cascade close du jour où une étape du genre `kind` a des conséquences. */
  const aDesConsequences = (clos: PendingCascade[], kind: string) => clos.some((c) => c.participants.some((st) => st.kind === kind && lignesDeLEtape(st).length > 0));

  /** Joue la descente de `km` à la cadence `cadence` jusqu'à l'accostage, après 45 lignes de journal antérieures, en vidant
   *  le journal à chaque clôture de cascade : rend chaque journée poussée (halte, puis récit d'arrivée) avec les cascades
   *  closes depuis la précédente et l'état fluvial lu à la clôture de son `travelDay`. Les clôtures passent par la
   *  clôture injectée (journée jouée d'un trait) et par la validation d'étape (fenêtre, `advanceCascade`). */
  function descendre(km: number, cadence: 'commande' | 'jourParJour', contagieux: boolean, trace: Partial<MapRouteTrace>) {
    launch(false, km, trace);
    if (contagieux) set({ party: get().party.map((h, k) => (k === 0 ? { ...h, diseases: [contractDisease('verole-urticante', { incubation: 'instant', duration: enJours(5) })!] } : h)) });
    get().ecrireAuJournal(Array.from({ length: 45 }, (_, i) => entreeDeNarration(fixtureText(`ligne antérieure ${i}`))));
    const clos: PendingCascade[] = [];
    const vents: { vent: { force: string; direction: string }; pourcentageDuVent: number; derive: boolean }[] = [];
    const avantLaFin = (done: PendingCascade | null | undefined) => {
      if (!done) return;
      const river = get().travelPlan?.river;
      if (done.purpose === 'travelDay' && river) vents.push({ vent: { force: river.windForce!, direction: river.windDir! }, pourcentageDuVent: river.day?.forceDrift ? 0 : river.day?.pourcentageDuVent ?? 0, derive: !!river.day?.forceDrift });
      clos.push(done);
      set({ journal: [] });
    };
    const b = garanti(jeuBranche(), 'banc', 'jeu branché');
    setClotureDeCascade((done) => { avantLaFin(done); dispatchCascadeDone(b.get, b.set, done); });
    const ns = cascadeNs as unknown as Record<string, unknown>;
    const avancer = ns.advanceCascade as typeof cascadeNs.advanceCascade;
    vi.spyOn(ns, 'advanceCascade', 'get').mockReturnValue(((g, s) => { const d = avancer(g, s); avantLaFin(d); return d; }) as typeof cascadeNs.advanceCascade);
    const journees: { jour: TravelRecapDay; clos: PendingCascade[] }[] = [];
    let depuis = 0;
    banc.subscribe((s, p) => {
      const neuves = (s.travelPlan?.log ?? []).length > (p.travelPlan?.log ?? []).length ? s.travelPlan!.log!.slice((p.travelPlan?.log ?? []).length)
        : s.travelRecap && s.travelRecap !== p.travelRecap ? s.travelRecap.days : [];
      for (const jour of neuves) { journees.push({ jour, clos: clos.slice(depuis) }); depuis = clos.length; }
    });
    try {
      seedBattleRng(1);
      get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence });
      for (let jour = 0; jour < 8 && get().travelPlan; jour++) {
        draineCascade(get, 400);
        if (get().pendingRest) { get().fenetreValider('repos'); draineCascade(get, 400); }
      }
    } finally { vi.restoreAllMocks(); }
    expect(positionDuGroupe(get())?.lieu, 'la descente a accosté').toBe('B');
    return { journees, vents };
  }

  for (const cadence of ['commande', 'jourParJour'] as const) {
    it(`${cadence} : la journée porte EXACTEMENT les conséquences de ses cascades closes, Exposition et contagion comprises, et le vent du jour`, () => {
      const { journees, vents } = descendre(60, cadence, true, { riverPerils: [{ perilId: 'debris', chance: 100 }], riverExposure: { source: 'grande-ville-marais', mode: 'ingestion', chance: 100 } });
      expect(journees.length, 'deux jours : une halte, puis l’accostage').toBe(2);
      journees.forEach(({ jour, clos }, k) => {
        expect(clos.map((c) => c.purpose), `jour ${k + 1}`).toEqual(expect.arrayContaining(['travelDay', 'riverExposure']));
        expect(aDesConsequences(clos, 'maladie-hydrique'), `jour ${k + 1} : l’Exposition a des conséquences`).toBe(true);
        expect(jour.lines.map(({ entree }) => entree), `jour ${k + 1}`).toEqual(clos.flatMap(lignesDeLaCascade).map(({ entree }) => entree));
        expect(jour.river, `jour ${k + 1}`).toEqual(vents[k]);
      });
      expect(aDesConsequences(journees[0].clos, 'contagion'), 'la contagion du premier soir').toBe(true);
    });
  }

  it('un trajet de trois jours et plus pousse une journée par jour, au vent du jour, celle de l’accostage comprise', () => {
    const { journees } = descendre(150, 'commande', false, {});
    expect(journees.length).toBeGreaterThanOrEqual(3);
    for (const [k, { jour }] of journees.entries()) expect([jour.river?.vent.force, jour.kmTo > jour.kmFrom], `jour ${k + 1}`).toEqual([expect.any(String), true]);
    expect(journees[journees.length - 1].jour.kmTo, 'la dernière journée finit à l’accostage').toBe(150);
  });
});

describe('#5167 — la halte d’une nuit sans jet attend le Test qui tient la main, puis la descente reprend', () => {
  it('un héros Brisé à la halte : le Test de fin de Round ouvert la nuit se valide, et la descente commandée arrive', () => {
    launch(false, 90);
    let brise = false;
    seedBattleRng(1);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    const tests: string[] = [];
    for (let garde = 0; garde < 50 && get().travelPlan; garde++) {
      if (get().pendingRest) {
        if (!brise) set({ party: get().party.map((h) => (h.id === 'r-otto' ? { ...h, conditions: [{ id: 'brise', value: 1 }] } : h)) });
        brise = true;
        get().fenetreValider('repos');
        continue;
      }
      const p = get().pendingCascade;
      expect(p, `la descente s’arrête à ${get().travelPlan?.kmDone} km sans fenêtre ouverte`).toBeTruthy();
      const etape = p!.participants[p!.cursor];
      if (etape) tests.push(`${etape.actorId}:${etape.label}`);
      avanceEtapeCascade(get, () => 1);
    }
    expect(tests, 'le Test du Brisé s’est ouvert en fenêtre').toContain('r-otto:Récupération du Brisé');
    expect(get().travelPlan, 'la descente est arrivée').toBeNull();
    expect(get().travelRecap?.status).toBe('arrived');
    expect(get().compagnies[0].routesFinies, 'la route finie').toEqual([{ route: get().worldMap!.routes[0].id, jour: dayIndex(get().gameTime - 1) }]);
  });
});

// #6551 — le jour sur la rivière tire la rencontre du jour par le même dé et le même applier que le jour à terre, sur la
// table que le modèle de l'édition nomme pour la rivière ; aucune sans table nommée. Les tables du jour sont posées en
// fixture. LDB 51 l.208 ; CRB 076 l.183
describe('rencontre du jour sur la rivière : la table que le modèle nomme pour la rivière (#6551)', () => {
  const rangee = (id: string) => ({ id, label: id, min: 1, max: 10 });
  /** Le jour sur la rivière sous l'édition `progression`, le dé du jour à la face de la route : la rangée tirée, aucune
   *  sans dé du jour. */
  const tireeSurLaRiviere = (progression?: '5e') => {
    launch(false, 45, { perilDie: 3 });
    if (progression) set({ party: get().party.map((h) => ({ ...h, progression })) });
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'peripeties', rangee: rangee('rangee-des-peripeties') },
      { id: 'rencontres-de-route', lieu: 'route', rangee: rangee('rangee-de-la-route') },
      { id: 'rencontres-de-riviere', lieu: 'riviere', rangee: rangee('rangee-de-la-riviere') },
    ], progression ?? '4e'));
    const trajet = get().worldMap!.routes[0];
    set({ travelPlan: garanti(planDeDescente(get, trajet.id, lieuDeTest('A'), lieuDeTest('B'), trajet, 'barge-fluviale'), trajet.id, 'plan fluvial') });
    const duJour = buildRiverDayCascade(get, set, trajet).steps.find((s) => s.kind === 'rencontreDeVoyageDuJour');
    if (!duJour) return null;
    const tire = { ...duJour, table: { ...duJour.table!, result: { id: 'rencontre', roll: 3, die: 3, lines: [] } } };
    const [tirage] = applierDe(tire.kind)!(get, set, tire, undefined, { steps: [tire], index: 0 })!.insert!;
    const table = garanti(entreeDe('effectTables', tirage.table!.tableId, get().catalogue), tirage.table!.tableId, 'table tirée');
    return { kind: tirage.kind, rangee: table.entries[0].id };
  };

  it('édition 5e : le dé du jour fait tirer la table de rivière du modèle', () => {
    expect(tireeSurLaRiviere('5e')).toEqual({ kind: 'rencontreDeVoyage', rangee: 'rangee-de-la-riviere' });
  });

  it('édition 4e : le modèle ne nomme aucune table pour la rivière, le jour fluvial ne tire rien', () => {
    expect(tireeSurLaRiviere()).toBeNull();
  });
});

// CRB 038 l.13. Reprendre au point où la journée de navigation a déjà fixé ses kilomètres.
it.each(['arrivée', 'naufrage', 'halte'] as const)('un minuit fluvial en 5e sous Aux Armes interrompt la traversée avant la suite (%s)', (issue) => {
  launch();
  banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off', 'combat-aa-blessures': 'aa', 'voyage-heure-de-depart': false } }));
  const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale', { cadence: 'jourParJour' })!;
  const debut = issue === 'halte' ? 23 * 60 : 8 * 60;
  const jour = { kmFrom: 0, kmTo: issue === 'arrivée' ? plan.km : 0, hours: 24, lines: [] };
  get().party.forEach(feedFromMeal);
  const h = get().party[0];
  h.wounds.current = h.wounds.max - 1;
  set({
    gameTime: debut, lastUpkeepDay: 0,
    travelPlan: { ...plan, river: { ...plan.river!, pendingFinish: { etape: 'exposition', jour } } },
  });
  if (issue === 'naufrage') {
    poserSurLaCoqueDuTrajet(banc, 'naufrage');
    set(avecLaPosition(get(), null));
  }
  continueRiverDayAfterExposure(get, set);
  expect(get().gameTime).toBe(MINUTES_PER_DAY);
  expect(get().travelPlan?.river?.pendingFinish?.etape).toBe('contagion');
  expect(get().pendingCascade?.purpose).toBe('riverExposure');
  set({ pendingCascade: structuredClone(get().pendingCascade), travelPlan: structuredClone(get().travelPlan) });
  const jets = draineCascade(get, 30, () => 1);
  expect(jets.filter((k) => k === 'recuperation')).toHaveLength(1);
  expect(get().party[0].wounds.current).toBe(h.wounds.max);
  expect(get().lastUpkeepDay).toBe(1);
  expect(get().gameTime).toBe(MINUTES_PER_DAY + (issue === 'halte' ? 18 * 60 : debut));
  if (issue === 'halte') expect(get().pendingRest?.travelHalt).toBe(true);
  else expect(get().travelPlan).toBeNull();
  // C11c, C12 (#7051)
  expect(get().journal.filter((e) => e.sorte === 'jalon'), 'l’accostage fluvial, ou le naufrage, a son jalon').toEqual({
    'arrivée': [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('B'), nom: 'Altdorf' }, eaux: 'fleuve' })],
    naufrage: [entreeDeJalon({ flux: 'voyage', moment: 'naufrage' })],
    halte: [],
  }[issue]);
  if (issue === 'naufrage') expect(lieuDuGroupe(get())?.id, 'le groupe gagne à pied le lieu le plus proche').toBe(lieuDeTest('A'));
});

// MSRC 07 l.38-41, l.72-105 ; #4574 L2
describe('États du bateau fluvial : la coque du trajet en porte la seule vérité', () => {
  const coque = () => get().travelPlan!.vehicle!;
  const faitsDEtat = (a: readonly EntreeDuJournal[] | undefined) => (a ?? []).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' ? [e] : []));
  const rate = { roll: 99, target: 60, sl: drFixe(-4), success: verdictFixe(false) };
  const reussi = { roll: 5, target: 60, sl: drFixe(5), success: verdictFixe(true) };
  /** L'étape `kind` jouée par le premier héros, à l'issue `result` : rend l'issue de son applier. */
  function jouer(kind: CascadeStep['kind'], result: CascadeStep['result'], meta?: CascadeStep['meta']) {
    const step = {
      id: kind, kind, actorId: get().party[0].id, icon: 'nautique/vent' as const, label: fixtureText(kind), rollLabel: 'Voile',
      teste: TESTE_DE_TEST, base: 40, difficulty: 'accessible' as const, target: 60, result, interactive: true, ...(meta ? { meta } : {}),
    };
    return applierDe(kind)!(get, set, step, get().party[0], { steps: [step], index: 0 });
  }
  /** Le fait d'État `id` de valeur `valeur` sur la coque du trajet, au camp du groupe. */
  const etatDeLaCoque = (id: string, valeur: number) => expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ genre: 'etat', id, cible: coque().id, camp: 'groupe', valeur }) });

  beforeEach(() => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
  });

  it('bateau de route, Critique au gréement : l’entrée du Critique de navire, puis « Dérive » sur la coque, que la journée suivante lit', () => {
    seedBattleRng(3);
    const applique = jouer('fleuveGreement', rate)?.applique ?? [];
    const i = applique.findIndex((e) => e.sorte === 'critiqueDeNavire');
    expect(applique[i]).toMatchObject({ sorte: 'critiqueDeNavire', critique: { localisation: 'greement' } });
    expect(applique[i + 1]).toEqual(etatDeLaCoque('derive', 1));
    expect(hasCondition(coque(), 'derive', get().catalogue)).toBe(true);
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    expect(reparationDeCommande(get)?.kind).toBe('fleuveReparationDeCommande');
    expect(malus(steps.find((s) => s.kind === 'fleuveNavigation')!).map((m) => [m.ref, m.value])).toEqual([[RULE_REF['navigation-greement'], -20]]); // MSRC 07 l.41
  });

  it('chavirage raté : « Chaviré » +1 sur la coque ; le redressement réussi le lève (−1)', () => {
    expect(faitsDEtat(jouer('fleuveChavirage', rate)?.applique)).toEqual([etatDeLaCoque('chavire', 1)]);
    expect(faitsDEtat(jouer('fleuveRedressement', reussi, { rightRound: 0, rightRounds: 3 })?.applique)).toEqual([etatDeLaCoque('chavire', -1)]);
    expect(hasCondition(coque(), 'chavire', get().catalogue)).toBe(false);
  });

  it('calfatage réussi d’une voie d’eau : « Voie d’eau » −1, « Réparation temporaire » +1, puis les Blessures rendues au dé, dans cet ordre', () => {
    poserSurLaCoqueDuTrajet(banc, 'voie-d-eau');
    coque().wounds.current = 30;
    const calfatage: CascadeStep = {
      id: 'calfatage', kind: 'fleuveReparationDeBreche', actorId: get().party[0].id, icon: 'nautique/vent', label: fixtureText('calfatage'),
      rollLabel: 'Métier', teste: TESTE_DE_TEST, difficulty: 'accessible', target: 60, result: reussi,
    };
    const { etapes, applique } = appliquerEnChaine(get, set, calfatage, desEnSuite([7]), { hero: get().party[0] });
    expect(etapes.map((e) => e.de?.spec)).toEqual([undefined, { n: 1, sides: 10 }]);
    expect(applique.filter((e) => e.sorte === 'fait')).toEqual([
      etatDeLaCoque('voie-d-eau', -1),
      etatDeLaCoque('reparation-temporaire', 1),
      expect.objectContaining({ fait: expect.objectContaining({ genre: 'blessures', cible: coque().id, valeur: 7 }) }),
    ]);
  });

  describe('la mémoire des Critiques du navire de campagne (MSRC 07 l.72-117)', () => {
    const embarquer = () => set({ travelPlan: buildRiverPlan(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const subir = (localisation: string) => {
      subirLesCritiques(banc, { coqueId: coque().id, file: [{ id: localisation }] });
      set({ pendingCascade: null });
    };
    beforeEach(() => {
      set({ vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest() } });
      embarquer();
    });

    it('la brèche non colmatée fuit encore au voyage suivant ; colmatée, elle ne fuit plus et garde ses suites', () => {
      subir('coque');
      expect(get().vessel!.criticals).toEqual(['coque-fluvial']);
      const fuite = () => stacks(voyageShip(get, 'fluvial')!.hull, 'voie-d-eau', get().catalogue);
      expect(fuite()).toBe(1);
      jouer('fleuveReparationDeBreche', reussi);
      expect(get().vessel!.criticals).toEqual([]);
      expect(fuite()).toBe(0);
      set({ travelPlan: null });
      embarquer();
      expect(coque().critEntriesSuffered).toEqual([]);
      expect(stacks(coque(), 'voie-d-eau', get().catalogue)).toBe(0);
      expect(reparationTemporaireTient(get().vessel!)).toBe(true);
    });

    it('la commande réparée oublie le Critique qui l’avait ôtée, et lui seul', () => {
      subir('greement');
      subir('coque');
      expect(get().vessel!.criticals).toEqual(['greement-fluvial', 'coque-fluvial']);
      jouer('fleuveReparationDeCommande', reussi);
      expect(get().vessel!.criticals).toEqual(['coque-fluvial']);
      expect(coque().critEntriesSuffered).toEqual(['coque-fluvial']);
    });

    it('arrivé la commande brisée, il repart à la dérive tant qu’elle n’est pas réparée ; réparée, il repart libre (MSRC 07 l.78-82)', () => {
      subir('greement');
      const repartir = () => { set({ travelPlan: null }); embarquer(); };
      const etats = () => coque().conditions.map((e) => e.id);
      repartir();
      expect(etats()).toEqual(['derive']);
      expect(voyageShip(get, 'fluvial')!.hull.conditions.map((e) => e.id)).toEqual(['derive']);
      jouer('fleuveReparationDeCommande', reussi);
      repartir();
      expect(etats()).toEqual([]);
    });

    it('le gouvernail brisé l’est encore au départ suivant (MSRC 07 l.86)', () => {
      subir('gouvernail');
      set({ travelPlan: null });
      embarquer();
      expect(coque().conditions.map((e) => e.id)).toEqual(['gouvernail-brise']);
    });

    it('la superstructure ne laisse pas d’avarie : rien au registre, aucune réparation à payer au port (MSRC 07 l.92-94)', () => {
      expect(ouvrirLesCritiques(get, set, { coqueId: coque().id, file: [{ id: 'superstructure' }] }).filter((e) => e.sorte === 'critiqueDeNavire')).toHaveLength(1);
      set({ pendingCascade: null });
      expect(get().vessel!.criticals ?? []).toEqual([]);
      expect(devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue).refusReparation).toEqual({ motif: 'hullIntact' });
      subir('coque');
      expect(devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue).refusReparation).not.toEqual({ motif: 'hullIntact' });
    });
  });

  it('échoué, renflouage raté : la journée ne progresse pas, son relevé le dit, et le renflouage se rouvre ; sa réussite lève « Échoué » (MSRC 7 l.99)', () => {
    poserSurLaCoqueDuTrajet(banc, 'echoue');
    runRiverDays(get, set);
    expect(draineCascade(get, 50, () => 100)).toContain('fleuveEchouageForce');
    const [jour] = get().travelPlan!.log!;
    expect(jour.kmTo).toBe(jour.kmFrom);
    expect(jour.river?.echoue).toBe(true);
    expect(hasCondition(coque(), 'echoue', get().catalogue)).toBe(true);
    const renflouage = buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveEchouageForce');
    expect(renflouage).toBeTruthy();
    expect(faitsDEtat(jouer('fleuveEchouageForce', reussi)?.applique)).toEqual([etatDeLaCoque('echoue', -1)]);
  });

  it('réparateur non piloté : la voie d’eau ouvre l’étape de calfatage, que la cascade résout d’office (#1508)', () => {
    banc.recomposer(catalogueDeTest({ ...livreDe(get().catalogue), 'river-perils.json': {
      ...get().catalogue['river-perils.json'],
      perils: get().catalogue['river-perils.json'].perils.map((p) => (p.id === 'rochers' ? { ...p, onHit: { hullDamage: 0, holeChancePct: 100 } } : p)),
    } }));
    const lots = [{ uid: 'l1', cargoId: 'vin-eau-de-vie', enc: 5, basePriceGold: 1 }, { uid: 'l2', cargoId: 'laine-terre', enc: 7, basePriceGold: 1 }];
    set({ party: get().party.map((h) => ({ ...h, aiControlled: true })), vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest(), cargo: lots } });
    seedBattleRng(8);
    const detect = {
      id: 'river-peril-0', kind: 'fleuveDetectionDePeril' as const, actorId: get().party[0].id, icon: 'nautique/louvoyage' as const, label: fixtureText('Détection'),
      result: rate, meta: { perilId: 'rochers' },
    };
    const { applique } = appliquerEnChaine(get, set, detect, deMin);
    expect(get().vessel!.cargo, 'l’eau gâte la laine, pas le vin en tonneau (MSRC 7 l.105)').toEqual([lots[0]]);
    expect(faitsDe(applique).filter((f) => f.genre === 'chargement')).toMatchObject([{ cible: 'navire-1', contenu: 'cargaison', valeur: -7, total: 5 }]);
    expect(draineEtapes(get).map((e) => [e.kind, !!e.result]), 'le calfatage est jeté d’office').toEqual([['fleuveReparationDeBreche', true]]);
    const [calfatage] = get().journal.flatMap((e) => (e.sorte === 'jet' ? [e] : []));
    expect(hasCondition(coque(), calfatage.reussi ? 'reparation-temporaire' : 'naufrage', get().catalogue)).toBe(true);
  });

  it('chavirage sans barreur : « Naufrage » +1 sur la coque, à la source du chavirage sans barreur', () => {
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'ramer' && s.id !== 'voile') })) });
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'tres-fort', windDir: 'cote' } } });
    const { log } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    expect(faitsDEtat(log).filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'naufrage')).toEqual([
      expect.objectContaining({ source: { libelle: t('fleuve.chavirageSansBarreur') }, fait: { genre: 'etat', id: 'naufrage', cible: coque().id, camp: 'groupe', valeur: 1 } }),
    ]);
  });
});


describe('les écluses de la route (MSRC 06 l.53-85 ; MyEdO/game#7624)', () => {
  const embarquer = (ecluses: number, km = 45) => {
    launch(false, km, { ecluses });
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    set({ pendingCascade: null });
  };
  const ecluse = () => garanti(findRiverPeril('ecluse', get().catalogue)?.ecluse, 'ecluse', 'manœuvre');
  const coque = () => get().travelPlan!.vehicle!;
  const atteintes = () => buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.filter((s) => s.kind === 'fleuveEcluse').map((s) => s.id);
  const approche = (barreur: string | undefined) => {
    const step = { id: 'e', kind: 'fleuveEcluse' as const, icon: 'nautique/coque' as const, label: fixtureText('Écluse') };
    const barre = { id: 'b', kind: 'fleuveNavigation' as const, actorId: barreur, icon: 'nautique/coque' as const, label: fixtureText('Barre') };
    return applierDe('fleuveEcluse')!(get, set, step, undefined, { steps: [barre, step], index: 1 });
  };
  const manoeuvre = (dr: number, success = false) => {
    const step = {
      id: 'e-manoeuvre', kind: 'fleuveManoeuvreDEcluse' as const, actorId: 'r-otto', icon: 'nautique/coque' as const, label: fixtureText('Manœuvre'),
      result: { roll: 50, target: 40, sl: drFixe(dr), success: verdictFixe(success) },
    };
    const genres = (applierDe('fleuveManoeuvreDEcluse')!(get, set, step, get().party.find((h) => h.id === 'r-otto'), { steps: [step], index: 0 })?.insert ?? []).map((s) => s.kind);
    const { eclusesFranchies = 0, porteAbimee = 0 } = get().travelPlan!.river!;
    return { genres, franchies: eclusesFranchies, porteAbimee };
  };
  const tomber = (kind: 'fleuve-ecluse-choc' | 'fleuve-ecluse-porte' | 'fleuve-ecluse-heures' | 'fleuve-ecluse-blessures' | 'fleuve-ecluse-amende', total: number, meta?: CascadeStep['meta']) => {
    const step: CascadeStep = { id: 't', kind, icon: 'nautique/coque', label: fixtureText('Dé'), meta, de: { spec: { n: 1, sides: 10 }, result: { roll: total, total } } };
    return applierDe(kind)!(get, set, step, undefined, { steps: [step], index: 0 })?.insert ?? [];
  };
  const charpentier = (success: boolean, meta?: CascadeStep['meta']) => {
    const step = {
      id: 't', kind: 'fleuve-ecluse-travaux' as const, icon: 'voyage/reparer' as const, label: fixtureText('Travaux'), meta,
      result: { roll: 50, target: 30, sl: drFixe(0), success: verdictFixe(success) },
    };
    return applierDe('fleuve-ecluse-travaux')!(get, set, step, undefined, { steps: [step], index: 0 })?.insert ?? [];
  };

  it('sans barreur au jour, qui manœuvre est au choix du groupe, le plus agile proposé (LDB 12 l.189)', () => {
    embarquer(1);
    set({ party: get().party.filter((h) => h.id !== 'r-gunnar') });
    const [manoeuvreur] = garanti(approche(undefined)?.insert, 'ecluse', 'Test de la manœuvre');
    const meilleur = garanti(testeurPrevu({ membres: get().party }, { characteristic: 'agilite' }), 'agilite', 'le plus agile');
    expect([manoeuvreur.actorId, candidatsDeLEtape(manoeuvreur)?.map((c) => c.id).sort()]).toEqual([meilleur.id, get().party.map((h) => h.id).sort()]);
  });

  it('jalonnent la route : seules celles que la journée atteint se présentent, et la franchie ne revient pas', () => {
    embarquer(1, 4500);
    expect(atteintes()).toEqual([]);
    embarquer(2, 1);
    expect(atteintes()).toEqual(['fleuve-ecluse-0', 'fleuve-ecluse-1']);
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, eclusesFranchies: 1 } } });
    expect(atteintes()).toEqual(['fleuve-ecluse-1']);
  });

  it('le batelier passe sans Test ; tout autre barreur jette l’Agilité à la Difficulté du livre', () => {
    embarquer(1);
    expect(approche('r-otto')?.insert).toMatchObject([{ kind: 'fleuveManoeuvreDEcluse', actorId: 'r-otto', teste: { characteristic: 'agilite' }, difficulty: ecluse().difficulty }]);
    expect(get().travelPlan!.river!.eclusesFranchies ?? 0).toBe(0);
    const passe = approche('r-gunnar');
    expect([passe?.insert ?? [], get().travelPlan!.river!.eclusesFranchies]).toEqual([[], 1]);
  });

  it('réussie, le bateau est dedans ; manquée, chaque DR a son palier : le choc à la coque, la porte abîmée, et le bateau dedans ou à représenter', () => {
    embarquer(1);
    expect(manoeuvre(2, true)).toEqual({ genres: [], franchies: 1, porteAbimee: 0 });
    for (const { drMin = -9, chocs, porte = 0, entre } of ecluse().paliers) {
      for (const [k, { hullDamage, echouageChancePct }] of chocs.entries()) {
        embarquer(1);
        const avant = coque().wounds.current;
        const issue = manoeuvre(drMin);
        const genres = chocs.length === 1 ? issue.genres : tomber('fleuve-ecluse-choc', k + 1, { dr: drMin }).map((s) => s.kind);
        if (chocs.length > 1) expect(issue.genres).toEqual(['fleuve-ecluse-choc']);
        expect(avant - coque().wounds.current).toBe(Math.max(0, hullDamage - BE_DE_LA_BARGE));
        const abimee = Math.max(0, porte - ecluse().bonusDEndurance);
        expect(get().travelPlan!.river!.porteAbimee ?? 0).toBe(abimee);
        expect(get().travelPlan!.river!.eclusesFranchies ?? 0).toBe(entre ? 1 : 0);
        expect(genres, `DR ${drMin}`).toEqual([...(echouageChancePct ? ['fleuve-chance-echouage'] : []), ...(abimee ? ['fleuve-ecluse-porte'] : []), ...(entre ? (abimee ? ['fleuve-ecluse-travaux'] : []) : ['fleuveEcluse'])]);
      }
    }
  });

  it('la porte abîmée retient le bateau jusqu’à la fin des travaux, puis le groupe paie chaque point et l’amende', () => {
    embarquer(1);
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, porteAbimee: 12 } } });
    const { genres } = manoeuvre(1, true);
    expect(genres).toEqual(['fleuve-ecluse-travaux']);
    expect(charpentier(false, { rendues: 2 })).toMatchObject([{ kind: 'fleuve-ecluse-heures', meta: { rendues: 2, reussi: false } }]);
    expect(tomber('fleuve-ecluse-heures', 4, { rendues: 2, reussi: false }), 'manqué, ses heures passent et le Test recommence').toMatchObject([{ kind: 'fleuve-ecluse-travaux', difficulty: ecluse().travaux.difficulty, meta: { rendues: 2 } }]);
    const [premier, second] = [...tomber('fleuve-ecluse-heures', 6, { reussi: true }), ...tomber('fleuve-ecluse-blessures', 7)];
    expect([premier?.kind, second?.kind, second?.meta]).toEqual(['fleuve-ecluse-blessures', 'fleuve-ecluse-travaux', { rendues: 7 }]);
    expect(get().travelPlan!.river!.heuresDues).toBe(10);
    expect(tomber('fleuve-ecluse-blessures', 5, { rendues: 7 })[0]?.kind).toBe('fleuve-ecluse-amende');
    const avant = toBrass(totalDesBourses(get().party));
    tomber('fleuve-ecluse-amende', 3);
    expect(avant - toBrass(totalDesBourses(get().party))).toBe(12 * ecluse().travaux.brassParPoint + toBrass({ gold: 3, silver: 0, brass: 0 }));
    expect(get().travelPlan!.river!.porteAbimee).toBeUndefined();
  });

  it('l’amende prend ce que porte le pot, jamais la bourse d’un membre à gages (MyEdO/game#7875)', () => {
    const { composition } = catalogueDuProcessus();
    banc = ouvrirLeBanc({ catalogue: catalogueAvec({}, { ...composition, regles: { ...composition.regles, 'solde-des-hommes-de-main': true } }) });
    embarquer(1);
    set({
      travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, porteAbimee: 12 } },
      party: get().party.map((h, i) => withBourseMoney(i ? { ...h, gages: { payeeJusqua: 9999 } } : h, fromBrass(i ? 24000 : 100), idsDeTest)),
    });
    tomber('fleuve-ecluse-amende', 3);
    expect(get().party.map((h) => toBrass(bourseOf(h)))).toEqual(get().party.map((_, i) => (i ? 24000 : 0)));
  });

  it('la porte détruite, dehors, se remplace d’abord ; l’amende payée, le bateau se représente', () => {
    embarquer(1);
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, porteAbimee: 12 } } });
    tomber('fleuve-ecluse-porte', 12);
    expect(approche('r-otto')?.insert?.map((s) => s.kind), 'elle tient encore').toEqual(['fleuveManoeuvreDEcluse']);
    tomber('fleuve-ecluse-porte', 11);
    expect(approche('r-otto')?.insert).toMatchObject([{ kind: 'fleuve-ecluse-travaux', meta: { dehors: true } }]);
    expect(tomber('fleuve-ecluse-heures', 6, { dehors: true, reussi: true })).toMatchObject([{ kind: 'fleuve-ecluse-blessures', meta: { dehors: true } }]);
    expect(tomber('fleuve-ecluse-blessures', 12, { dehors: true })).toMatchObject([{ kind: 'fleuve-ecluse-amende', meta: { dehors: true } }]);
    expect(tomber('fleuve-ecluse-amende', 3, { dehors: true }).map((s) => s.kind)).toEqual(['fleuveEcluse']);
    expect(get().travelPlan!.river).toMatchObject({ porteAbimee: undefined, blessuresDeLaPorte: undefined });
    expect(get().travelPlan!.river!.eclusesFranchies ?? 0).toBe(0);
  });

  it('les heures dues au-delà de la journée passent aux suivantes', () => {
    launch(false, 4500);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const journee = baseHoursPerDay(get().worldMap!);
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, heuresDues: journee + 3 } } });
    draineCascade(get);
    expect(get().travelPlan!.kmDone, 'la journée entière à quai').toBe(0);
    expect(get().travelPlan!.river!.heuresDues).toBe(3);
  });
});

/**
 * Les PÉRILS qu'une table de voyage tire (`perilDuBateau`) : celui que le bateau subit sans Test, son échouage ou un État de
 * sa coque, et celui dont l'échec blesse des DR perdus. SYL 09 l.137-139
 */
describe('les périls subis d’une table du jour', () => {
  const source = { book: 'sylvania', page: 23 };
  const fixture = catalogueDeTest({});
  const peril = (id: string) => idDeFixtureSousCatalogue('riverPeril', id, undefined, fixture);
  const ALGUES = peril('algues-de-fixture');
  const HAUT_FOND = peril('haut-fond-de-fixture');
  const ECUEIL = peril('ecueil-de-fixture');
  const ALOURDI = idDeFixtureSousCatalogue('etat', 'alourdi-de-fixture', undefined, fixture);
  const reik = () => get().worldMap!.routes[0];

  /** Une descente dont la route porte le péril `perilId`, tombé à coup sûr ; rend l'étape de sa chance. */
  function devant(perilId: string): CascadeStep {
    launch(false, 45, { riverPerils: [{ perilId, chance: 100 }] });
    const fond = get().catalogue;
    banc.recomposer(catalogueDeTest({
      ...livreDe(fond),
      'etats.json': [...fond['etats.json'], { id: ALOURDI, type: 'etats', label: 'Alourdi', source, marqueCouleur: '#775533', passive: [{ op: 'moveMod', mod: -1 }, { op: 'testMod', amount: -1, unite: 'dr' }] }],
      'river-perils.json': { ...fond['river-perils.json'], perils: [...fond['river-perils.json'].perils,
        { id: ALGUES, label: 'Algues', kind: 'certain', etat: { id: ALOURDI }, ref: 'SYL 09 l.137', source },
        { id: HAUT_FOND, label: 'Haut-fond', kind: 'certain', echouage: true, ref: 'SYL 09 l.139', source },
        { id: ECUEIL, label: 'Écueil', kind: 'navigation', difficulty: 'complexe', manoeuvre: true, echec: { hullHits: 1, damagePerHit: 12, plusDR: true, echouageChancePct: 20 }, ref: 'SYL 09 l.138', source },
      ] },
      'vehicles.json': fond['vehicles.json'].map((v) => (v.id === 'barge-fluviale' ? { ...v, manoeuvre: 2 } : v)),
    }));
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), reik(), 'barge-fluviale')! });
    return garanti(buildRiverDayCascade(get, set, reik()).steps.find((s) => s.kind === 'fleuveTestDePeril'), perilId, 'péril');
  }

  it('un État de la coque se pose sans Test, ralentit la descente et pénalise la barre (SYL 09 l.137)', () => {
    const chance = devant(ALGUES);
    const coque = () => get().travelPlan!.vehicle!;
    const avant = vitesseDeDescente(reik(), 'barge-fluviale', coque(), get().catalogue);
    expect(survenir(chance).ouvertes).toEqual([]);
    expect(hasCondition(coque(), ALOURDI, get().catalogue)).toBe(true);
    expect(vitesseDeDescente(reik(), 'barge-fluviale', coque(), get().catalogue)).toBe(avant - 1);
    const barre = garanti(buildRiverDayCascade(get, set, reik()).steps.find((s) => s.kind === 'fleuveNavigation'), 'barre', 'Navigation');
    expect(barre.modsDR).toContainEqual(expect.objectContaining({ label: 'Alourdi', dr: -1 }));
  });

  it('une route qui pose la vitesse du bateau la perd comme la sienne : une avarie la réduit de même (MDG 13 l.708-716)', () => {
    devant(ALGUES);
    const coque = structuredClone(get().travelPlan!.vehicle!);
    const vitesse = (route: MapRoute) => vitesseDeDescente(route, 'barge-fluviale', coque, get().catalogue);
    const sienne = vitesse(reik()), posee: MapRoute = { ...reik(), speed: { 'barge-fluviale': sienne } };
    expect(vitesse(posee), 'témoin : intacte').toBe(sienne);
    coque.critEntriesSuffered = ['vergue-detachee'];
    expect([vitesse(reik()), vitesse(posee)]).toEqual([sienne / 2, sienne / 2]);
  });

  it('l’échouage subi blesse la coque et ouvre le renflouage (SYL 09 l.139)', () => {
    const chance = devant(HAUT_FOND);
    expect(survenir(chance).ouvertes.map((s) => s.kind)).toEqual(['fleuveEchouageForce']);
    expect(hasCondition(get().travelPlan!.vehicle!, 'echoue', get().catalogue)).toBe(true);
  });

  it.each([[-1, 13], [-4, 16], [2, 12]])('la collision ratée à %i DR inflige %i Dégâts, moins le BE de la coque : ses DR perdus s’ajoutent, la Manœuvre du bateau est à la barre (SYL 09 l.138)', (sl, degats) => {
    const evitement = garanti(survenir(devant(ECUEIL)).ouvertes[0], ECUEIL, 'évitement');
    expect(evitement.difficulty).toBe('complexe');
    expect(evitement.modsDR).toContainEqual(expect.objectContaining({ dr: 2 }));
    const coque = () => get().travelPlan!.vehicle!.wounds.current;
    const avant = coque();
    const issue = appliquerEnChaine(get, set, { ...evitement, result: { roll: 90, target: 30, sl: drFixe(sl), success: verdictFixe(false) } }, deFixe(100));
    expect(avant - coque()).toBe(degats - 4);
    expect(issue.ouvertes).toEqual([]);
  });

  /** L'op `perilDuBateau` du péril `perilId`, jouée séquence close, comme sous le pilote immédiat. */
  const subir = (perilId: typeof ALGUES) => {
    devant(perilId);
    set({ pendingCascade: null });
    applyEffects(get, set, [{ type: 'ops', on: 'groupe', ops: [{ op: 'perilDuBateau', peril: { id: perilId } }] }]);
  };

  it('l’op `perilDuBateau` fait survenir son péril dans la descente, séquence close (SYL 09 l.137-139)', () => {
    subir(ALGUES);
    expect(hasCondition(get().travelPlan!.vehicle!, ALOURDI, get().catalogue)).toBe(true);
    expect(get().pendingCascade).toBeNull();
    subir(HAUT_FOND);
    expect(get().pendingCascade?.participants.map((e) => e.kind)).toEqual(['fleuveEchouageForce']);
    subir(ECUEIL);
    expect(get().pendingCascade?.participants.map((e) => e.kind)).toEqual(['fleuvePerilNavigation']);
  });

  it('le navire du groupe garde l’État de sa coque jusqu’à un lieu où l’amarrer (SYL 09 l.137)', () => {
    devant(ALGUES);
    set({ vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest() } });
    const partir = () => set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), reik(), 'barge-fluviale')! });
    partir();
    applyEffects(get, set, [{ type: 'ops', on: 'groupe', ops: [{ op: 'perilDuBateau', peril: { id: ALGUES } }] }]);
    partir();
    expect(hasCondition(get().travelPlan!.vehicle!, ALOURDI, get().catalogue)).toBe(true);
    const accoster = (amarrage?: 'simple') => {
      partir();
      const plan = get().travelPlan!;
      const carte = get().worldMap!;
      set({ worldMap: { ...carte, places: carte.places.map((p) => ({ ...p, amarrage })) }, travelPlan: { ...plan, kmDone: plan.km } });
      runRiverDays(get, set);
      partir();
      return hasCondition(get().travelPlan!.vehicle!, ALOURDI, get().catalogue);
    };
    expect([accoster(), accoster('simple')]).toEqual([true, false]);
  });
});
