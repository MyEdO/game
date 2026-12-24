import { offresDuLot } from './etalLotFlow';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, draineCascadeDifferee } from './cascade.testkit';
import { devisDAchatDeCargaison, generateTradeRumour, ouvrirLeMarche, vendreALaHalle } from './landMarketFlow';
import { rumeursDePrix } from './rumeurs';
import { entreeDePiste } from '../engine/journal';
import { persistCarriersCargo } from './carriers';
import { marcheEnVue } from './marcheEnVue';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { createHero, skillCharacteristicById } from '../engine/character';
import { buildScene } from './mapSpec';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { carnetEnVue } from './campagne';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { rangeeDeRumeur } from '../engine/landCargo';
import { findCargoById } from '../engine/cargo';
import { garanti } from '../lib/garanti';
import { toBrass } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import type { Combatant, SkillInstance } from '../engine/types';
import type { WorldMap } from './worldMap';
import type { LandMarketProfile, RumeurDePrix } from '../engine/landCargo';
import type { CargoLot } from '../engine/cargo';
import type { Possession } from '../engine/possession';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * COMMERCE TERRESTRE/FLUVIAL — rumeur CROSS-LIEU (MSRC 13 l.180) : la rumeur entendue au marché désigne
 * un AUTRE Lieu où le bien se vend au double. Board persistant `rumeurs` (état du jeu), appliqué à la vente
 * au Lieu désigné (#99).
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

function skill(c: Combatant, skillId: string, advances: number, spec?: string): void {
  const ex = c.skills.find((s) => s.id === skillId && (s.spec ?? null) === (spec ?? null));
  if (ex) ex.advances = Math.max(ex.advances, advances);
  else c.skills.push({ id: skillId, spec, characteristic: skillCharacteristicById(skillId), advances } as SkillInstance);
}

/** id du porteur de convoi (diligence, chargement 80) qui héberge le vrac du marchand. */
const CARRIER_ID = 'convoi-1';

/** Un marchand du groupe : Ragot + Marchandage élevés (Fel poussé) pour des Tests fiables sous graine.
 *  Le chariot de convoi (porteur réel de la cargaison, #327) est posé SÉPARÉMENT (Possession, SOCLE
 *  POSSESSIONS #617/#618) — `launchAtA` le pose après `chargerLeProjet` (le registre est vidé+re-semé au
 *  démarrage de scène, `lancerLaScene`/`seedStartingPossessions`). */
function trader(): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'marchand', label: 'Artur', seed: 11, id: 't-artur' });
  h.characteristics = { ...h.characteristics, Fel: 60 } as Combatant['characteristics'];
  skill(h, 'ragot', 60);
  skill(h, 'marchandage', 60);
  return h;
}

/** Possession véhicule de convoi (diligence, chargement 80) — SOURCE unique de la cargaison du marché. */
const convoi = (ownerId: string): Extract<Possession, { nature: 'vehicule' }> =>
  ({ uid: CARRIER_ID, ownerId, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] });

const profile = (extra: Partial<LandMarketProfile> = {}): LandMarketProfile => ({ taille: 4, richesse: 4, produits: ['commerce-terre', 'vin-eau-de-vie'], ...extra });

function tradeMap(): WorldMap {
  return {
    id: 'm', label: 'Le Reik',
    places: [
      { id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'marche-a' }, taille: 4, richesse: 4, market: { produits: ['commerce-terre', 'vin-eau-de-vie'] } },
      { id: lieuDeTest('B'), label: 'Altdorf', pos: { x: 90, y: 0 }, scene: { id: 'marche-b' }, taille: 4, richesse: 4, market: { produits: ['commerce-terre', 'vin-eau-de-vie'] } },
    ],
    routes: [],
  };
}

const marche = (id: string, label: string) => buildScene({ id, label, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });

function launchAtA(): void {
  seedBattleRng(7);
  const g = get();
  const h = trader();
  g.fixerLeGroupe([h]);
  g.chargerLeProjet({ scenes: [marche('marche-a', 'Grünburg'), marche('marche-b', 'Altdorf')], entryId: 'marche-a', worldMap: tradeMap(), projet: null });
  // Le registre de possessions REMPLACE tout auto-semis de dotation carrière (marchand niveau 1 porte une mule) par
  // LE porteur déterministe du test.
  set({ landMarket: null, rumeurs: [], journal: [], possessions: [convoi(h.id)] });
}

