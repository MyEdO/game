import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import {
  acheterAuMarche,
  deDuMarchandeur,
  marchander,
  marchanderEtLire,
  ouvrirLeMarchandageDeVente,
  poserLeDeDuMarchandeur,
  lotOuvert,
} from './cargaison.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng, battleRng } from './battleRng';
import { draineCascade, draineCascadeDifferee } from './cascade.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { toBrass } from '../engine/money';
import { conditionCtxDe, partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { marcheEnVue } from './marcheEnVue';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { persistCarriersCargo, partyCarriers } from './carriers';
import { marcheDuLieu, type WorldMap } from './worldMap';
import type { CargoLot } from '../engine/cargo';
import type { RumeurDePrix } from '../engine/landCargo';
import type { Possession } from '../engine/possession';
import { texteRedige } from '../hote/journal.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { redigerLEntree } from '../hote/journal';
import { fixtureText } from '../i18n/fixtureText';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #58 — Commerce de cargaison TERRESTRE (Mort sur le Reik Compagnon ch.11) : les consommateurs runtime du
 * moteur `landCargo` + `MapPlace.market`. Le flux `landMarketFlow` ouvre le marché à un Lieu de commerce,
 * achète (disponibilité 2 temps + Marchandage + lot partiel — plafonné à la Contenance du porteur, #327),
 * vend (Demande/Mise à prix), brade (½). La cargaison vit sur un PORTEUR RÉEL — une Possession du registre
 * (`Possession.cargo`, SOCLE POSSESSIONS #617/#618).
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** id du porteur de convoi (diligence, chargement 80) donné au groupe pour tout le commerce terrestre. */
const CARRIER_ID = 'convoi-1';
const dili = (ownerId: string, uid = CARRIER_ID): Possession =>
  ({ uid, ownerId, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] });

/** Cargaison du porteur de convoi (source unique = sa `Possession.cargo`). */
const carrierCargo = (): CargoLot[] => partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === CARRIER_ID)?.cargo ?? [];
/** Pose directement des lots sur le porteur (bypass Contenance : mise en scène des ventes/bradages). */
function setCarrierCargo(lots: CargoLot[]): void {
  banc.setState(persistCarriersCargo(get(), [{ carrierId: CARRIER_ID, cargo: lots }]) as never);
}

const landMap: WorldMap = {
  id: 'm', label: 'Reikland',
  places: [
    { id: lieuDeTest('A'), label: 'Grünburg', pos: { x: 0, y: 0 }, scene: { id: 'ville-a' }, taille: 4, richesse: 4, market: { produits: ['vivres', 'vin-eau-de-vie', 'metal', 'commerce-terre'] } },
  ],
  routes: [],
};

function freshState(withCarrier = true) {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, 3);
  const possessions: Possession[] = withCarrier ? [dili(party[0].id)] : [];
  banc.setState({
    party, possessions,
    scene: { ...emptyScene('ville-a', 2, 2), label: 'Ville', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null,
    worldMap: landMap,
    ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }),
    travelPlan: null,
    travelRecap: null,
    landMarket: null,
    gameTime: 8 * 60,
    lastUpkeepDay: 0,
    journal: [],
  } as never);
  // T-bourse #531 : la mise de commerce vit dans la bourse personnelle (ici, celle du meneur).
  verserEnBourse(get, set, party[0].id, { gold: 5000, silver: 0, brass: 0 });
}

/** Le Marchandage de cargaison courant joué au dé `d100` du marchandeur, puis validé. */
function marchanderAuDe(d100: number): void {
  poserLeDeDuMarchandeur(get, d100);
  get().jetValider('cascade');
  banc.reprendreLesEnAttente();
}

/** Ouvre la halle, valide les dés de son étal, puis joue le Ragot qui le suit. */
function entrerALaHalle(): void {
  get().ouvrirLeMarche();
  if (lotOuvert(get())) get().jetValider('cascade');
  draineCascadeDifferee(get, () => banc.reprendreLesEnAttente());
}

