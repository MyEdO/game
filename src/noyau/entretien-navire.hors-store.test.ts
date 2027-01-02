import { describe, expect, it } from 'vitest';
import { doffice, resolution } from '../engine/resolution.testkit';
import { travailDeMer } from '../engine/resolutionDActivite';
import { bibliothequeDe, composer, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { schema as schemaActivites } from '../data/schemas/defs/regles/activities';
import type { ActivityDef } from '../engine/equipageDEtape';
import type { CargoLot } from '../engine/cargo';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { customTrapping } from '../engine/items/don';
import { encDeLaCapacite } from '../engine/items/usure';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, inexplique } from './cascade.testkit';
import type { CampaignVessel } from './etat';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { mDeCroisiere } from './voyageEnMer/croisiere';
import { voyageShip } from './voyageEnMer/coque';
import { nomDe } from '../engine/nom';
import { jouerLaSemaine } from './semaineEnMer.testkit';
import type { WorldMap } from './worldMap';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { poser } from './combatDeTest.testkit';
import { surfaceTientLaMain } from './modalArbiter';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const ACTIVITE = 'entretien-de-test';
const REGLE_DU_LIEU = 'lieu-de-l-entretien-du-navire';
const NAVIRE = 'navire-entretien-de-test';
const PORT = 'port-entretien-de-test';
const PIECES = 'pieces-detachees-de-test';
const BOIS = 'bois-mer';
const CHARPENTIER = 'charpentier';
const CONSTRUCTEUR = 'constructeur-de-navires';
const SOURCE_D_ESSAI = { book: 'mer-des-griffes', page: 134 };

const ACTIVITE_D_ESSAI: ActivityDef = {
  id: ACTIVITE, type: 'activities', label: 'Entretien de test',
  source: SOURCE_D_ESSAI, icon: 'voyage/reparer',
  contexts: ['mer'],
  resolution: resolution({ skill: { id: 'metier', spec: CHARPENTIER }, difficulty: 'intermediaire', ou: [{ skill: { id: 'metier', spec: CONSTRUCTEUR } }] }, [{ type: 'entretenirLeNavire' }]),
  stake: 'Enjeu du Test.', stakeForm: 'descripteur',
};

const REGLE_D_ESSAI: EntreeDuDataset<'regles'> = {
  id: REGLE_DU_LIEU, type: 'regles', label: 'Lieu du Test d’Entretien',
  source: SOURCE_D_ESSAI, desc: 'Modificateurs de lieu injectés pour le test.',
  tests: [{ id: 'reparer-un-critique', label: 'Réparer un Critique', source: SOURCE_D_ESSAI, test: { skill: { id: 'metier', spec: CHARPENTIER }, difficulty: 'difficile', ou: [{ skill: { id: 'metier', spec: CONSTRUCTEUR }, difficulty: 'difficile' }] } }],
  rangees: [
    { id: 'en-mer', label: 'En mer', famille: 'circonstance', value: -10 },
    { id: 'chantier-specialise', label: 'Au chantier', famille: 'circonstance', value: 30 },
  ],
};

function lot(cargoId: string, enc: number): CargoLot {
  return { uid: idsDeTest('it'), cargoId, enc, basePriceGold: 1 };
}

function heros(index: number, spec?: string, pieces = 0) {
  const h = tousLesHerosDeScenario(idsDeTest)[index];
  h.skills = h.skills.filter((s) => s.id !== 'metier');
  if (spec) h.skills.push({ id: 'metier', spec, characteristic: 'dexterite', advances: 25 });
  h.characteristics = { ...h.characteristics, dexterite: 40 };
  const piecesDetachees = Array.from({ length: pieces }, () => ({
    ...customTrapping('Pièces de test', idsDeTest), enc: 1, capabilities: { shipParts: true },
  }));
  poserLInventaire(h, [...(h.items ?? []), ...piecesDetachees]);
  return h;
}

type Lieu = 'mer' | 'port' | 'chantier';