const lot: CargoLot = { uid: 'lot-1', cargoId: 'vin-eau-de-vie', enc: 40, basePriceGold: 10 };
/** Une rangée du Tableau des rumeurs du catalogue, que les rumeurs du board désignent. */
const RANGEE = catalogueDuProcessus()['land-cargo.json'].rumeurs.entries[0].id;
const rumourB: RumeurDePrix = { genre: 'prix', porteur: ID_DE_LA_COMPAGNIE_DU_GROUPE, placeId: lieuDeTest('B'), biens: ['vin-eau-de-vie'], mult: 2, table: 'land-cargo.json', sens: 'demande', rangee: RANGEE, jour: 0 };

it('le devis et la projection lisent le véhicule du catalogue de la halle', () => {
  const sansVehicule = get().catalogue;
  const vehicleId = 'chariot-prive-de-la-halle';
  const avecVehicule = composer({
    ...bibliothequeDe(sansVehicule),
    'vehicles.json': [{
      id: vehicleId, type: 'vehicles', label: 'Chariot de la suite', chargement: 64,
      source: { book: 'ennemi-dans-l-ombre-compagnon', page: 58 },
    }],
  }, sansVehicule.composition);
  const ambiant = ouvrirLeBanc({ catalogue: sansVehicule });
  const h = combattantDeTest();
  set({
    party: [h],
    possessions: [{ ...convoi(h.id), vehicleId, cargo: [lot] }],
    landMarket: {
      placeId: lieuDeTest('halle-privee'),
      label: 'Halle',
      market: profile(),
      offers: [{ id: lot.cargoId, cargoId: lot.cargoId, label: 'Vin de la suite', enc: 20, basePrice: 1, wine: true }],
    },
  });

  const lire = (cat: Catalogue) => {
    banc.recomposer(cat);
    const s = get();
    expect(s.catalogue).toBe(cat);
    expect(ambiant.getState().catalogue).toBe(sansVehicule);
    const devis = devisDAchatDeCargaison(s, CARRIER_ID, lot.cargoId, 20, cat);
    const porteur = marcheEnVue(s, cat)?.cargaison.find((p) => p.id === CARRIER_ID);
    return {
      capaciteDuDevis: devis.porteur?.capacity ?? null,
      nomEnVue: porteur?.nom ?? null,
      libreEnVue: porteur?.libre ?? null,
    };
  };
  const visible = { capaciteDuDevis: 64, nomEnVue: 'Chariot de la suite', libreEnVue: 24 };
  const absent = { capaciteDuDevis: null, nomEnVue: null, libreEnVue: null };
  expect([lire(avecVehicule), lire(sansVehicule), lire(avecVehicule)]).toEqual([visible, absent, visible]);
});

/** Vend le lot 0 à Altdorf (place B) avec le board donné et renvoie le gain en brass : l'argent du groupe après la vente,
 *  moins celui d'avant (la Bourse du Marchand porte déjà ses 3d10 pistoles, LDB 08 l.419). */
function sellAtB(board: RumeurDePrix[]): number {
  launchAtA();
  set({
    landMarket: { placeId: lieuDeTest('B'), label: 'Altdorf', market: profile(), offers: [] },
    rumeurs: board,
    journal: [],
    ...persistCarriersCargo(get(), [{ carrierId: CARRIER_ID, cargo: [{ ...lot }] }]),
  });
  const avant = toBrass(partyMoneyTotal(get));
  seedBattleRng(3);
  vendreALaHalle(get, set, lot.uid);
  // Le dé d'acheteur est un dé de MONDE : le siège qui possède le monde le LANCE dans sa fenêtre
  // (#1426). La vente se conclut donc au geste, « Conclure » compris (MSRC 13 l.158), jamais à l'appel.
  draineCascadeDifferee(get, () => banc.reprendreLesEnAttente(), 6);
  return toBrass(partyMoneyTotal(get)) - avant;
}

