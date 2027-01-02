/** La traversée rapide et son interruption par une embuscade. MDG 78 l.21-37 */
import { postesPerdus, nombreDInscrits, shipboardSouls } from './registresDuBord';
import { enJours, auxDes, maladieAuxDes, ecouler, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { millesDeCroisiere } from './voyageEnMer/traversee';
import { continueSeaDayAfterCascade } from './voyageEnMer/journee';
import { mDeCroisiere } from './voyageEnMer/croisiere';
import { poseDuCritiqueDeNavire } from './critiqueDeNavire.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { seedBattleRng } from './battleRng';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lotsDeCale, quantitesDeCale } from '../engine/caleDeTest.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { avecRencontres } from './monde/encounterAuthoring';
import { type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { applyVesselCrewLoss } from './shipCrew';
import { feedFromMeal, rationCount } from '../engine/provisions';
import { dayIndex, duskMinute, MINUTES_PER_DAY } from '../engine/clock';
import { appliquerEnChaine, avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { entreeDeJalon } from '../engine/journal';
import { t } from '../i18n';
import { stacks } from '../engine/pionsDEtat';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { contagiousDiseases, contractDisease } from '../engine/disease';
import { makeRNG } from '../engine/dice';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { desEnSuite } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { entreeDeFait, faitDePossession, objetPossede } from '../engine/faits';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDe, moralDeTest } from '../engine/moralDeTest.testkit';
import { freshState, get, set, banc, troisHeros, stepCascade, mjAuSiege1, poserLeBancDeMer } from '../voyageEnMer.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeMer();

describe('Traversée RAPIDE — un seul Test de Rude épreuve (MDG 78 l.21-37, C.16)', () => {
  beforeEach(freshState);

  /** La Rude épreuve et son palier, aux dés du meilleur voyage. MDG 78 l.30-37 */
  function driveFast(): void {
    const p = get().pendingCascade;
    expect(p?.purpose).toBe('test');
    const cur = p!.participants[p!.cursor];
    expect(cur?.kind).toBe('equipage-voyage-rapide');
    lesDesA(9, 1, () => {
      stepCascade();
      expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind).toBe('mer-voyage-rapide');
      stepCascade();
    });
  }

  it('C9, C11c — la traversée rapide part et accoste sur ses jalons maritimes, à sa durée (#7051)', () => {
    set({ vessel: { ...get().vessel!, waterLitres: 1000 } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    draineEtapes(get);
    expect(get().journal.filter((e) => e.sorte === 'jalon')).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'Erengrad' }, distance: { valeur: 550, unite: 'milles' }, moyen: { navire: { id: 'navire-1', nom: 'Cogue' }, eaux: 'mer', jours: 7 } }),
      entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('B'), nom: 'Erengrad' }, eaux: 'mer', jours: 7 }),
    ]);
  });

  it('C9 — le départ en mer nomme le navire du trajet, en eaux maritimes (#7051)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(get().journal.filter((e) => e.sorte === 'jalon')).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'Erengrad' }, distance: { valeur: 550, unite: 'milles' }, moyen: { navire: { id: 'navire-1', nom: 'Cogue' }, eaux: 'mer' } }),
    ]);
  });

  it('appareille en UN Test, franchit les jours et accoste (pendingShoreLeave) sans dérouler la boucle jour par jour', () => {
    set({ vessel: { ...get().vessel!, waterLitres: 1000 } });
    const t0 = get().gameTime;
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(get().pendingCascade?.purpose).toBe('seaHealth');
    expect(get().pendingShoreLeave).toBeNull();
    const entretien = draineEtapes(get);
    expect(entretien.some((step) => step.kind === 'equipage-voyage-rapide')).toBe(false);
    expect(get().travelPlan).toBeNull();
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().travelRecap, 'le récit de l’arrivée s’ouvre, sans journée déroulée (#5168)').toMatchObject({ status: 'arrived', arrivee: lieuDeTest('B'), days: [] });
    expect(get().vessel!.lastVoyageMilles).toBe(550);
    expect(get().gameTime - t0).toBe(7 * MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(7);
    expect(get().vessel!.waterLitres).toBeLessThan(1000); // eau des tonneaux consommée (comme le détaillé)
  });

  // Manann élevé → palier de voyage rapide BÉNIN (aucune perte d’équipage) : la population de consommation
  // reste les 15 inscrits, sans perte aléatoire du palier.
  const benign = { jauges: { 'humeur-de-manann': { score: 1000 } } };

  // CRB 038 l.13. Même sans risque infectieux, le deuxième jour dépend du résultat du premier.
  it('en 5e sous Aux Armes sans maladies ni suivi des vivres, la traversée rapide suspend le premier minuit avant de poursuivre', () => {
    banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off', 'combat-aa-blessures': 'aa' } }));
    const h = get().party[0];
    poserLesBlessures(h, { ...h.wounds, current: h.wounds.max - 1 });
    get().party.forEach(feedFromMeal);
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000 } });
    const debut = get().gameTime;
    get().partirEnVoyage('r1', 'mer', { fast: true, cadence: 'jourParJour' });
    driveFast();
    expect(get().gameTime).toBe(MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(1);
    expect(get().pendingCascade?.purpose).toBe('seaHealth');
    expect(get().pendingShoreLeave).toBeNull();
    set({ pendingCascade: structuredClone(get().pendingCascade), travelPlan: structuredClone(get().travelPlan) });
    const joues = draineEtapes(get, 200, () => 1);
    expect(joues.filter((e) => e.kind === 'recuperation' && e.participants?.some((r) => r.id === h.id))).toHaveLength(1);
    expect(get().party[0].wounds.current).toBe(h.wounds.max);
    expect(get().gameTime - debut).toBe(7 * MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(7);
    expect(get().pendingShoreLeave).toBeTruthy();
  });

  it.each(['jourParJour', 'commande'] as const)('la traversée rapide reprend après Résistance au poison (%s)', (cadence) => {
    const [h, ...reste] = get().party;
    const blesse = blessuresSurLeProfil({ ...h, characteristics: { ...h.characteristics, endurance: 65 }, conditions: [{ id: 'empoisonne', value: 1 }] });
    const porteur = () => get().party.find((c) => c.id === h.id)!;
    set({ party: [blesse, ...reste], vessel: { ...get().vessel!, ...benign, waterLitres: 1000 } });
    const debut = get().gameTime;
    const blessures = porteur().wounds.current;
    get().partirEnVoyage('r1', 'mer', { fast: true, cadence });
    driveFast();

    const cascade = get().pendingCascade!;
    expect(cascade.participants[cascade.cursor]).toMatchObject({ kind: 'testDeclenche', actorId: h.id });
    expect(cascade.participants[cascade.cursor].result).toBeFalsy();
    expect(get().lastUpkeepDay).toBe(0);
    expect(get().pendingShoreLeave).toBeNull();
    expect(porteur().wounds.current).toBe(blessures - 1);
    expect(get().travelPlan?.sea?.tempsEnMer?.repriseApresEffet).toBe(debut + 7 * MINUTES_PER_DAY);
    expect(get().gameTime).toBe(debut);

    imposerLesD100(5);
    stepCascade();
    const autresEtapes = draineEtapes(get);
    expect(autresEtapes.filter((step) => step.kind === 'testDeclenche')).toEqual([]);
    expect(get().gameTime - debut).toBe(7 * MINUTES_PER_DAY);
    expect(get().lastUpkeepDay).toBe(7);
    expect(get().vessel!.waterLitres).toBe(1000 - 18 * 3 * 7);
    expect(get().travelPlan).toBeNull();
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(porteur().wounds.current).toBe(blessures - 1);
    expect(stacks(porteur(), 'empoisonne')).toBe(0);
  });

  it.each([
    ['détaillé', 'mediane', 964, 946],
    ['détaillé', 'caniculaire', 928, 928],
    ['rapide', 'mediane', 748, 622],
  ] as const)('le voyage %s prélève l’eau sous la température %s de son catalogue', (mode, temperature, litresA, litresB) => {
    const origine = get().catalogue;
    const regime = (litres: number) => catalogueDeTest({ ...livreDe(origine), regles: { ...origine.composition.regles, 'mer-eau-litres-mediane': litres } });
    const a = regime(2);
    const b = regime(3);
    const rapide = mode === 'rapide';
    for (const cat of [a, b, a]) {
      banc.abandonner();
      freshState();
      set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000 }, net: mjAuSiege1(get().net) });
      const getDuVoyage = () => ({ ...get(), catalogue: cat });
      expect(get().catalogue).toBe(origine);
      expect(shipboardSouls(get()).total).toBe(18);
      const plan = planEnMer(getDuVoyage, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      if (rapide) {
        set({ travelPlan: { ...plan, sea: { ...plan.sea!, fast: { days: 7, weeks: 1 } } } });
        appliquerEnChaine(getDuVoyage, set, {
          id: 'equipage-voyage-rapide', kind: 'equipage-voyage-rapide', label: fixtureText('Rude épreuve'),
          result: { roll: 30, target: 50, sl: drFixe(2), success: verdictFixe(true) },
        }, desEnSuite([10]));
      } else {
        set({ travelPlan: { ...plan, sea: { ...plan.sea!, weather: { ...plan.sea!.weather, temperature, vent: 'legere-brise' } } } });
        continueSeaDayAfterCascade(getDuVoyage, set);
        expect(get().pendingCascade?.participants.map((st) => st.id)).toContain('mer-mal-de-mer-premier');
      }
      expect(get().vessel!.waterLitres).toBe(cat === a ? litresA : litresB);
    }
  });

  it('#245 — l’eau se consomme sur TOUTE la population (3 héros + 15 inscrits) sur 7 jours', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000 } }); // 3 héros + 15 inscrits → 18 âmes
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    // 18 âmes × 3 L (médiane) × 7 jours = 378 L.
    expect(get().vessel!.waterLitres).toBe(1000 - 18 * 3 * 7);
  });

  it('#245 — une cogue sans inscrit abreuve ses seuls héros, pas sa Caractéristique Équipage, et ne vogue que de jour (MDG 54 l.21 ; MDG 77 l.5 ; MDG 78 l.75)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, crew: [] } }); // 3 héros, 0 inscrit
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(get().vessel!.waterLitres).toBe(1000 - 3 * 3 * 13);
  });

  const FRAIS = 'nourriture-courses-journee', PRESERVEE = 'ration-nourriture-preservee', BISCUITS = 'ration-biscuits-de-mer';
  const cale = (v: Record<string, number>) => lotsDeCale(v, get().gameTime);

  it('#245 — l’équipage mange les vivres de cale ; la cale vide → facteur de Moral « famine » (MDG 74 l.49)', () => {
    // 15 PNJ × 7 jours = 105 rations requises. Vivres de cale 20 + 20 + 10 = 50 < 105 → les derniers jours sans rien.
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 20, [PRESERVEE]: 20, [BISCUITS]: 10 }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(quantitesDeCale(v.provisions)).toEqual({});
    expect(moralDe(v).notes).toContain('famine');
  });

  it('dernier jour nourri en partie → « nourriture-insuffisante » remplace la famine notée (MDG 74 l.41, l.49)', () => {
    // Avant le dernier repas de l'équipage, 108 rations mangées : il en reste 5 pour 15 bouches.
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [PRESERVEE]: 113 }), jauges: moralDeTest({ notes: ['famine'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(moralDe(get().vessel).notes).toEqual(['nourriture-insuffisante']);
  });

  it('#245 — l’équipage mange le frais, puis la nourriture préservée, puis les biscuits de mer (MDG 76 l.5, l.29)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [BISCUITS]: 70, [PRESERVEE]: 100, [FRAIS]: 30 }), jauges: moralDeTest({ notes: ['nourriture-insuffisante'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    // 15 PNJ et 3 héros × 7 jours = 126 : les 30 frais, puis 96 des 100 préservées ; les biscuits restent entiers.
    expect(quantitesDeCale(v.provisions)).toEqual({ [PRESERVEE]: 4, [BISCUITS]: 70 });
    expect(moralDe(v).notes ?? []).not.toContain('nourriture-insuffisante');
  });

  // 15 PNJ × 7 jours et 3 héros × 7 jours = 126 rations ; le dernier repas de l'équipage (15 rations, avant les 3 des
  // héros du jour d'arrivée) fait la nourriture du recalcul. #4453
  it('#1652 — dernier jour couvert par les seuls biscuits de mer → facteur « nourriture-biscuits-de-mer » (MDG 74 l.36)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [PRESERVEE]: 50, [BISCUITS]: 100 }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(quantitesDeCale(v.provisions)).toEqual({ [BISCUITS]: 24 });
    expect(moralDe(v).notes).toEqual(['nourriture-biscuits-de-mer']);
  });

  it('#1652 — dernier jour mêlé (nourriture préservée puis biscuits) → aucun facteur de nourriture (MDG 74 l.36)', () => {
    // Avant le dernier repas de l'équipage, 108 rations mangées : il prend les 7 dernières préservées et 8 biscuits.
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [PRESERVEE]: 115, [BISCUITS]: 70 }), jauges: moralDeTest({ notes: ['nourriture-biscuits-de-mer'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(quantitesDeCale(v.provisions)).toEqual({ [BISCUITS]: 59 });
    expect(moralDe(v).notes).toBeUndefined();
  });

  it('#1652 — les biscuits finis avant l’arrivée → « famine » seule, les deux facteurs s’excluent (MDG 74 l.36, l.49)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [BISCUITS]: 100 }), jauges: moralDeTest({ notes: ['nourriture-biscuits-de-mer'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(quantitesDeCale(v.provisions)).toEqual({});
    expect(moralDe(v).notes).toEqual(['famine']);
  });

  it('#4058 — frais pour tout l’effectif chaque jour → « nourriture-au-dessus-des-rations » (MDG 74 l.26)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 130, [BISCUITS]: 50 }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(moralDe(get().vessel).notes).toEqual(['nourriture-au-dessus-des-rations']);
  });

  it('#4058 — frais épuisé, dernier jour aux biscuits → « nourriture-biscuits-de-mer » remplace le facteur du frais (MDG 74 l.26, l.36)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 30, [BISCUITS]: 100 }), jauges: moralDeTest({ notes: ['nourriture-au-dessus-des-rations'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(moralDe(get().vessel).notes).toEqual(['nourriture-biscuits-de-mer']);
  });

  it('#4058 — dernier jour mêlé (frais puis préservée) → aucun facteur de nourriture (MDG 74 l.26)', () => {
    set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 100, [PRESERVEE]: 50 }), jauges: moralDeTest({ notes: ['nourriture-au-dessus-des-rations'] }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    expect(moralDe(get().vessel).notes).toBeUndefined();
  });

  describe('#4058 — le frais pourrit (règle `mer-vivres-frais-peremption-jours`, MDG 76 l.5)', () => {
    /** Les faits des vivres pourris jetés de la cale. */
    const pourris = () => get().journal.flatMap((e) => (e.sorte === 'fait' && e.source?.libelle === t('upkeep.sourceVivresPourris') ? [e.fait] : []));

    it('le voyage rapide ne mange pas un lot qui pourrit en route : l’équipage passe aux biscuits', () => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 3 }));
      // Frais embarqué la veille : pourri au 3e jour de la traversée (jour 2 depuis le départ).
      set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: [
        ...lotsDeCale({ [FRAIS]: 100 }, get().gameTime - 24 * 60), ...cale({ [BISCUITS]: 100 }),
      ] } });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      const v = get().vessel!;
      // 15 PNJ : 2 jours de frais (30), 5 jours de biscuits (75) ; 3 héros : 1 jour de frais (3), 6 de biscuits (18).
      expect(quantitesDeCale(v.provisions)).toEqual({ [BISCUITS]: 7 });
      expect(moralDe(v).notes).toEqual(['nourriture-biscuits-de-mer']);
    });

    it('en mer, le frais pourri sort de la cale au passage de l’horloge, journal à l’appui', () => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 3 }));
      set({ vessel: { ...get().vessel!, ...benign, waterLitres: 1000, provisions: cale({ [FRAIS]: 200, [PRESERVEE]: 10, [BISCUITS]: 10 }) } });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      // 3 jours de frais pour l'équipage (45) et 2 pour les héros (6), puis 10 préservées et 10 biscuits, le reste à court ;
      // au 3e jour, les 149 frais pourris partent.
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({});
      expect(pourris()).toEqual([expect.objectContaining({ genre: 'possession', cible: get().vessel!.uid, objet: expect.objectContaining({ trapping: FRAIS }), valeur: -149, total: 0 })]);
    });

    it('à quai, la durée suit la règle : posée à 1 jour, le frais de la veille est jeté, la préservée et les biscuits restent', () => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 1 }));
      set({ vessel: { ...get().vessel!, provisions: cale({ [FRAIS]: 12, [PRESERVEE]: 5, [BISCUITS]: 7 }) }, journal: [] });
      get().avancerLeTemps(24 * 60);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [PRESERVEE]: 5, [BISCUITS]: 7 });
      expect(pourris()).toEqual([expect.objectContaining({ genre: 'possession', cible: get().vessel!.uid, objet: expect.objectContaining({ trapping: FRAIS }), valeur: -12, total: 0 })]);
    });
  });

  it('scorbut : une traversée de 40 jours aux biscuits teste chaque porteur au 30e jour, une fois, avant l’accostage (MDG 75 l.29 ; MDG 78 l.25 ; #4454)', () => {
    const debut = get().gameTime;
    const milles = 40 * millesDeCroisiere(mDeCroisiere({ vehicleId: get().vessel!.vehicleId }), true, get().catalogue);
    set({ worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: milles }] }, vessel: { ...get().vessel!, ...benign, provisions: cale({ [BISCUITS]: (15 + get().party.length) * 40 }) } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    expect(get().travelPlan!.sea!.fast!.days).toBe(40);
    driveFast();
    const joursDesTests: number[] = [];
    draineEtapes(get, 200, (etape) => {
      if (etape.kind !== 'mer-scorbut') return undefined;
      joursDesTests.push(dayIndex(get().gameTime) - dayIndex(debut));
      return 100;
    });
    expect(joursDesTests, 'un Test par rangée, tous au 30e jour').toEqual(Array(get().party.length + 1).fill(30));
    expect(get().vessel!.porteurDeLEquipage!.diseases!.map((d) => d.id), 'd100 100 : échec').toEqual(['scorbut']);
    expect(get().vessel!.porteurDeLEquipage!.regimeDeBord!.joursSansVivreFrais).toBe(40);
    expect(get().travelPlan).toBeNull();
    expect(get().pendingShoreLeave).toBeTruthy();
  });

  it('scorbut : des comptes décalés font arrêter la traversée au multiple de 30 de chaque porteur, jusqu’au jour de l’accostage (MDG 75 l.29 ; #4454)', () => {
    const debut = get().gameTime;
    const milles = 65 * millesDeCroisiere(mDeCroisiere({ vehicleId: get().vessel!.vehicleId }), true, get().catalogue);
    const [premier, ...autres] = get().party;
    set({
      party: [{ ...premier, regimeDeBord: { joursSansVivreFrais: 25, joursDeSoupe: 0 } }, ...autres],
      worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: milles }] },
      vessel: { ...get().vessel!, ...benign, porteurDeLEquipage: { regimeDeBord: { joursSansVivreFrais: 10, joursDeSoupe: 0 } }, provisions: cale({ [BISCUITS]: (15 + get().party.length) * 65 }) },
    });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    expect(get().travelPlan!.sea!.fast!.days).toBe(65);
    driveFast();
    const joursParPorteur: Record<string, number[]> = {};
    draineEtapes(get, 2000, (etape, rangee) => {
      if (etape.kind !== 'mer-scorbut') return undefined;
      (joursParPorteur[rangee!.id] ??= []).push(dayIndex(get().gameTime) - dayIndex(debut));
      return 1;
    });
    expect(joursParPorteur).toEqual({
      [premier.id]: [5, 35, 65],
      ...Object.fromEntries(autres.map((h) => [h.id, [30, 60]])),
      [WORLD_STEP_OWNER]: [20, 50],
    });
    expect(get().travelPlan).toBeNull();
  });

  it('scorbut : sans cale suivie, les héros mangent leurs biscuits portés et la traversée s’arrête à leur 30e jour (MDG 75 l.29 ; #4454 ; #4453)', () => {
    const debut = get().gameTime;
    const milles = 40 * millesDeCroisiere(mDeCroisiere({ vehicleId: get().vessel!.vehicleId }), true, get().catalogue);
    const biscuits = () => Array.from({ length: 40 }, () => itemFromTrappingById(BISCUITS, idsDeTest)!);
    set({ party: get().party.map((h) => ({ ...h, items: biscuits() })), worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: milles }] }, vessel: { ...get().vessel!, ...benign } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const joursParPorteur: Record<string, number[]> = {};
    draineEtapes(get, 200, (etape, rangee) => {
      if (etape.kind !== 'mer-scorbut') return undefined;
      (joursParPorteur[rangee!.id] ??= []).push(dayIndex(get().gameTime) - dayIndex(debut));
      return 1;
    });
    expect(joursParPorteur).toEqual(Object.fromEntries(get().party.map((h) => [h.id, [30]])));
    expect(get().party.map((h) => rationCount(h))).toEqual(get().party.map(() => 0));
    expect(get().travelPlan).toBeNull();
  });

  describe('#4453 — à bord en mer, un Personnage mange à la cale (arbitrage 2026-11-22 ; MDG 76 l.5 ; LDB 18 l.340)', () => {
    const rations = (n: number) => Array.from({ length: n }, () => itemFromTrappingById('ration', idsDeTest)!);
    const sacs = () => get().party.map((h) => rationCount(h));
    const regimes = () => get().party.map((h) => h.regimeDeBord?.joursSansVivreFrais);

    /** Les Tests de scorbut joués, par rangée et jour depuis le départ : ratés par les héros (d100 100), réussis par
     *  l'équipage (d100 1), qui reste ainsi appelable si son compte repassait à un multiple. */
    let scorbuts: Record<string, number[]> = {};
    let debutDuVoyage = 0;
    const de: PoseDe = (e, rangee) => {
      if (e.kind === 'mer-scorbut') {
        (scorbuts[rangee!.id] ??= []).push(dayIndex(get().gameTime) - dayIndex(debutDuVoyage));
        return rangee!.id === WORLD_STEP_OWNER ? 1 : 100;
      }
      return e.kind.startsWith('equipage-') || e.kind === 'merExposition' ? 1 : undefined;
    };
    beforeEach(() => { scorbuts = {}; debutDuVoyage = get().gameTime; });

    /** Joue la traversée jour par jour comme le joueur, haltes comprises, jusqu'à l'accostage. */
    function jusquAuPort(): void {
      for (let i = 0; i < 3000 && get().travelPlan; i++) {
        if (get().battle) break;
        if (get().pendingCascade) avanceEtapeCascade(get, de);
        else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
        else if (get().pendingRest) get().fenetreValider('repos');
        else if (get().travelPlan!.interrupted) get().reprendreLeVoyage();
        else break;
        banc.reprendreTout();
      }
    }

    /** La traversée de `r1` dans la cadence donnée, jusqu'à l'accostage. */
    function traverser(cadence: 'rapide' | 'jourParJour'): void {
      if (cadence === 'rapide') {
        get().partirEnVoyage('r1', 'mer', { fast: true });
        driveFast();
        draineEtapes(get, 200, de);
      } else {
        get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
        jusquAuPort();
      }
      expect(get().travelPlan).toBeNull();
    }

    it('sac plein et cale pleine : le sac reste intact, la cale perd le besoin du jour de chaque héros', () => {
      set({ party: get().party.map((h) => ({ ...h, items: rations(5) })), vessel: { ...get().vessel!, ...benign, provisions: cale({ [BISCUITS]: 500 }) } });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      draineEtapes(get);
      expect(get().travelPlan).toBeNull();
      expect(sacs()).toEqual([5, 5, 5]);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 500 - 18 * 7 });
      const coque = get().vessel!.uid;
      const repas = get().journal.flatMap((e) => (e.sorte === 'fait' && e.source?.libelle === t('upkeep.sourceRepasALaCale') ? [e.fait] : []));
      expect(repas.length, 'un repas du groupe à la cale par jour').toBeGreaterThan(0);
      expect(repas, 'chaque repas sort 3 rations de la cale, sur la coque').toEqual(repas.map(() => expect.objectContaining({ genre: 'possession', cible: coque, valeur: -3 })));
      expect(repas[repas.length - 1]).toMatchObject({ total: 500 - 18 * 7 });
      expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession' && e.fait.cible !== coque), 'la cale nourrit : le sac ne dit rien').toEqual([]);
    });

    it('un vivre frais de la cale remet à zéro le compte des jours sans vivre frais', () => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 30 }));
      set({
        party: get().party.map((h) => ({ ...h, items: rations(5), regimeDeBord: { joursSansVivreFrais: 12, joursDeSoupe: 3 } })),
        vessel: { ...get().vessel!, ...benign, provisions: cale({ [FRAIS]: 500 }) },
      });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      draineEtapes(get);
      expect(regimes()).toEqual([0, 0, 0]);
      expect(sacs()).toEqual([5, 5, 5]);
    });

    it('cale vide en mer : la Faim s’installe, même sac plein', () => {
      set({ party: get().party.map((h) => ({ ...h, items: rations(10) })), vessel: { ...get().vessel!, ...benign, provisions: cale({}) } });
      get().partirEnVoyage('r1', 'mer', { fast: true });
      driveFast();
      draineEtapes(get, 200, (etape) => (etape.kind === 'faim' ? 1 : undefined));
      expect(get().travelPlan).toBeNull();
      expect(sacs()).toEqual([10, 10, 10]);
      expect(get().party.map((h) => h.hunger?.days)).toEqual([7, 7, 7]);
    });

    it('à terre, le navire à quai : le héros mange son sac, la cale ne bouge pas', () => {
      set({ party: get().party.map((h) => ({ ...h, items: rations(2) })), vessel: { ...get().vessel!, provisions: cale({ [BISCUITS]: 50 }) } });
      get().avancerLeTemps(MINUTES_PER_DAY);
      expect(sacs()).toEqual([1, 1, 1]);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 50 });
      const vivres = objetPossede(rations(1)[0]);
      expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession'), 'chaque héros dit la ration qu’il prend à son sac').toEqual(
        get().party.map((h) => entreeDeFait(h, faitDePossession(h, vivres, -1), { entite: { kind: 'regle', id: 'faim-et-soif' } })),
      );
    });

    it('à terre après une arrivée tonneaux à sec : l’eau du pays désaltère, aucune Soif (LDB 18 l.338)', () => {
      set({ party: get().party.map((h) => ({ ...h, items: rations(2) })), vessel: { ...get().vessel!, waterLitres: 0 } });
      get().avancerLeTemps(MINUTES_PER_DAY);
      expect(get().party.map((h) => h.thirst)).toEqual([undefined, undefined, undefined]);
    });

    it('jour par jour, le jour d’arrivée se mange à la cale, avant l’accostage', () => {
      set({
        party: get().party.map((h) => ({ ...h, items: rations(5) })),
        worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] },
        vessel: { ...get().vessel!, ...benign, daysToEvent: 99, provisions: cale({ [BISCUITS]: 100 }) },
      });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      jusquAuPort();
      expect(get().travelPlan).toBeNull();
      expect(get().pendingShoreLeave).toBeTruthy();
      expect(get().lastUpkeepDay).toBe(1);
      expect(sacs()).toEqual([5, 5, 5]);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 100 - 18 });
    });

    // 54 frais : l'équipage (15) en mange les jours 0 à 2, les héros (3) les jours 1 à 3, le soir pour l'un, après minuit
    // pour les autres ; ensuite les biscuits. Sur N jours, chacun compte N − 3 jours sans frais, quelle que soit la cadence.
    it.each(['rapide', 'jourParJour'] as const)('la cadence (%s) ne change ni le vivre mangé ni le compte des jours sans frais', (cadence) => {
      banc.recomposer(catalogueDuBanc({ 'mer-vivres-frais-peremption-jours': 30 }));
      const debut = get().gameTime;
      set({
        party: get().party.map((h) => ({ ...h, items: rations(5), regimeDeBord: { joursSansVivreFrais: 0, joursDeSoupe: 0 } })),
        vessel: { ...get().vessel!, ...benign, daysToEvent: 99, porteurDeLEquipage: { regimeDeBord: { joursSansVivreFrais: 0, joursDeSoupe: 0 } }, provisions: cale({ [FRAIS]: 54, [BISCUITS]: 500 }) },
      });
      traverser(cadence);
      const jours = dayIndex(get().gameTime) - dayIndex(debut);
      expect(jours).toBeGreaterThan(3);
      expect(regimes()).toEqual([jours - 3, jours - 3, jours - 3]);
      expect(get().vessel!.porteurDeLEquipage!.regimeDeBord!.joursSansVivreFrais).toBe(jours - 3);
      expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 500 - (18 * jours - 54) });
      expect(sacs()).toEqual([5, 5, 5]);
      expect(scorbuts).toEqual({});
    });

    // Une journée aux biscuits, chaque porteur à 29 jours sans frais : l'équipage atteint 30 au repas du soir, les héros
    // au repas du jour d'arrivée ; chacun fait son Test une fois, ce jour-là, avant l'accostage. MDG 75 l.29
    it.each(['rapide', 'jourParJour'] as const)('la cadence (%s) ne change pas le Test de scorbut du jour d’arrivée, ni n’en double un', (cadence) => {
      const mois = { joursSansVivreFrais: 29, joursDeSoupe: 0 };
      set({
        party: get().party.map((h) => ({ ...h, regimeDeBord: mois })),
        worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] },
        vessel: { ...get().vessel!, ...benign, daysToEvent: 99, porteurDeLEquipage: { regimeDeBord: mois }, provisions: cale({ [BISCUITS]: 100 }) },
      });
      traverser(cadence);
      expect(dayIndex(get().gameTime) - dayIndex(debutDuVoyage)).toBe(1);
      expect(scorbuts).toEqual(Object.fromEntries([...get().party.map((h) => [h.id, [1]]), [WORLD_STEP_OWNER, [cadence === 'rapide' ? 1 : 0]]]));
      expect(get().party.map((h) => (h.diseases ?? []).some((d) => d.id === 'scorbut'))).toEqual([true, true, true]);
      expect((get().vessel!.porteurDeLEquipage!.diseases ?? []).some((d) => d.id === 'scorbut')).toBe(false);
      expect(get().pendingShoreLeave).toBeTruthy();
    });

    // CRB 038 l.92. L'agonie du PNJ d'une autre scène n'empêche pas l'appareillage.
    it('en mer détaillée 5e, les Rounds de la fiche gardée précèdent la récupération à bord', () => {
      banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off' } }));
      const fiche = combattantDeTest({
        id: 'agonisant', camp: 'neutre', progression: '5e', fate: 0, wounds: blessuresDeBase(12, 5),
        criticalWounds: 4, roundsAvantMortParCritiques: 2, conditions: [{ id: COND.inconscient, value: 1 }],
      });
      const h = get().party[0];
      poserLesBlessures(h, { ...h.wounds, current: h.wounds.max - 1 });
      get().party.forEach(feedFromMeal);
      set({
        gameTime: 22 * 60, vessel: { ...get().vessel!, ...benign, daysToEvent: 99 },
        fichesDesPnj: [{ sceneId: 'ailleurs', fiche }],
      });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      const heures: number[] = [];
      draineEtapes(get, 100, (etape, ligne) => {
        if (etape.kind !== 'recuperation') return de(etape, ligne);
        // #5350. Une mort hors scène retire le PNJ du registre des fiches vivantes.
        expect(get().sceneInstances.ailleurs?.removedEntityIds).toContain(fiche.id);
        expect(get().fichesDesPnj.some((g) => g.fiche.id === fiche.id)).toBe(false);
        if (ligne?.id === h.id) heures.push(get().gameTime);
        return 1;
      });
      expect(heures).toEqual([MINUTES_PER_DAY]);
      expect(get().pendingRest?.travelHalt).toBe(true);
    });

    // CRB 038 l.13. La halte à venir n’est pas le repos du jour passé en mer.
    it.each(['halte de jour', 'halte après minuit', 'accostage'])('5e jour par jour, le voyage joue les seuls minuits franchis avant la suite (%s)', (issue) => {
      banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off' } }));
      const depart = (issue === 'halte après minuit' ? 22 : 8) * 60;
      const arrivee = issue === 'accostage';
      const minuit = issue !== 'halte de jour';
      const h = get().party[0];
      poserLesBlessures(h, { ...h.wounds, current: h.wounds.max - 1 });
      get().party.forEach(feedFromMeal);
      set({
        gameTime: depart, vessel: { ...get().vessel!, ...benign, daysToEvent: 99 },
        worldMap: arrivee ? { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] } : carteDeMer,
      });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      const heures: number[] = [];
      draineEtapes(get, 100, (etape, ligne) => {
        if (etape.kind !== 'recuperation') return de(etape, ligne);
        if (ligne?.id === h.id) heures.push(get().gameTime);
        return 1;
      });
      expect(heures).toEqual(minuit ? [MINUTES_PER_DAY] : []);
      expect(get().lastUpkeepDay).toBe(minuit ? 1 : 0);
      expect(get().gameTime).toBe((minuit ? MINUTES_PER_DAY : 0) + (arrivee ? depart : duskMinute(get().catalogue)));
      if (arrivee) expect(get().pendingShoreLeave).toBeTruthy();
      else expect(get().pendingRest?.travelHalt).toBe(true);
    });

    it('jour par jour, un départ de nuit ne joue pas l’entretien en route : la halte le joue, soins du soignant compris (LDB 09 ; #4453)', () => {
      const [malade, soignant, ...autres] = get().party;
      const maladie = contractDisease('pneumonie-de-test', { incubation: 'instant', duration: enJours(40) })!;
      const reste = maladie.minutesLeft;
      set({
        gameTime: 22 * 60,
        party: [{ ...malade, diseases: [maladie] }, { ...soignant, skills: [...(soignant.skills ?? []), { id: 'guerison', advances: 10, characteristic: 'intelligence' }] }, ...autres] as never,
        vessel: { ...get().vessel!, ...benign, daysToEvent: 99 },
      });
      get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
      for (let i = 0; i < 200 && !get().pendingRest; i++) {
        if (!get().pendingCascade) break;
        avanceEtapeCascade(get, de);
      }
      expect(get().pendingRest, 'la halte du premier crépuscule').toBeTruthy();
      expect(dayIndex(get().gameTime), 'minuit passé en route').toBe(1);
      expect(get().lastUpkeepDay, 'aucun entretien en route').toBe(0);
      get().fenetreValider('repos');
      expect(get().lastUpkeepDay).toBe(2);
      expect(get().party[0].diseases![0].minutesLeft, 'le temps écoulé, et deux jours soignés').toBe(reste - (get().gameTime - 22 * 60) - 2 * MINUTES_PER_DAY);
    });
  });

  it('palier DÉSASTREUX (Humeur de Manann effondrée) : équipage manquant, cargaison perdue, coque meurtrie, 3 Critiques', () => {
    set({ vessel: {
      ...get().vessel!, jauges: { 'humeur-de-manann': { score: -1000 } }, // dizaine −100 → résultat ≤ 0 quel que soit le d10/DR
      wounds: { current: 50, max: 50 }, cargo: [{ uid: 'lot-2', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }], criticals: [],
    } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    setDesFixes(true);
    draineEtapes(get, 200, poseDuCritiqueDeNavire({ localisation: 30 }));
    const v = get().vessel!;
    expect(nombreDInscrits(v)).toBe(15 - 8); // l.33 : 50 % de 15 inscrits, 7,5 arrondi
    expect(v.cargo![0].enc).toBe(25); // l.33 : 75 % de 100 Enc
    expect(v.wounds!.current).toBe(13); // l.33 : 75 % de 50 Blessures, 37,5 arrondi à l'inférieur
    expect(v.criticals!.length).toBe(3); // l.33
  });

  it('palier PARFAIT (Humeur de Manann au zénith) : aucune conséquence négative', () => {
    set({ vessel: {
      ...get().vessel!, jauges: { 'humeur-de-manann': { score: 1000 } }, // dizaine +100 → résultat ≥ 10 → Voyage parfait
      wounds: { current: 50, max: 50 }, cargo: [{ uid: 'lot-3', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }], criticals: [],
    } });
    get().partirEnVoyage('r1', 'mer', { fast: true });
    driveFast();
    const v = get().vessel!;
    expect(nombreDInscrits(v)).toBe(15);
    expect(v.cargo![0].enc).toBe(100);
    expect(v.wounds!.current).toBe(50);
    expect(v.criticals!.length).toBe(0);
  });
});