function fixture(lieu: Lieu, navire: Partial<CampaignVessel> = {}, party = [heros(0, CHARPENTIER)], coeur?: '5e') {
  const fond = catalogueDuBanc();
  const navigation = fond['sea-navigation.json'];
  const livre = catalogueDeTest({
    ...livreDe(fond),
    'sea-navigation.json': {
      ...navigation,
      reparation: { ...navigation.reparation, piecesEncParTranche: 2, piecesBlessuresParTranche: 5 },
    },
    'cargoes.json': [...fond['cargoes.json'], {
      id: PIECES, type: 'cargoes', label: 'Pièces de cale de test', source: SOURCE_D_ESSAI,
      voie: 'mer', shipParts: true, price: { printemps: 1, ete: 1, automne: 1, hiver: 1 },
    }],
    'activities.json': [...fond['activities.json'].filter((a) => travailDeMer(a)?.type !== 'entretenirLeNavire'), ACTIVITE_D_ESSAI],
    'regles.json': [...fond['regles.json'].filter((r) => r.id !== REGLE_DU_LIEU), REGLE_D_ESSAI],
    'vehicles.json': [...fond['vehicles.json'], {
      id: NAVIRE, type: 'vehicles', label: 'Navire d’essai', source: SOURCE_D_ESSAI,
      hull: { char: { endurance: 40, B: 50 }, bodyShape: 'vehicule' }, voies: [{ voie: { id: 'maritime' } }],
      manoeuvre: 0, ship: { crew: 15, longueurM: 25, capacity: 120, traits: [] }, propulsions: [{ propulsion: { id: 'voile' }, m: 5, crew: 8, spec: 'cogue' }],
    }],
    'naval-ports.json': [...fond['naval-ports.json'], {
      id: PORT, type: 'naval-ports', label: 'Port d’essai', source: SOURCE_D_ESSAI,
      region: 'Région d’essai', taille: 3, richesse: 3,
      ...(lieu === 'chantier' ? { chantierNavalSpecialise: SOURCE_D_ESSAI } : {}),
    }],
  });
  const catalogue = coeur ? composer(bibliothequeDe(livre), { ...livre.composition, coeur }) : livre;

  const worldMap: WorldMap = {
    id: 'carte', label: 'Mer', places: [
      {
        id: lieuDeTest('A'), label: 'Escale', pos: { x: 0, y: 0 }, scene: { id: 'port' },
        port: { navalPort: { id: PORT }, taille: 3, richesse: 3, production: [] },
      },
      { id: lieuDeTest('B'), label: 'Destination', pos: { x: 10, y: 0 }, scene: { id: 'destination' } },
    ],
    routes: [{ id: 'route', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
  };
  const banc = ouvrirLeBanc({
    catalogue, graine: 3, cadence: 'manuel', desFixes: true, etat: {
      party,
      scene: { ...emptyScene('port', 2, 2), layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      worldMap, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }), gameTime: 8 * 60,
      vessel: {
        uid: 'navire-essai', vehicleId: NAVIRE, escale: lieuDeTest('A'), jauges: moralDeTest(),
        wounds: { current: 42, max: 50 }, usure: 4,
        criticals: ['cordages-rompus', 'cordages-rompus', 'coque-abimee'],
        cargo: [lot(PIECES, 35), lot(BOIS, 30)], ...navire,
      },
    },
  });
  const get = banc.getState;
  if (lieu === 'mer') {
    const plan = planEnMer(get, 'route', lieuDeTest('A'), lieuDeTest('B'), worldMap.routes[0])!;
    banc.setState({
      vessel: { ...get().vessel!, escale: undefined, daysToEvent: 5 },
      travelPlan: { ...plan, kmDone: 40, sea: { ...plan.sea!, daysAtSea: 7 } },
    });
    get().reprendreLeVoyage();
    for (let i = 0; i < 40 && !get().pendingSeaActivities && get().pendingCascade; i++) {
      avanceEtapeCascade(get);
      banc.avancer(0);
    }
  } else {
    get().ouvrirEntretienDuNavire();
  }
  return banc;
}

function courant(get: Banc['getState']) {
  const cascade = get().pendingCascade!;
  return cascade.participants[cascade.cursor];
}

function choisir(get: Banc['getState'], choix: string) {
  expect(courant(get).options, 'le choix de travaux est ouvert').toBeDefined();
  avanceEtapeCascade(get, undefined, () => choix);
}

function saisir(get: Banc['getState'], n: number) {
  const etape = courant(get);
  expect(etape.quantity, 'aucun dé pour la saisie de la quantité').toBeDefined();
  expect(etape.target).toBeUndefined();
  get().jetRegler('cascade', 'quantite', n, etape.id);
  avanceEtapeCascade(get);
}

function tester(get: Banc['getState'], de: number) {
  imposerLesD100(de);
  avanceEtapeCascade(get);
}

function entretien(get: Banc['getState'], herosEnEntretien = get().party) {
  expect(get().pendingSeaActivities).not.toBeNull();
  jouerLaSemaine(get, Object.fromEntries(herosEnEntretien.map((h) => [h.id, { activityId: ACTIVITE }])));
  expect(courant(get).kind).toBe('merEntretienChoix');
}

const stock = (get: Banc['getState'], id: string) =>
  (get().vessel!.cargo ?? []).filter((l) => l.cargoId === id).reduce((enc, l) => enc + l.enc, 0);

describe('Entretien du navire (MDG 80 l.39-43)', () => {
  it.each([
    ['mer', CHARPENTIER, -10], ['port', CONSTRUCTEUR, 0], ['chantier', CHARPENTIER, 30],
  ] as const)('applique le modificateur de lieu en %s au Test d’Usure et au Test Critique', (lieu, metier, mod) => {
    const { getState: get } = fixture(lieu, {}, [heros(0, metier)]);
    entretien(get);

    choisir(get, 'usure');
    const usure = courant(get);
    expect(usure.teste?.skill?.spec).toBe(metier);
    expect(usure.difficulty).toBe('intermediaire');
    expect(usure.target! - usure.base!).toBe(mod);
    expect(inexplique(usure)).toBe(0);
    expect(usure.mods?.find((m) => m.ref?.id === REGLE_DU_LIEU)?.ref)
      .toEqual(mod === 0 ? undefined : { category: 'regles', id: REGLE_DU_LIEU });
    tester(get, 98);
    expect(get().journal).toContainEqual({ sorte: 'refus', raison: { motif: 'testDeReparationManque' } });
    expect(stock(get, PIECES)).toBe(35);
    expect(get().vessel!.usure).toBe(4);

    choisir(get, '0');
    saisir(get, 8);
    const critique = courant(get);
    expect(critique.teste?.skill?.spec).toBe(metier);
    expect(critique.difficulty).toBe('difficile');
    expect(critique.target! - critique.base!).toBe(mod - 20);
    expect(inexplique(critique)).toBe(0);
    expect(critique.mods?.find((m) => m.ref?.id === REGLE_DU_LIEU)?.ref)
      .toEqual(mod === 0 ? undefined : { category: 'regles', id: REGLE_DU_LIEU });
    tester(get, 98);
    expect(stock(get, PIECES)).toBe(35);
    expect(stock(get, BOIS)).toBe(30);
    expect(get().vessel!.criticals).toHaveLength(3);
    choisir(get, 'terminer');
  });

  it.each([['mer', -1], ['chantier', 3]] as const)('sous le cœur 5e, le lieu en %s compte au DR du Test d’Usure, jamais à sa cible (CRB 116 l.17-19)', (lieu, dr) => {
    const { getState: get } = fixture(lieu, {}, [heros(0, CHARPENTIER)], '5e');
    entretien(get);
    choisir(get, 'usure');
    const usure = courant(get);
    expect([usure.meta?.modificateurDR, usure.target! - usure.base!, inexplique(usure)]).toEqual([dr, 0, 0]);
  });

  it('à la huitième journée, restaure seulement l’Usure et débite 25 Enc sur la cale puis les héros', () => {
    const { getState: get } = fixture('mer', { cargo: [lot(PIECES, 23)] }, [heros(0, CHARPENTIER, 5)]);
    entretien(get);
    choisir(get, 'usure');
    tester(get, 1);
    expect(get().vessel!.wounds).toEqual({ current: 46, max: 50 });
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(46);
    expect(get().vessel!.usure ?? 0).toBe(0);
    expect(get().vessel!.criticals).toHaveLength(3);
    expect(stock(get, PIECES)).toBe(0);
    expect(encDeLaCapacite(get().party, 'shipParts')).toBe(3);
    choisir(get, 'terminer');
    expect(get().pendingSeaActivities).toBeNull();
    expect(get().pendingRest).not.toBeNull();
  });

  it('restaure 6 Blessures ordinaires pour 4 Enc sans Test, même sans Métier, et dit les pièces prises puis les Blessures', () => {
    const { getState: get } = fixture('port', { usure: 2, cargo: [lot(PIECES, 1)] }, [heros(0, undefined, 3)]);
    entretien(get);
    choisir(get, 'blessures');
    expect(courant(get).quantity).toMatchObject({ min: 1, max: 8 });
    const coque = voyageShip(get)!.hull;
    const avant = get().journal.length;
    saisir(get, 6);
    const faits = get().journal.slice(avant).filter((e) => e.sorte === 'fait');
    expect(faits.map((e) => e.sorte === 'fait' && e.fait.genre)).toEqual(['possession', 'blessures']);
    expect(faits[0]).toMatchObject({ fait: { genre: 'possession', valeur: -3 } });
    expect(faits[1]).toEqual({
      sorte: 'fait', nom: nomDe(coque), source: { entite: { kind: 'activite', id: ACTIVITE } },
      fait: { genre: 'blessures', cible: 'navire-essai', camp: 'groupe', valeur: 6 },
    });
    expect(encDeLaCapacite(get().party, 'shipParts')).toBe(0);
    expect(get().vessel!.wounds).toEqual({ current: 48, max: 50 });
    expect(get().vessel!.usure).toBe(2);
    expect(stock(get, PIECES)).toBe(0);
    expect(get().vessel!.criticals).toHaveLength(3);
    choisir(get, 'terminer');
    expect(get().pendingSeaActivities).toBeNull();
    expect(get().pendingRest).toBeNull();
  });

  it('traite chaque occurrence d’un Critique par un Test distinct et consomme le mélange choisi', () => {
    const { getState: get } = fixture('chantier');
    entretien(get);
    choisir(get, '1');
    saisir(get, 8);
    tester(get, 1);
    expect(get().vessel!.criticals).toEqual(['cordages-rompus', 'coque-abimee']);
    const [soigneur] = get().party;
    expect(get().journal, 'le Critique réparé est un geste du réparateur, jamais un refus').toContainEqual({
      sorte: 'geste', acteur: { id: soigneur.id, nom: soigneur.label }, geste: { verbe: 'reparerLeCritique', critique: 'Cordages rompus', pieces: 8, bois: 17 },
    });
    expect(get().journal.filter((e) => e.sorte === 'refus')).toEqual([]);
    expect(stock(get, PIECES)).toBe(27);
    expect(stock(get, BOIS)).toBe(13);
    expect(get().vessel!.wounds!.current).toBe(42);

    choisir(get, '0');
    expect(courant(get).quantity).toMatchObject({ min: 12, max: 24 });
    saisir(get, 12);
    expect(courant(get).difficulty).toBe('difficile');
    tester(get, 1);
    expect(get().vessel!.criticals).toEqual(['coque-abimee']);
    expect(stock(get, PIECES)).toBe(15);
    expect(stock(get, BOIS)).toBe(0);
    expect(courant(get).options?.find((o) => o.key === '0')?.refus).toEqual({ motif: 'entretienSansMateriaux', enc: 25 });
    choisir(get, 'terminer');
  });

  it('retire le seul effet de propulsion réparé par l’Entretien à bord et conserve les autres Critiques', () => {
    const autre = 'cordages-rompus';
    const { getState: get, setState: set } = fixture('mer', { criticals: [autre] });
    subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'greement' }], equipageEpargne: true }, { critique: 2 });
    subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'coque' }], equipageEpargne: true }, { critique: 8 });
    expect(mDeCroisiere(get().vessel!)).toBe(4);
    expect(stacks(get().travelPlan!.vehicle!, 'voie-d-eau')).toBe(1);

    entretien(get);
    choisir(get, '1');
    saisir(get, 8);
    tester(get, 1);
    expect(mDeCroisiere(get().vessel!)).toBe(5);
    expect(stacks(get().travelPlan!.vehicle!, 'voie-d-eau')).toBe(1);

    choisir(get, '1');
    saisir(get, 12);
    const entrees = capterLesEntrees({ getState: get, setState: set });
    tester(get, 1);
    const coque = get().travelPlan!.vehicle!;
    expect(faitsDe(entrees).flatMap((f) => (f.genre === 'etat' ? [f] : [])), 'la Voie d’eau colmatée, dite sur la coque (MDG 80 l.43)')
      .toEqual([{ genre: 'etat', cible: coque.id, camp: campOf(coque), id: 'voie-d-eau', valeur: -1 }]);
    expect(get().vessel!.criticals).toEqual([autre]);
    expect(get().travelPlan!.vehicle!.critEntriesSuffered).toEqual([autre]);
    expect(stacks(get().travelPlan!.vehicle!, 'voie-d-eau')).toBe(0);
    choisir(get, 'terminer');
  });

  it('le mât brisé ne se remet en état qu’à terre (MDG 70 l.66)', () => {
    const { getState: get, setState: set } = fixture('mer', { criticals: ['cordages-rompus'] });
    subirLesCritiques({ getState: get, setState: set }, { file: [{ id: 'greement' }], equipageEpargne: true }, { critique: 10 });
    entretien(get);
    expect(courant(get).options?.flatMap((o) => (o.key === '0' || o.key === '1' ? [o.refus?.motif] : []))).toEqual([undefined, 'entretienMatATerre']);
    choisir(get, 'terminer');
  });

  it('ferme avant le jet les travaux qui manquent de Métier, de pièces ou de bois', () => {
    const { getState: get } = fixture('port', { cargo: [lot(PIECES, 2)] }, [heros(0)]);
    entretien(get);
    const options = courant(get).options!;
    expect(options.find((o) => o.key === 'usure')?.refus).toEqual({ motif: 'entretienSansPieces', enc: 25 });
    expect(options.find((o) => o.key === '0')?.refus).toEqual({ motif: 'entretienSansMateriaux', enc: 25 });
    expect(options.find((o) => o.key === 'blessures')?.refus).toBeUndefined();
    choisir(get, 'usure');
    expect(courant(get).kind).toBe('merEntretienChoix');
    expect(courant(get).target).toBeUndefined();
    expect(stock(get, PIECES)).toBe(2);
  });

  it('refuse un Test faute de Métier même lorsque les deux stocks sont disponibles', () => {
    const { getState: get } = fixture('port', {}, [heros(0)]);
    entretien(get);
    const options = courant(get).options!;
    expect(options.find((o) => o.key === 'usure')?.refus).toEqual({ motif: 'nonTentable', qui: 'Soldat', quoi: { skill: { id: 'metier', spec: 'charpentier' } } });
    expect(options.find((o) => o.key === '0')?.refus).toEqual({ motif: 'nonTentable', qui: 'Soldat', quoi: { skill: { id: 'metier', spec: 'charpentier' } } });
  });

  it('refuse l’ouverture sans escale et revalide l’escale avant la consommation', () => {
    const { getState: get, setState: set } = fixture('port');
    entretien(get);
    choisir(get, 'usure');
    set({ vessel: { ...get().vessel!, escale: lieuDeTest('B') } });
    const avant = get().journal.length;
    tester(get, 1);
    expect(get().journal.slice(avant).filter((e) => e.sorte === 'refus'), 'l’escale quittée dit son refus typé (#6719)').toEqual([{ sorte: 'refus', raison: { motif: 'pasAQuai' } }]);
    expect(stock(get, PIECES)).toBe(35);
    expect(get().vessel!.usure).toBe(4);
    expect(get().pendingSeaActivities).toBeNull();
    get().ouvrirEntretienDuNavire();
    expect(get().pendingSeaActivities).toBeNull();
  });

  it('l’ouverture se refuse sous des Activités déjà ouvertes, une cascade ouverte, puis en pleine bataille, où aucune surface ne tient la main', () => {
    const { getState: get, setState: set } = fixture('port');
    const ouvrir = () => {
      const { pendingSeaActivities } = get();
      set({ refus: null });
      get().ouvrirEntretienDuNavire();
      expect(get().pendingSeaActivities).toBe(pendingSeaActivities);
      return [get().refus?.raison, surfaceTientLaMain(get())];
    };
    expect(ouvrir(), 'Activités ouvertes').toEqual([{ motif: 'mainTenue' }, true]);
    entretien(get);
    set({ pendingSeaActivities: null });
    expect(ouvrir(), 'cascade ouverte').toEqual([{ motif: 'mainTenue' }, true]);
    const { party, scene } = get();
    poser({ setState: set }, party, party[0].id);
    set({ party, scene });
    expect(ouvrir(), 'bataille').toEqual([{ motif: 'batailleEnCours' }, false]);
    set({ battle: null, mode: 'exploration' });
    get().ouvrirEntretienDuNavire();
    expect(get().pendingSeaActivities, 'le même port hors bataille').not.toBeNull();
  });

  it('le navire à quai en un lieu sans port : l’ouverture dit l’absence de port', () => {
    const { getState: get, setState: set } = fixture('port');
    set({ pendingSeaActivities: null, vessel: { ...get().vessel!, escale: lieuDeTest('B') }, ...avecLaPosition(get(), { lieu: lieuDeTest('B') }) });
    get().ouvrirEntretienDuNavire();
    expect(get().refus?.raison).toEqual({ motif: 'sansPort' });
    expect(get().pendingSeaActivities).toBeNull();
  });

  it('une composition déjà engagée refuse une seconde validation et une modification tardive', () => {
    const { getState: get } = fixture('port');
    entretien(get);
    const cascade = get().pendingCascade;
    const pending = get().pendingSeaActivities;
    const pid = get().party[0].id;

    get().fenetreValider('activitesEnMer');
    expect.soft(get().pendingCascade).toBe(cascade);
    expect.soft(get().pendingSeaActivities).toBe(pending);
    expect.soft(get().refus?.raison).toEqual({ motif: 'jetFerme', fermeture: 'actionEngagee' });

    get().fenetreChoisir('activitesEnMer', 'activite', null, pid);
    expect(get().pendingSeaActivities?.picks[pid]).toEqual({ activityId: ACTIVITE });

    choisir(get, 'usure');
    tester(get, 1);
    choisir(get, 'terminer');
    expect(get().vessel?.wounds?.current).toBe(46);
    expect(stock(get, PIECES)).toBe(10);
    expect(get().pendingSeaActivities).toBeNull();
  });

  it.each([
    ['un Test', [0, 'resolution'], { resolution: doffice({ type: 'entretenirLeNavire' }) }],
    ['la mer', [0, 'resolution', 'reussite', 'effet'], { contexts: ['voyage'] }],
    ['un enjeu', [0, 'stake'], { stake: undefined, stakeForm: undefined }],
  ] as const)('le catalogue d’Entretien exige %s', (_exigence, chemin, remplacement) => {
    const reference = parserSousCatalogue(schemaActivites, [ACTIVITE_D_ESSAI], catalogueDuBanc());
    expect(reference.error?.issues).toBeUndefined();
    const resultat = parserSousCatalogue(schemaActivites, [{ ...ACTIVITE_D_ESSAI, ...remplacement }], catalogueDuBanc());
    expect(resultat.success).toBe(false);
    if (!resultat.success) expect(resultat.error.issues.map((issue) => issue.path)).toContainEqual(chemin);
  });

  it('un catalogue remplacé entre le choix et le Test rend le refus sans consommer', () => {
    const banc = fixture('port');
    const get = banc.getState;
    entretien(get);
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({
      ...livreDe(catalogue),
      'activities.json': catalogue['activities.json'].map((a) => String(a.id) === ACTIVITE ? { ...a, resolution: doffice({ type: 'entretenirLeNavire' }) } : a),
    }));
    choisir(get, 'usure');
    expect(get().journal).toContainEqual({ sorte: 'refus', raison: { motif: 'entretienIndisponible' } });
    expect(courant(get).kind).toBe('merEntretienChoix');
    expect(courant(get).options?.find((o) => o.key === 'usure')?.refus).toBeDefined();
    expect(stock(get, PIECES)).toBe(35);
  });

  it('le deuxième héros reçoit des choix évalués après la dépense du premier', () => {
    const { getState: get } = fixture('port', { cargo: [lot(PIECES, 25)] }, [heros(0, CHARPENTIER), heros(1, CONSTRUCTEUR)]);
    entretien(get);
    choisir(get, 'usure');
    tester(get, 1);
    choisir(get, 'terminer');
    expect(courant(get).actorId).toBe(get().party[1].id);
    expect(courant(get).options?.find((o) => o.key === 'blessures')?.refus).toEqual({ motif: 'entretienSansPieces', enc: 2 });
  });
});
