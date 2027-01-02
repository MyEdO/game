import { describe, it, expect, beforeEach } from 'vitest';
import {
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  livreDe,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { vitesseDeDescente } from './etatDeLaDescente';
import { buildRiverDayCascade, runRiverDays } from './riverVoyageFlow';
import { hasCondition } from '../engine/conditions';
import { appliquerEnChaine } from './cascade.testkit';
import { baseHoursPerDay } from './devisDeTrajet';
import { applyEffects } from './effets/effets';
import type { CascadeStep } from './pendings/cascade';
import { deFixe, deMin } from '../engine/dice.testkit';
import { garanti } from '../lib/garanti';
import { type MapRoute, type MapRouteTrace } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { mettreAQuai, quai, riverMap, type TrajetDuBanc } from './descente.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const launch = (...trajet: TrajetDuBanc) => mettreAQuai(banc, ...trajet);

/** Le péril `check` du jour, sa chance tombée au plus bas, derrière les étapes `avant` : ce que ses appliers ont dit, et le
 *  Test qui attend un joueur. MSRC 31 l.3-33 ; MSRC 32 l.3-17 */
const survenir = (check: CascadeStep, avant: CascadeStep[] = [], lire = get) => appliquerEnChaine(lire, set, check, deMin, { avant });

/**
 * Les PÉRILS qu'une table de voyage tire (`perilDuBateau`) : celui que le bateau subit sans Test, son échouage ou un État de
 * sa coque, et celui dont l'échec blesse des DR perdus. SYL 09 l.135-137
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
        { id: ALGUES, label: 'Algues', kind: 'certain', etat: { id: ALOURDI }, source },
        { id: HAUT_FOND, label: 'Haut-fond', kind: 'certain', echouage: true, source },
        { id: ECUEIL, label: 'Écueil', kind: 'navigation', difficulty: 'complexe', manoeuvre: true, echec: { hullHits: 1, damagePerHit: 12, plusDR: true, echouageChancePct: 20 }, source },
      ] },
      'vehicles.json': fond['vehicles.json'].map((v) => (v.id === 'barge-fluviale' ? { ...v, manoeuvre: 2 } : v)),
    }));
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), reik(), 'barge-fluviale')! });
    return garanti(buildRiverDayCascade(get, set, reik()).steps.find((s) => s.kind === 'fleuveTestDePeril'), perilId, 'péril');
  }

  it('un État de la coque se pose sans Test, ralentit la descente et pénalise la barre (SYL 09 l.135)', () => {
    const chance = devant(ALGUES);
    const coque = () => get().travelPlan!.vehicle!;
    const avant = vitesseDeDescente(reik(), 'barge-fluviale', coque(), lieuDeTest('A'), get().catalogue);
    expect(survenir(chance).ouvertes).toEqual([]);
    expect(hasCondition(coque(), ALOURDI, get().catalogue)).toBe(true);
    expect(vitesseDeDescente(reik(), 'barge-fluviale', coque(), lieuDeTest('A'), get().catalogue)).toBe(avant - 1);
    const barre = garanti(buildRiverDayCascade(get, set, reik()).steps.find((s) => s.kind === 'fleuveNavigation'), 'barre', 'Navigation');
    expect(barre.modsDR).toContainEqual(expect.objectContaining({ label: 'Alourdi', dr: -1 }));
  });

  it('une route qui pose la vitesse du bateau la perd comme la sienne : une avarie la réduit de même (MDG 70 l.58-66)', () => {
    devant(ALGUES);
    const coque = structuredClone(get().travelPlan!.vehicle!);
    const vitesse = (route: MapRoute) => vitesseDeDescente(route, 'barge-fluviale', coque, lieuDeTest('A'), get().catalogue);
    const sienne = vitesse(reik()), posee: MapRoute = { ...reik(), speed: { 'barge-fluviale': sienne } };
    expect(vitesse(posee), 'témoin : intacte').toBe(sienne);
    coque.critEntriesSuffered = ['vergue-detachee'];
    expect([vitesse(reik()), vitesse(posee)]).toEqual([sienne / 2, sienne / 2]);
  });

  it('l’échouage subi blesse la coque et ouvre le renflouage (SYL 09 l.137)', () => {
    const chance = devant(HAUT_FOND);
    expect(survenir(chance).ouvertes.map((s) => s.kind)).toEqual(['fleuveEchouageForce']);
    expect(hasCondition(get().travelPlan!.vehicle!, 'echoue', get().catalogue)).toBe(true);
  });

  it.each([[-1, 13], [-4, 16], [2, 12]])('la collision ratée à %i DR inflige %i Dégâts, moins le BE de la coque : ses DR perdus s’ajoutent, la Manœuvre du bateau est à la barre (SYL 09 l.136)', (sl, degats) => {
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

  it('l’op `perilDuBateau` fait survenir son péril dans la descente, séquence close (SYL 09 l.135-137)', () => {
    subir(ALGUES);
    expect(hasCondition(get().travelPlan!.vehicle!, ALOURDI, get().catalogue)).toBe(true);
    expect(get().pendingCascade).toBeNull();
    subir(HAUT_FOND);
    expect(get().pendingCascade?.participants.map((e) => e.kind)).toEqual(['fleuveEchouageForce']);
    subir(ECUEIL);
    expect(get().pendingCascade?.participants.map((e) => e.kind)).toEqual(['fleuvePerilNavigation']);
  });

  it('l’op `jourDeRetard` doit ses heures à la descente, une journée de navigation sans elles (MSRC 25 l.39)', () => {
    const dues = (heures?: number) => {
      devant(ALGUES);
      set({ pendingCascade: null });
      applyEffects(get, set, [{ type: 'ops', on: 'groupe', ops: [{ op: 'jourDeRetard', ...(heures ? { heures } : {}) }] }]);
      return get().travelPlan!.river!.heuresDues;
    };
    expect([dues(4), dues()]).toEqual([4, baseHoursPerDay(get().worldMap!)]);
  });

  it('le navire du groupe garde l’État de sa coque jusqu’à un lieu où l’amarrer (SYL 09 l.135)', () => {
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

describe('une péripétie de la route interrompt la descente, comme à terre (MyEdO/game#6595)', () => {
  const SCENE = 'pont-croise';
  /** Le jour ouvert d'une descente de `km` sur une route portant `extra`, les scènes du projet et celle de la péripétie. */
  const descendre = (extra: Partial<MapRouteTrace>, km = 400): void => {
    launch(false, km, extra);
    get().chargerLeProjet({
      scenes: [quai('quai-a', 'Grünburg'), quai('quai-b', 'Altdorf'), { ...quai(SCENE, 'Pont croisé'), encounters: [{ id: 'abordage', members: [] }] }],
      entryId: 'quai-a', worldMap: riverMap(km, extra), projet: null,
    });
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
  };
  const peripetie: NonNullable<MapRouteTrace['perils']>[number] = {
    label: 'Barge en détresse', chance: 100, when: { kind: 'flag', expr: '!croisee' },
    effects: [{ type: 'setFlag', flag: 'croisee', value: true }, { type: 'transition', scene: { id: SCENE } }],
  };

  it('elle se joue en plein jour, le récit acquitté ; la reprise finit la journée à la halte', () => {
    descendre({ perils: [peripetie] });
    const debut = get().gameTime;
    expect(get().travelRecap).toMatchObject({ status: 'interrupted', then: { kind: 'effects' } });
    expect(get().travelPlan?.interrupted).toBe(true);
    get().fenetreFermer('recitDeVoyage');
    expect([get().scene?.id, get().gameTime]).toEqual([SCENE, debut]);
    get().reprendreLeVoyage();
    expect(get().pendingRest?.travelHalt).toBe(true);
    expect(get().travelPlan).toMatchObject({ interrupted: false, river: { daysAfloat: 1 } });
    expect(get().travelPlan!.kmDone).toBeGreaterThan(0);
  });

  it('sa condition éteinte, elle ne se tire plus', () => {
    descendre({ perils: [peripetie] });
    get().fenetreFermer('recitDeVoyage');
    expect(buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.filter((s) => s.kind === 'perilDeScene')).toEqual([]);
  });

  it('l’embuscade de la route attend elle aussi le récit de la journée', () => {
    descendre({ perils: [{ label: 'Pirates', chance: 100, effects: [{ type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: false }] }] }], ambush: { scene: { id: SCENE }, encounter: 'abordage' } });
    expect(get().travelRecap).toMatchObject({ status: 'interrupted', then: { kind: 'ambush', scene: SCENE, encounter: 'abordage' } });
    get().fenetreFermer('recitDeVoyage');
    expect(get().scene?.id).toBe(SCENE);
  });
});