describe('Traversée rapide × embuscade ANCRÉE (#212) : interruption puis reprise en rapide', () => {
  const abordageMap: WorldMap = {
    id: 'm', label: 'Mer des Griffes',
    places: [
      { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
      { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est', ambush: { scene: { id: 'ls-abordage' }, encounter: 'enc-abordage', at: 0.5 } }],
  };
  function portScene(id: string, nom: string): Scene { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = nom; return s; }
  function abordageScene(): Scene {
    const s = emptyScene('scene-test', 10, 10); s.id = 'ls-abordage'; s.label = 'Abordage';
    return avecRencontres(s, [{
      id: 'enc-abordage',
      enemies: [{ statblock: { type: 'statblock', label: 'Écumeur', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
    }]);
  }
  beforeEach(() => {
    seedBattleRng(1);
    set({
      party: troisHeros(), battle: null, travelPlan: null, travelRecap: null,
      pendingRest: null, pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] }, journal: [],
    } as never);
    get().chargerLeProjet({ scenes: [portScene('port-a', 'Port A'), portScene('port-b', 'Port B'), abordageScene()], entryId: 'port-a', worldMap: abordageMap, projet: null });
    set({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] } } as never);
  });

  it('l’abordage ancré INTERROMPT le voyage rapide (cascade `purpose:test` suspendue) ; après le combat, la traversée se finit en rapide', () => {
    get().partirEnVoyage('r1', 'mer', { fast: true });
    const p = get().pendingCascade!;
    expect(p.participants[p.cursor]?.kind).toBe('equipage-voyage-rapide');
    lesDesA(9, 1, () => {
      stepCascade(); // la Rude épreuve
      stepCascade(); // le palier → embuscade ancrée → lancerLeCombat
    });
    expect(get().battle).toBeTruthy(); // abordage ouvert par la couture partagée (#212)
    expect(get().scene!.id).toBe('ls-abordage');
    expect(get().travelPlan!.sea!.ambushFired).toBe(true);
    expect(get().travelPlan!.interrupted).toBe(true);
    expect(get().travelPlan!.sea!.fast!.pendingFinalize).toBe(true); // le palier reste à appliquer
    // Timing (docs/plans/…) : à l'interruption, seule la narration d'embuscade part — le texte du palier
    // (la fiche `effectTableRows`) ne doit PAS précéder son application (l'écran de combat le démentirait).
    expect(get().journal.filter((e) => e.sorte === 'jalon'), 'C10b (#7051)').toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('B'), nom: 'Erengrad' }, distance: { valeur: 550, unite: 'milles' }, moyen: { navire: { id: 'navire-1', nom: 'Cogue' }, eaux: 'mer', jours: 7 } }),
      entreeDeJalon({ flux: 'voyage', moment: 'interruption', vers: { id: lieuDeTest('B'), nom: 'Erengrad' }, rapide: true }),
    ]);
    expect(get().journal.some((e) => e.sorte === 'donnee' && e.cible.category === 'effectTableRows')).toBe(false);
    // Combat gagné → reprise : la traversée s’achève en rapide (arrivée), sans rejouer l’embuscade.
    set({ battle: null, pendingRoundStart: null });
    get().reprendreLeVoyage();
    expect(get().pendingCascade?.purpose).toBe('seaHealth');
    expect(get().pendingShoreLeave).toBeNull();
    draineEtapes(get);
    expect(get().travelPlan).toBeNull();
    expect(get().pendingShoreLeave).toBeTruthy();
    expect(get().journal.filter((e) => e.sorte === 'donnee' && e.cible.category === 'effectTableRows')).toHaveLength(1);
  });

  it.each([0, 23])('rapide interrompu : les 121 min contagieuses commencent à H+%i, après l’abordage', (heuresAvantSymptomes) => {
    const rng = makeRNG(3);
    const verole = maladieAuxDes('verole-de-test', rng, heuresAvantSymptomes === 0
      ? { incubation: 'instant', duration: enJours(1) }
      : { incubation: enJours(1), duration: enJours(121 / MINUTES_PER_DAY) })!;
    const equipage = { id: WORLD_STEP_OWNER, label: t('crew.lEquipage'), camp: 'groupe' as const, diseases: [verole] };
    ecouler(equipage, MINUTES_PER_DAY - (heuresAvantSymptomes * 60 || 121), auxDes(rng));
    delete verole.vecueJusqua;
    set({
      // Personne ne soigne à bord : LDB 09 l.265.
      party: get().party.map((h) => ({ ...h, skills: (h.skills ?? []).filter((s) => s.id !== 'guerison') })),
      vessel: { ...get().vessel!, jauges: { 'humeur-de-manann': { score: 1000 } }, porteurDeLEquipage: { diseases: equipage.diseases } },
    });
    const avant = get().gameTime;
    const contamines = () => get().party.filter((h) => h.diseases?.some((d) => d.id === verole.id)).map((h) => h.id).sort();
    const pjs = get().party.map((h) => h.id).sort();
    let auPort: string[] | undefined;
    const fermer = banc.subscribe((etat) => {
      if (etat.pendingShoreLeave && auPort === undefined) auPort = contamines();
    });
    try {
      get().partirEnVoyage('r1', 'mer', { fast: true, cadence: 'jourParJour' });
      const jours = get().travelPlan!.sea!.fast!.days;
      stepCascade();
      expect(get().battle).toBeTruthy();
      expect(get().gameTime).toBe(avant);
      expect(contamines()).toEqual([]);

      set({ battle: null, pendingRoundStart: null });
      get().reprendreLeVoyage();
      const parPorteur = new Map<string, number>();
      const heuresDesBandes = new Map<string, number>();
      const etapes = draineEtapes(get, 100, (etape, rangee) => {
        if (etape.kind !== 'contagion' || !rangee) return undefined;
        heuresDesBandes.set(etape.id, get().gameTime - avant);
        const tentatives = (parPorteur.get(rangee.id) ?? 0) + 1;
        parPorteur.set(rangee.id, tentatives);
        return tentatives === 3 ? 100 : 1;
      });
      const bandes = etapes.filter((etape) => etape.kind === 'contagion');
      expect(get().gameTime - avant).toBe(jours * MINUTES_PER_DAY);
      expect(get().travelPlan).toBeNull();
      expect(bandes).toHaveLength(3);
      expect([...heuresDesBandes.values()]).toEqual([0, 60, 120].map((minute) => minute + heuresAvantSymptomes * 60));
      expect([...parPorteur].sort()).toEqual(pjs.map((id) => [id, 3]));
      expect(auPort).toEqual(pjs);
      expect(get().party.some((pj) => contagiousDiseases(pj).some((maladie) => maladie.id === verole.id))).toBe(true);
      expect(get().vessel!.porteurDeLEquipage?.diseases).toBeUndefined();
      const sauve = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-19T00:00:00Z')), null);
      if (typeof sauve === 'string') throw new Error(sauve);
      expect(chargerLaSave(sauve).etat.vessel?.porteurDeLEquipage?.maladiesSurvecues).toEqual([verole.id]);
      get().reprendreLeVoyage();
      expect(get().gameTime - avant).toBe(jours * MINUTES_PER_DAY);
      expect(contamines()).toEqual(pjs);
      const effectif = shipboardSouls(get()).crew;
      expect(effectif).toBeGreaterThan(0);
      applyVesselCrewLoss(get, set, effectif, { postes: postesPerdus(get(), effectif) }, 'perte');
      expect(get().vessel!.porteurDeLEquipage).toBeUndefined();
    } finally {
      fermer();
    }
  });
});