/** Vend le lot désigné et JOUE la fenêtre du dé de monde (#1426) : « Lancer », puis les maillons
 *  différés (mise à prix, Marchandage) que la continuation enchaîne. */
function vendre(lotId: string): void {
  get().fenetreChoisir('marcheDeTerre', 'vendre', lotId);
  draineCascadeDifferee(get, () => banc.reprendreLesEnAttente());
}

describe('#58 — commerce de cargaison terrestre (MSRC 40)', () => {
  beforeEach(() => freshState());

  it('ouvrirLeMarche génère des offres d’achat (disponibilité 2 temps + Taille de cargaison)', () => {
    seedBattleRng(3);
    entrerALaHalle();
    const lm = get().landMarket;
    expect(lm).toBeTruthy();
    expect(lm!.offers.length).toBeGreaterThan(0);
    expect(lm!.offers.every((o) => o.enc > 0 && o.basePrice > 0)).toBe(true);
    expect(lm!.offers.some((o) => o.wine)).toBe(true);
  });

  it('l’achat de cargaison débite la bourse et charge le porteur de convoi (Possession.cargo)', () => {
    seedBattleRng(3);
    entrerALaHalle();
    const offer = get().landMarket!.offers[0];
    const before = partyMoneyTotal(get).gold;
    acheterAuMarche(get, 'marcheDeTerre', CARRIER_ID, offer.cargoId, Math.min(30, offer.enc)); // ≤ Contenance 80
    draineCascadeDifferee(get, () => banc.reprendreLesEnAttente());
    const cargo = carrierCargo();
    expect(cargo.length).toBe(1);
    expect(cargo[0].cargoId).toBe(offer.cargoId);
    expect(cargo[0].enc).toBe(Math.min(30, offer.enc));
    expect(partyMoneyTotal(get).gold).toBeLessThanOrEqual(before);
  });

  it('l’achat de cargaison charge le porteur DÉSIGNÉ, jamais un autre porteur du groupe', () => {
    banc.setState({ possessions: [...get().possessions, dili(get().party[0].id, 'convoi-2')] } as never);
    seedBattleRng(3);
    entrerALaHalle();
    const offer = get().landMarket!.offers[0];
    acheterAuMarche(get, 'marcheDeTerre', 'convoi-2', offer.cargoId, Math.min(30, offer.enc));
    draineCascadeDifferee(get, () => banc.reprendreLesEnAttente());
    expect(carrierCargo(), 'le premier convoi n’était pas désigné').toEqual([]);
    expect(partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'convoi-2')!.cargo.map((l) => l.cargoId)).toEqual([offer.cargoId]);
  });

  it('l’achat de cargaison REFUSE au-delà de la Contenance du porteur (plafond réel, #327)', () => {
    freshState(true); // Contenance 80
    seedBattleRng(3);
    entrerALaHalle();
    const offer = get().landMarket!.offers.find((o) => o.enc > 80)!;
    const before = partyMoneyTotal(get).gold;
    acheterAuMarche(get, 'marcheDeTerre', CARRIER_ID, offer.cargoId, offer.enc); // > 80 → refusé
    expect(carrierCargo().length).toBe(0);
    expect(partyMoneyTotal(get).gold).toBe(before);
    expect(get().refus?.raison).toEqual({ motif: 'contenance', porteur: 'Diligence', libre: 80, capacite: 80 });
  });

  it('l’achat de cargaison REFUSE si le groupe n’a AUCUN porteur (bête/véhicule/navire)', () => {
    freshState(false); // aucun porteur
    seedBattleRng(3);
    entrerALaHalle();
    const offer = get().landMarket!.offers[0];
    const before = partyMoneyTotal(get).gold;
    expect(acheterAuMarche(get, 'marcheDeTerre', CARRIER_ID, offer.cargoId, 20), 'aucun porteur à désigner').toEqual({ motif: 'choixFerme' });
    get().fenetreChoisir('marcheDeTerre', 'acheter', true);
    expect(partyMoneyTotal(get).gold).toBe(before);
    expect(get().refus?.raison).toEqual({ motif: 'sansPorteur' });
  });

  it('la vente de cargaison trouve un acheteur et crédite la bourse (Demande = Taille×10 +30 Commerce)', () => {
    setCarrierCargo([{ uid: 'lot-1', cargoId: 'vivres', enc: 40, basePriceGold: 2 }]);
    banc.setState({ landMarket: { placeId: 'A', label: 'Grünburg', market: structuredClone(marcheDuLieu(landMap.places[0], conditionCtxDe(banc.getState()))!), offers: [] } } as never);
    seedBattleRng(2);
    const before = partyMoneyTotal(get).gold;
    vendre('lot-1');
    const cargo = carrierCargo();
    expect(cargo.length === 0 || cargo[0].enc < 40).toBe(true);
    expect(partyMoneyTotal(get).gold).toBeGreaterThan(before);
  });

  it('l’achat de cargaison : Marchandage gagné de 6 DR ou plus par un Négociateur → remise de 30 % (LDB 59 l.43, LDB 10 l.814 ; arbitrage #2547)', () => {
    const meneur = get().party[0];
    meneur.talents = [...meneur.talents, { talentId: 'negociateur', times: 1 }];
    meneur.skills = [...meneur.skills.filter((sk) => sk.id !== 'marchandage'), { id: 'marchandage', advances: 60 } as never];
    banc.setState({ party: [meneur], landMarket: { placeId: 'A', label: 'Grünburg', market: structuredClone(marcheDuLieu(landMap.places[0], conditionCtxDe(banc.getState()))!), offers: [{ id: 'metal', cargoId: 'metal', label: 'Métal', enc: 20, basePrice: 10 }] } } as never);
    seedBattleRng(3);
    const before = partyMoneyTotal(get).gold;
    lesDesA(1, 99, () => acheterAuMarche(get, 'marcheDeTerre', CARRIER_ID, 'metal', 20));
    marchanderAuDe(deDuMarchandeur(marchander(get), 6));
    expect(get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'prix' ? [e.fait.valeur] : [])), get().journal.map((e) => texteRedige(e)).join('\n')).toEqual([-30]);
    expect(before - partyMoneyTotal(get).gold).toBe(140); // 20 Enc × 10 CO × 0,7
  });

  it('la vente de cargaison : un Négociateur qui gagne de moins de 6 DR monte la mise à prix de 20 % (LDB 59 l.43, LDB 10 l.814 ; arbitrage #2547)', () => {
    const meneur = get().party[0];
    meneur.talents = [...meneur.talents, { talentId: 'negociateur', times: 1 }];
    meneur.skills = [...meneur.skills.filter((sk) => sk.id !== 'marchandage'), { id: 'marchandage', advances: 60 } as never];
    banc.setState({ party: [meneur], landMarket: { placeId: 'A', label: 'Grünburg', market: structuredClone(marcheDuLieu(landMap.places[0], conditionCtxDe(banc.getState()))!), offers: [] } } as never);
    setCarrierCargo([{ uid: 'lot-2', cargoId: 'vivres', enc: 20, basePriceGold: 2 }]);
    seedBattleRng(2);
    get().fenetreChoisir('marcheDeTerre', 'vendre', 'lot-2');
    const variation = marchanderEtLire(get, () => banc.reprendreLesEnAttente(), deDuMarchandeur(ouvrirLeMarchandageDeVente(get, () => banc.reprendreLesEnAttente(), 1, 40), 1));
    expect(variation, get().journal.map((e) => texteRedige(e)).join('\n')).toBe(20);
  });

  it('le bradage de cargaison brade à la moitié du prix de base (Lieu de Commerce, MSRC 40 l.154)', () => {
    setCarrierCargo([{ uid: 'lot-3', cargoId: 'metal', enc: 20, basePriceGold: 3 }]);
    banc.setState({ landMarket: { placeId: 'A', label: 'Grünburg', market: structuredClone(marcheDuLieu(landMap.places[0], conditionCtxDe(banc.getState()))!), offers: [] } } as never);
    const before = partyMoneyTotal(get).gold;
    get().fenetreChoisir('marcheDeTerre', 'jeter', 'lot-3');
    expect(carrierCargo().length).toBe(0);
    expect(partyMoneyTotal(get).gold).toBe(before + 30); // 20 Enc × 3 CO × 50 % = 30 CO
  });

  it('le bradage de cargaison : deux lots du même bien, seul le lot désigné est bradé, à SON prix', () => {
    setCarrierCargo([{ uid: 'lot-a', cargoId: 'metal', enc: 10, basePriceGold: 3 }, { uid: 'lot-b', cargoId: 'metal', enc: 10, basePriceGold: 5 }]);
    banc.setState({ landMarket: { placeId: 'A', label: 'Grünburg', market: structuredClone(marcheDuLieu(landMap.places[0], conditionCtxDe(banc.getState()))!), offers: [] } } as never);
    const before = partyMoneyTotal(get).gold;
    get().fenetreChoisir('marcheDeTerre', 'jeter', 'lot-b');
    expect(carrierCargo()).toEqual([{ uid: 'lot-a', cargoId: 'metal', enc: 10, basePriceGold: 3 }]);
    expect(partyMoneyTotal(get).gold).toBe(before + 25); // 10 Enc × 5 CO × 50 %
  });

  it('le bradage de cargaison REFUSE si le Lieu n’a pas le Commerce en Produits', () => {
    const noCommerce = { taille: 2, richesse: 2, produits: ['vivres'] };
    setCarrierCargo([{ uid: 'lot-4', cargoId: 'vivres', enc: 20, basePriceGold: 1 }]);
    banc.setState({ landMarket: { placeId: 'A', label: 'Bourg', market: noCommerce, offers: [] } } as never);
    const before = partyMoneyTotal(get).gold;
    get().fenetreChoisir('marcheDeTerre', 'jeter', 'lot-4');
    expect(carrierCargo().length).toBe(1); // refusé : rien bradé
    expect(partyMoneyTotal(get).gold).toBe(before);
  });

  it('l’achat de cargaison REFUSE un lot de moins de minCargoEnc (MSRC 40 l.126)', () => {
    seedBattleRng(3);
    entrerALaHalle();
    const offer = get().landMarket!.offers[0];
    const before = partyMoneyTotal(get).gold;
    acheterAuMarche(get, 'marcheDeTerre', CARRIER_ID, offer.cargoId, 5); // < 10 Enc → refusé
    expect(carrierCargo().length).toBe(0);
    expect(partyMoneyTotal(get).gold).toBe(before);
  });

  it('les vivres et le métal se prennent aussi sous une autre forme, à son prix, sur la même quantité (AA 22 l.88-97)', () => {
    const places = get().worldMap!.places.map((p) => ({ ...p, market: { produits: ['vivres', 'metal', 'pierre'] } }));
    banc.setState({ worldMap: { ...get().worldMap!, places } } as never);
    get().ouvrirLeMarche();
    get().jetImposerLeResultat('lotDeDes', 1, 'marchand');
    get().jetValider('cascade');
    if (lotOuvert(get())) get().jetValider('cascade');
    draineCascadeDifferee(get, () => banc.reprendreLesEnAttente());
    const etal = () => get().landMarket!.offers;
    const vivres = etal().find((o) => o.id === 'vivres')!;
    expect(etal().filter((o) => o.stockDe === 'vivres').map((o) => [o.cargoId, o.enc, o.basePrice])).toEqual([['agrumes', vivres.enc, 0.1], ['olives', vivres.enc, 0.3], ['poisson-sale-terre', vivres.enc, 0.1]]);
    expect(etal().filter((o) => o.cargoId === 'pierre').map((o) => o.stockDe), 'la pierre a déjà son propre marchand').toEqual([undefined]);
    acheterAuMarche(get, 'marcheDeTerre', CARRIER_ID, 'olives', 10);
    draineCascadeDifferee(get, () => banc.reprendreLesEnAttente());
    expect(carrierCargo().map((l) => [l.cargoId, l.enc])).toEqual([['olives', 10]]);
    expect(etal().flatMap((o) => (o.id === 'vivres' || o.stockDe === 'vivres' ? [o.enc] : []))).toEqual(vivres.enc > 10 ? Array(4).fill(vivres.enc - 10) : []);
  });

  it('un vin Bon reste Bon après sauvegarde et changement d’unité du prix (MSRC 40 l.91, l.160)', () => {
    const catalogue = get().catalogue;
    const fiche = catalogue['land-cargo.json'];
    const id = 'vin-eau-de-vie';
    seedBattleRng(3);
    const rng = battleRng();
    const tirer = rng.int;
    rng.int = (_min, max) => max === 10 ? 6 : 5;
    try {
      entrerALaHalle();
      expect(get().landMarket?.offers.find((o) => o.cargoId === id)?.basePrice).toBe(0.3);
      expect(marcheEnVue(get())?.offres.find((o) => o.id === id)?.qualite).toBeNull();
      const save = exporterLaSauvegarde(snapshotSave(get(), '2026-11-21T00:00:00.000Z'));

      const edition = composer({
        ...bibliothequeDe(catalogue),
        'land-cargo.json': { ...fiche, prixDuLivre: { ...fiche.prixDuLivre, encParPrix: 5 } },
      }, catalogue.composition);
      banc.recomposer(edition);
      const relue = lireSave(save, null, edition);
      if (typeof relue === 'string') throw new Error(relue);
      set(chargerLaSave(relue, edition).etat);
      get().evaluerLeVin(id);
      draineCascade(get);

      expect(marcheEnVue(get())?.offres.find((o) => o.id === id)?.qualite).toEqual({ rang: 3, nom: 'Bon', fiable: true });
      expect(acheterAuMarche(get, 'marcheDeTerre', CARRIER_ID, id, 10)).toBeNull();
      draineCascadeDifferee(get, () => banc.reprendreLesEnAttente());
      expect(carrierCargo()).toMatchObject([{ cargoId: id, enc: 10, basePriceGold: 0.3 }]);
    } finally {
      rng.int = tirer;
    }
  });

  /** Ouvre la halle de Grünburg avec son lot de Vin/Eau-de-vie, puis évalue le vin au d100 `d100` ; rend les entrées que
   *  l'Évaluation écrit au journal. */
  function evaluerLeVinAuDe(d100: number): EntreeDuJournal[] {
    seedBattleRng(3);
    const rng = battleRng();
    const tirer = rng.int;
    rng.int = (_min, max) => max === 10 ? 6 : 5;
    try {
      entrerALaHalle();
    } finally {
      rng.int = tirer;
    }
    const j0 = get().journal.length;
    imposerLesD100(d100);
    try {
      get().evaluerLeVin('vin-eau-de-vie');
      draineCascade(get);
    } finally {
      vi.restoreAllMocks();
    }
    return get().journal.slice(j0);
  }

  it('l’Évaluation du vin écrit exactement la qualité jugée, réussie comme ratée, sans le dé (MSRC 40 l.91)', () => {
    const bon = evaluerLeVinAuDe(5);
    freshState();
    const mediocre = evaluerLeVinAuDe(95);
    expect([bon, mediocre]).toEqual([
      [{ sorte: 'qualiteJugee', evaluateur: 'Sorcier', lot: 'Vin/Eau-de-vie', qualite: 'Bon' }],
      [{ sorte: 'qualiteJugee', evaluateur: 'Sorcier', lot: 'Vin/Eau-de-vie', qualite: 'Médiocre' }],
    ]);
    expect([...bon, ...mediocre].map(redigerLEntree)).toEqual([
      'Sorcier — Évaluation du Vin/Eau-de-vie : qualité jugée « Bon ».',
      'Sorcier — Évaluation du Vin/Eau-de-vie : qualité jugée « Médiocre ».',
    ]);
  });

  it('forme : l’évaluateur, le lot et la qualité jugée sont des textes joueur', () => {
    const entree: EntreeDuJournal = { sorte: 'qualiteJugee', evaluateur: fixtureText('Sorcier'), lot: fixtureText('Vin/Eau-de-vie'), qualite: fixtureText('Bon') };
    // @ts-expect-error -- la qualité jugée est un texte joueur, jamais une chaîne nue
    const nue: EntreeDuJournal = { sorte: 'qualiteJugee', evaluateur: fixtureText('Sorcier'), lot: fixtureText('Vin/Eau-de-vie'), qualite: 'Bon' };
    expect([entree, nue].map((e) => e.sorte)).toEqual(['qualiteJugee', 'qualiteJugee']);
  });

  it('le marché en vue, en données : bourse, prix par Enc et estimation en Money, le lot par son id de cargaison, le vin mal évalué à son rang faux, non fiable (MSRC 40 l.91)', () => {
    const id = 'vin-eau-de-vie';
    setCarrierCargo([{ uid: 'lot-a', cargoId: 'metal', enc: 10, basePriceGold: 3 }]);
    evaluerLeVinAuDe(100);
    const m = marcheEnVue(get())!;
    const vin = m.offres.find((o) => o.id === id)!;
    expect(m.bourse).toEqual(partyMoneyTotal(get));
    expect([vin.prixParEnc, vin.qualite, vin.evaluer, vin.acheter.estimation]).toEqual([{ gold: 0, silver: 6, brass: 0 }, { rang: 0, nom: 'Médiocre', fiable: false }, null, { gold: 23, silver: 2, brass: 0 }]);
    expect(m.cargaison.flatMap((c) => c.lots.map((l) => [l.uid, l.cargo, l.prixParEnc]))).toEqual([['lot-a', 'metal', { gold: 3, silver: 0, brass: 0 }]]);
  });

  it('chaque candidat à l’Évaluation du vin jette à sa propre Difficulté : désigner l’évaluateur la change (MSRC 40 l.91)', () => {
    seedBattleRng(3);
    entrerALaHalle();
    const wine = get().landMarket!.offers.find((o) => o.wine)!;
    const sansCes = (h: Combatant) => h.skills.filter((sk) => sk.id !== 'evaluation' && sk.id !== 'resistance-a-l-alcool');
    const [a, b] = get().party;
    set({ party: [
      { ...a, characteristics: { ...a.characteristics, endurance: 30 }, skills: [...sansCes(a), { id: 'evaluation', advances: 40 }] },
      { ...b, characteristics: { ...b.characteristics, endurance: 30 }, skills: [...sansCes(b), { id: 'evaluation', advances: 5 }, { id: 'resistance-a-l-alcool', advances: 30 }] },
    ] as Combatant[] });
    get().evaluerLeVin(wine.cargoId);
    const etape = () => get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(etape()).toMatchObject({ actorId: a.id, difficulty: 'intermediaire' });
    expect(etape().candidats!.map((c) => [c.id, c.difficulty])).toEqual([[a.id, 'intermediaire'], [b.id, 'accessible']]);
    get().jetRegler('cascade', 'participants', [b.id], etape().id);
    expect(etape()).toMatchObject({ actorId: b.id, difficulty: 'accessible' });
  });

  it('personne qui puisse tenter l’Évaluation (LDB 09 l.30) : evaluerLeVin dit le refus NOMMÉ, aucun Test ouvert', () => {
    seedBattleRng(3);
    entrerALaHalle();
    const wine = get().landMarket!.offers.find((o) => o.wine)!;
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((sk) => sk.id !== 'evaluation') })) });
    get().evaluerLeVin(wine.cargoId);
    expect(get().refus?.raison).toEqual({ motif: 'nonTentable', qui: null, quoi: { skill: { id: 'evaluation' } } });
    expect(get().pendingCascade).toBeNull();
    expect(get().landMarket!.offers.find((o) => o.cargoId === wine.cargoId)!.vinEvalue).toBeUndefined();
  });

  it('rumeur commerciale (MSRC 40 l.174) : le bien se vend au DOUBLE au Lieu DÉSIGNÉ par la rumeur du board (#99)', () => {
    const mkt = { taille: 4, richesse: 3, produits: ['vivres', 'commerce-terre'] };
    const lot: CargoLot = { uid: 'lot-5', cargoId: 'vivres', enc: 100, basePriceGold: 1 };
    const rum: RumeurDePrix = { genre: 'prix', porteur: get().compagnieDuGroupe, placeId: lieuDeTest('A'), biens: ['vivres'], mult: 2, table: 'land-cargo.json', sens: 'demande', rangee: 'rangee-de-test', jour: 0 };
    setCarrierCargo([lot]);
    banc.setState({ rumeurs: [], landMarket: { placeId: 'A', label: 'X', market: mkt, offers: [] } } as never);
    seedBattleRng(2);
    const b0 = toBrass(partyMoneyTotal(get));
    vendre('lot-5');
    const base = toBrass(partyMoneyTotal(get)) - b0;
    setCarrierCargo([lot]);
    banc.setState({ rumeurs: [rum], landMarket: { placeId: 'A', label: 'X', market: mkt, offers: [] } } as never);
    seedBattleRng(2);
    const b1 = toBrass(partyMoneyTotal(get));
    vendre('lot-5');
    const withRumour = toBrass(partyMoneyTotal(get)) - b1;
    expect(base).toBeGreaterThan(0);
    expect(withRumour).toBe(base * 2);
  });

  it('rumeur commerciale : un bien NON visé n’est pas doublé — ni un Lieu NON désigné', () => {
    const mkt = { taille: 4, richesse: 3, produits: ['vivres', 'commerce-terre'] };
    const lot: CargoLot = { uid: 'lot-6', cargoId: 'metal', enc: 100, basePriceGold: 1 };
    const porteur = get().compagnieDuGroupe;
    const rums: RumeurDePrix[] = [
      { genre: 'prix', porteur, placeId: lieuDeTest('A'), biens: ['vivres'], mult: 2, table: 'land-cargo.json', sens: 'demande', rangee: 'rangee-de-test', jour: 0 },
      { genre: 'prix', porteur, placeId: lieuDeTest('B'), biens: ['metal'], mult: 2, table: 'land-cargo.json', sens: 'demande', rangee: 'rangee-de-test', jour: 0 },
    ];
    setCarrierCargo([lot]);
    banc.setState({ rumeurs: [], landMarket: { placeId: 'A', label: 'X', market: mkt, offers: [] } } as never);
    seedBattleRng(2);
    const b0 = toBrass(partyMoneyTotal(get));
    vendre('lot-6');
    const base = toBrass(partyMoneyTotal(get)) - b0;
    setCarrierCargo([lot]);
    banc.setState({ rumeurs: rums, landMarket: { placeId: 'A', label: 'X', market: mkt, offers: [] } } as never);
    seedBattleRng(2);
    const b1 = toBrass(partyMoneyTotal(get));
    vendre('lot-6');
    expect(toBrass(partyMoneyTotal(get)) - b1).toBe(base);
  });
});