describe('#99 — rumeur CROSS-LIEU appliquée à la vente au Lieu désigné (l.180)', () => {
  it('vendre le bien visé AU Lieu désigné rapporte le DOUBLE (même graine, seule la rumeur change)', () => {
    const withRumour = sellAtB([rumourB]);
    const without = sellAtB([]);
    expect(without).toBeGreaterThan(0);
    expect(withRumour).toBe(without * 2); // ×2 exact (l.180), tout le reste identique sous la même graine
  });

  it('la rumeur N\'EST PAS consommée par la vente (« autant qu\'ils le souhaitent », l.180)', () => {
    sellAtB([rumourB]);
    expect(get().rumeurs).toHaveLength(1);
    expect(get().rumeurs[0]).toMatchObject({ placeId: 'B', biens: ['vin-eau-de-vie'] });
  });

  it('une rumeur visant un AUTRE Lieu ne double PAS la vente ici', () => {
    const other: RumeurDePrix = { genre: 'prix', porteur: ID_DE_LA_COMPAGNIE_DU_GROUPE, placeId: lieuDeTest('C'), biens: ['vin-eau-de-vie'], mult: 2, table: 'land-cargo.json', sens: 'demande', rangee: RANGEE, jour: 0 };
    expect(sellAtB([other])).toBe(sellAtB([]));
  });

  it('une rumeur qu’une AUTRE compagnie a entendue ne double PAS la vente du groupe (MyEdO/game#7023)', () => {
    expect(sellAtB([{ ...rumourB, porteur: 'compagnie-rivale' }])).toBe(sellAtB([]));
  });
});

describe('#99 — génération au marché : la rumeur vise un AUTRE Lieu de la carte', () => {
  it('un Test de Ragot réussi au marché A ajoute au board une rumeur ciblant le Lieu B', () => {
    launchAtA();
    seedBattleRng(7);
    ouvrirLeMarche(get, set);
    // #1426 : les dés de l'étal s'offrent d'abord en FENÊTRE DE LOT (un siège tient le monde) ; ce qui
    // SUIT l'étal — le Test de Ragot — n'ouvre qu'à la validation.
    get().jetValider('etalLot');
    // #274 : le Test de Ragot est surfacé par la porte (`openRoll`, jet de héros, héros piloté-humain →
    // modale) — drainer comme un jet joueur normal.
    draineCascade(get);
    const board = rumeursDePrix(get());
    expect(board.length).toBe(1);
    expect(board[0].placeId).toBe('B'); // AUTRE Lieu à market (jamais le Lieu courant)
    expect(board[0].porteur).toBe(get().compagnieDuGroupe);
    expect(board[0].placeId).not.toBe('A');
    expect(board[0].mult).toBe(2);
    expect(board[0].biens.length).toBeGreaterThan(0);
  });
});

describe('la rumeur entendue se dit par ses biens et le Lieu qu’elle désigne (MSRC 13 l.180 ; #7082)', () => {
  it('la piste de la rumeur, et le board qui la garde', () => {
    launchAtA();
    const { party: [auteur], compagnieDuGroupe: porteur } = get();
    const entrees = generateTradeRumour(get, set, { auteur, porteur }, lieuDeTest('A'), battleRng());
    const [rumeur] = rumeursDePrix(get());
    expect(entrees).toEqual([entreeDePiste({ genre: 'rumeur', biens: rumeur.biens.map((id) => ({ category: 'cargoes', id })), lieu: { id: lieuDeTest('B'), nom: 'Altdorf' } })]);
    expect(rumeur).toEqual({ genre: 'prix', porteur: get().compagnieDuGroupe, placeId: lieuDeTest('B'), biens: rumeur.biens, mult: 2, table: 'land-cargo.json', sens: 'demande', rangee: rumeur.rangee, jour: rumeur.jour });
  });
});

describe('#3387 — la rumeur commerciale se joue en Ragot Complexe (MSRC 13 l.180, LDB 12 l.149)', () => {
  it('le Test de Ragot ouvert au marché porte la Difficulté complexe (−10), cible = Ragot − 10', () => {
    launchAtA();
    seedBattleRng(7);
    ouvrirLeMarche(get, set);
    get().jetValider('etalLot');
    const st = get().pendingCascade!.participants[0];
    expect(st.difficulty).toBe('complexe');
    expect(st.target).toBe(st.base! - 10);
  });
});

describe('l’étal d’un jour donné (MSRC 13 l.26)', () => {
  it('la halle rouverte le même jour rend l’étal laissé, sans dé ni Ragot ; le lendemain, ses dés retombent', () => {
    launchAtA();
    seedBattleRng(7);
    ouvrirLeMarche(get, set);
    get().jetValider('etalLot');
    draineCascade(get);
    const etal = get().landMarket!;
    set({ landMarket: { ...etal, offers: etal.offers.slice(1) } });
    get().fenetreFermer('marcheDeTerre');
    expect(get().landMarket).toBeNull();
    ouvrirLeMarche(get, set);
    expect(get().pendingEtalLot).toBeNull();
    expect(get().pendingCascade).toBeNull();
    expect(get().landMarket).toEqual({ ...etal, offers: etal.offers.slice(1) });
    get().fenetreFermer('marcheDeTerre');
    set({ etalsDuJour: get().etalsDuJour.map((e) => ({ ...e, jour: e.jour - 1 })) });
    ouvrirLeMarche(get, set);
    expect(get().pendingEtalLot).not.toBeNull();
  });

  it('la fenêtre des dés dit ce qu’ils mettent à l’étal, et la validation pose cet étal', () => {
    launchAtA();
    seedBattleRng(7);
    ouvrirLeMarche(get, set);
    const dites = offresDuLot(get());
    get().jetValider('etalLot');
    expect(dites).toEqual(get().landMarket!.offers);
  });
});

describe('#99 — persistance : le board survit à un round-trip de sauvegarde', () => {
  it('snapshotSave embarque rumeurs (champ de l\'état initial)', () => {
    launchAtA();
    set({ rumeurs: [rumourB] });
    const save = snapshotSave(get(), '2512-01-01');
    expect(save.data.rumeurs).toEqual([rumourB]);
  });

  it('les rumeurs de la compagnie du groupe se relisent au carnet avec leur jour, après rechargement ; celle d’une autre compagnie non (MyEdO/game#7023)', () => {
    launchAtA();
    const duGroupe: RumeurDePrix = { ...rumourB, jour: 2 };
    set({ rumeurs: [duGroupe, { ...rumourB, porteur: 'compagnie-rivale', placeId: lieuDeTest('A'), jour: 1 }] });
    const carnet = () => carnetEnVue(get()).rumeurs;
    const biens = duGroupe.biens.map((id) => ({ id, nom: findCargoById(id, get().catalogue)!.label }));
    const id = `prix/land-cargo.json/${RANGEE}/demande/B`;
    const attendu = [{ id, genre: 'prix', lieu: { id: 'B', nom: 'Altdorf' }, biens, texte: garanti(rangeeDeRumeur(RANGEE, 'land-cargo.json', get().catalogue), RANGEE, 'rangée de rumeur').desc, jour: 2 }];
    expect(carnet()).toEqual(attendu);
    const save = snapshotSave(get(), '2026-12-16');
    const lue = lireSave(JSON.stringify(save), null, get().catalogue);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    banc.setState(chargerLaSave(lue, get().catalogue).etat);
    expect(carnet(), 'relues après rechargement').toEqual(attendu);
    const sansPorteur = { ...save, data: { ...save.data, rumeurs: [{ ...duGroupe, porteur: undefined }] } };
    expect(typeof lireSave(JSON.stringify(sansPorteur), null, get().catalogue), 'une rumeur sans porteur est refusée').toBe('string');
    const horsTable = { ...save, data: { ...save.data, rumeurs: [{ ...duGroupe, rangee: 'rangee-absente' }] } };
    expect(typeof lireSave(JSON.stringify(horsTable), null, get().catalogue), 'une rumeur hors du Tableau des rumeurs est refusée').toBe('string');
  });

  it('le carnet relit la prose de la rangée au catalogue, le jour de la lecture (MSRC 13 l.283 ; #7082)', () => {
    launchAtA();
    set({ rumeurs: [rumourB] });
    const livre = livreDe(get().catalogue);
    const doc = livre['land-cargo.json']!;
    banc.recomposer(catalogueDeTest({
      ...livre,
      'land-cargo.json': { ...doc, rumeurs: { ...doc.rumeurs, entries: doc.rumeurs.entries.map((r) => (r.id === RANGEE ? { ...r, desc: 'Prose relue (fixture).' } : r)) } },
    }));
    expect(carnetEnVue(get()).rumeurs).toEqual([{
      id: `prix/land-cargo.json/${RANGEE}/demande/B`, genre: 'prix', lieu: { id: 'B', nom: 'Altdorf' }, biens: [{ id: 'vin-eau-de-vie', nom: findCargoById('vin-eau-de-vie', get().catalogue)!.label }], texte: 'Prose relue (fixture).', jour: 0,
    }]);
  });
});
