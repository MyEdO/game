import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { hydratePoste } from '../engine/items/postes';
import { describe, it, expect } from 'vitest';
import type { Characteristics, Combatant, ItemInstance } from '../engine/types';
import type { CustomStatblock } from '../engine/statblock';
import type { CargoLot } from '../engine/cargo';
import { carrierFreeEnc, carrierUsedEnc } from '../engine/cargo';
import type { Possession } from '../engine/possession';
import {
  partyCarriers,
  primaryCargoCarrier,
  bulkCargoRefs,
  partyCargoTotalEnc,
  persistCarriersCargo,
  chargeDuNavireDeCampagne,
  contenanceAFlot,
  postesRecrutables,
  recruesSansSurcharge,
  encEmbarquable,
  encLibreNominale,
  type CarrierStateSlice,
} from './carriers';
import { refusDuDepartEnMer } from './voyageEnMer/croisiere';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, livreDe, NAVIGATION_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { etatInitialDuJeu } from './etatInitial';

const chars = (F = 30, E = 30): Characteristics => ({
  'capacite-de-combat': 30, 'capacite-de-tir': 30, force: F, endurance: E, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
});

function hero(id: string, items: ItemInstance[] = [], F = 30, E = 30): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp: 'groupe', characteristics: chars(F, E),
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items, skills: [], talents: [], movement: 4,
  });
}

const item = (uid: string, over: Partial<ItemInstance> = {}): ItemInstance => ({ uid, label: uid, kind: 'misc', qualities: [], enc: 0, equipped: false, ...over });
const lot = (cargoId: string, enc: number): CargoLot => ({ uid: `lot-${cargoId}`, cargoId, enc, basePriceGold: 1 });

/** Possession bête (SOCLE POSSESSIONS #617/#618) — `mule` = `poney-ane-ou-mule` → encPortee 14. */
const beastPossession = (uid: string, ownerId: string, creatureId: string, cargo: CargoLot[] = []): Possession =>
  ({ uid, ownerId, nature: 'bete', ref: { id: creatureId }, location: { kind: 'avec-son-proprietaire' }, items: [], cargo });

/** Possession véhicule terrestre — `charrette` → chargement 25. */
const vehiclePossession = (uid: string, ownerId: string, vehicleId: string, cargo: CargoLot[] = []): Possession =>
  ({ uid, ownerId, nature: 'vehicule', vehicleId, location: { kind: 'avec-son-proprietaire' }, items: [], cargo });

const slice = (over: Partial<CarrierStateSlice> = {}): CarrierStateSlice => {
  const { compagnies, compagnieDuGroupe, detenus } = etatInitialDuJeu();
  return { party: [], vessel: null, possessions: [], compagnies, compagnieDuGroupe, detenus, ...over };
};

describe('partyCarriers — couture d’état des porteurs (#327 lot B)', () => {
  it('un héros est un porteur à jambes : capacité = BF+BE, occupé = totalEncumbrance', () => {
    // F=40,E=40 → BF+BE = 4+4 = 8 ; deux objets non rangés à 2 Enc → occupé 4.
    const h = hero('nel', [item('a', { enc: 2 }), item('b', { enc: 2 })], 40, 40);
    const carriers = partyCarriers(slice({ party: [h] }));
    const hc = carriers.find((c) => c.id === 'nel')!;
    expect(hc).toMatchObject({ capacity: 8 });
    expect(carrierUsedEnc(hc)).toBe(4);
    expect(hc.cargo).toEqual([]); // le héros porte des objets DISCRETS, pas du vrac
  });

  it('une bête de bât (Possession) expose encPortee comme capacité et lit sa cargaison propre', () => {
    const h = hero('nel');
    const mule = beastPossession('m1', 'nel', 'mule', [lot('vin-eau-de-vie', 6)]); // poney-ane-ou-mule → encPortee 14
    const carriers = partyCarriers(slice({ party: [h], possessions: [mule] }));
    const mc = carriers.find((c) => c.id === 'm1')!;
    expect(mc).toMatchObject({ capacity: 14 });
    expect(mc.cargo).toBe(mule.cargo); // SOURCE UNIQUE : le carrier lit le stock réel de la Possession
    expect(carrierUsedEnc(mc)).toBe(6);
  });

  it('ce que la bête porte d’autre prend sa place (LDB 61 l.17)', () => {
    const mule = { ...beastPossession('m1', 'nel', 'mule', [lot('vin-eau-de-vie', 6)]), items: [item('selle', { enc: 5 })] };
    const mc = partyCarriers(slice({ party: [hero('nel')], possessions: [mule] })).find((c) => c.id === 'm1')!;
    expect([carrierUsedEnc(mc), carrierFreeEnc(mc)]).toEqual([11, 3]);
  });

  it('un véhicule terrestre possédé expose chargement comme capacité', () => {
    const h = hero('nel');
    const cart = vehiclePossession('v1', 'nel', 'charrette'); // vehicles.json chargement 25
    const mc = partyCarriers(slice({ party: [h], possessions: [cart] })).find((c) => c.id === 'v1')!;
    expect(mc).toMatchObject({ capacity: 25 });
  });

  it('le navire de campagne : Contenance navale + cale = vessel.cargo (source unique, verrou 1)', () => {
    const cargo = [lot('vin-eau-de-vie', 50)];
    const vessel = { uid: 'cormoran', vehicleId: 'barge-fluviale', label: 'Le Cormoran', cargo } as CarrierStateSlice['vessel'];
    const vc = partyCarriers(slice({ vessel }), catalogueDuProcessus()).find((c) => c.id === 'cormoran')!;
    expect(vc).toMatchObject({ capacity: 300, label: 'Le Cormoran' }); // barge ship.capacity 300
    expect(vc.cargo).toBe(cargo); // pas de double stock
  });

  it('les héros morts / hors rencontre ne sont pas des porteurs', () => {
    const dead = { ...hero('mort'), dead: true };
    expect(partyCarriers(slice({ party: [dead] })).some((c) => c.id === 'mort')).toBe(false);
  });
});

describe('primaryCargoCarrier / bulkCargoRefs / persist (#327 lot C)', () => {
  it('porteur de défaut : le VÉHICULE prime la bête ; le navire prime tout', () => {
    const h = hero('nel');
    const cart = vehiclePossession('v1', 'nel', 'charrette'); // chargement 25
    const mule = beastPossession('m1', 'nel', 'mule'); // encPortee 14
    expect(primaryCargoCarrier(slice({ party: [h], possessions: [mule, cart] }))!.id).toBe('v1'); // véhicule > bête
    const vessel = { uid: 'barge', vehicleId: 'barge-fluviale', cargo: [] } as unknown as CarrierStateSlice['vessel'];
    expect(primaryCargoCarrier(slice({ party: [h], possessions: [mule, cart], vessel }))!.id).toBe('barge'); // navire > tout
  });

  it('la barge amarrée rend sa cale accessible au groupe sur le même quai', () => {
    const cargo = [lot('sel', 10)];
    const vessel = { uid: 'barge', vehicleId: 'barge-fluviale', escale: lieuDeTest('A'), cargo, jauges: moralDeTest() };
    const groupe = [hero('nel')];
    const charrette = vehiclePossession('v1', 'nel', 'charrette');
    const etat = slice({ party: groupe, possessions: [charrette], vessel });
    const auQuai = { ...etat, ...avecLaPosition(etat, { lieu: lieuDeTest('A') }) };
    const ailleurs = { ...etat, ...avecLaPosition(etat, { lieu: lieuDeTest('B') }) };
    expect(primaryCargoCarrier(auQuai)?.id).toBe(vessel.uid);
    expect(bulkCargoRefs(auQuai).map((ref) => ref.lot)).toEqual(cargo);
    expect(partyCarriers(ailleurs, catalogueDuProcessus()).find((c) => c.id === vessel.uid)).toBeUndefined();
    expect(primaryCargoCarrier(ailleurs)?.id).toBe(charrette.uid);
    expect(bulkCargoRefs(ailleurs)).toEqual([]);
    expect(vessel.cargo).toBe(cargo);
  });

  it('sans bête/véhicule/navire, aucun porteur de défaut (Contenance = plafond réel)', () => {
    expect(primaryCargoCarrier(slice({ party: [hero('nu')] }))).toBeUndefined();
  });

  it('bulkCargoRefs liste les lots de tous les porteurs de vrac (hors héros) ; partyCargoTotalEnc les somme', () => {
    const h = hero('nel');
    const mule = beastPossession('m1', 'nel', 'mule', [lot('vin-eau-de-vie', 6)]);
    const cart = vehiclePossession('v1', 'nel', 'charrette', [lot('sel', 10)]);
    const s = slice({ party: [h], possessions: [mule, cart] });
    const refs = bulkCargoRefs(s);
    expect(refs.map((r) => r.carrierId).sort()).toEqual(['m1', 'v1']);
    expect(partyCargoTotalEnc(s)).toBe(16);
  });

  it('persistCarriersCargo réécrit le cargo sur la source unique (Possession.cargo)', () => {
    const h = hero('nel');
    const mule = beastPossession('m1', 'nel', 'mule', [lot('vin-eau-de-vie', 6)]);
    const patch = persistCarriersCargo(slice({ party: [h], possessions: [mule] }), [{ carrierId: 'm1', cargo: [lot('vin-eau-de-vie', 2)] }]);
    expect(patch.possessions![0].cargo).toEqual([lot('vin-eau-de-vie', 2)]);
  });
});

describe('la charge du navire de campagne : surnombre et ce qui embarque avec le groupe (MDG 54 l.21-37, l.78)', () => {
  const NAVIRE = 'navire-d-equipage-15-du-livre-de-test';
  const BARQUE = 'barque-fluviale-du-livre-de-test';
  const CHARRETTE = 'charrette-du-livre-de-test';
  const cale = { manoeuvre: 0, ship: { crew: 15, longueurM: 20, capacity: 100, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' as const }, m: 3, crew: 2 }] };
  const CAT = catalogueAvec({ ...NAVIGATION_DE_TEST, 'vehicles.json': [
    { ...vehiculeDuLivreDeTest(NAVIRE), ...cale },
    { ...vehiculeDuLivreDeTest(BARQUE), hull: { char: { endurance: 1, B: 1 }, bodyShape: 'vehicule', footprint: 3 }, voies: [{ voie: { id: 'fluvial' } }], ...cale },
    { id: CHARRETTE, type: 'vehicles', label: CHARRETTE, source: { book: 'livre-du-navire-de-test', page: 1 }, enc: 10, chargement: 25, voies: [{ voie: { id: 'terrestre' } }] },
  ] });
  const jauges = moralDeTest();
  const navire = (over: Partial<NonNullable<CarrierStateSlice['vessel']>> = {}): CarrierStateSlice['vessel'] => ({ uid: 'navire', vehicleId: NAVIRE, jauges, ...over });
  const statbloc = (label: string, traits: { id: string; arg: string }[] = []) => ({ custom: { type: 'statblock', label, char: {}, traits } as unknown as CustomStatblock });
  /** Un cheval Grand (Trait Taille), sans profil de monture. */
  const cheval = (uid: string, ownerId: string, over: Partial<Possession> = {}): Possession =>
    ({ uid, ownerId, nature: 'bete', ref: statbloc('Cheval', [{ id: 'taille', arg: 'Grande' }]), location: { kind: 'avec-son-proprietaire' }, items: [], ...over } as Possession);
  const quatreHeros = ['a', 'b', 'c', 'd'].map((id) => hero(id));

  it('surnombre : 4 héros Moyens (24), un cheval Grand (18) et les inscrits (6 chacun) au-delà des 15 places d’Équipage (90)', () => {
    const s = (inscrits: number) => slice({ party: quatreHeros, possessions: [cheval('ch', 'a')], vessel: navire({ crew: [{ role: 'mousse', count: inscrits }] }) });
    expect(chargeDuNavireDeCampagne(s(0), CAT)).toBe(0);
    expect(chargeDuNavireDeCampagne(s(11), CAT)).toBe(18); // 42 + 66 − 90
    expect(chargeDuNavireDeCampagne(s(15), CAT)).toBe(42); // 42 + 90 − 90
  });

  it('charge portée : sacoches et vrac de la bête, vrac du serviteur sans ses objets, corps et charge du véhicule, corps de l’engin', () => {
    const possessions: Possession[] = [
      cheval('ch', 'a', { items: [item('sacoche', { enc: 2 })], cargo: [lot('sel', 5)] }),
      { uid: 'sv', ownerId: 'a', nature: 'serviteur', ref: statbloc('Valet'), location: { kind: 'avec-son-proprietaire' }, items: [item('malle', { enc: 3 })], cargo: [lot('vin', 4)] },
      { uid: 'ca', ownerId: 'a', nature: 'vehicule', vehicleId: CHARRETTE, location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [lot('grain', 6)] },
      { uid: 'en', ownerId: 'a', nature: 'engin', exemplaire: hydratePoste({ engin: { id: 'canon-petit' } }, 'piece').item, location: { kind: 'avec-son-proprietaire' }, items: [] },
    ];
    // Occupants 6 + 18 + 6 = 30 ≤ 15 places × 6 : aucun surnombre ; portée 7 + 4 + 16 + 30 (canon-petit, AA 10).
    expect(chargeDuNavireDeCampagne(slice({ party: [hero('a')], possessions, vessel: navire() }), CAT)).toBe(57);
  });

  it('le groupe loin de la barque fluviale : sa cale seule', () => {
    const etat = slice({ party: quatreHeros, possessions: [cheval('ch', 'a')], vessel: navire({ vehicleId: BARQUE, escale: lieuDeTest('A'), cargo: [lot('sel', 30)], crew: [{ role: 'mousse', count: 15 }] }) });
    expect(chargeDuNavireDeCampagne({ ...etat, ...avecLaPosition(etat, { lieu: lieuDeTest('B') }) }, CAT)).toBe(30);
    expect(chargeDuNavireDeCampagne({ ...etat, ...avecLaPosition(etat, { lieu: lieuDeTest('A') }) }, CAT)).toBe(72);
  });

  it('le surnombre fait refuser d’appareiller au-delà de 150 % quand la cale seule passerait', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [], vessel: navire({ cargo: [lot('sel', 140)], crew: [{ role: 'mousse', count: 15 }] }) } });
    expect(refusDuDepartEnMer(banc.getState)).toBeNull();
    banc.setState({ party: quatreHeros });
    expect(refusDuDepartEnMer(banc.getState)).toEqual({ motif: 'caleSurchargee', pct: 164 });
  });

  it('l’achat au marché terrestre et l’Enc embarquable voient la place que prend le groupe', () => {
    const s = slice({ party: quatreHeros, vessel: navire({ cargo: [lot('sel', 50)], crew: [{ role: 'mousse', count: 15 }] }) });
    expect(carrierFreeEnc(primaryCargoCarrier(s, CAT)!)).toBe(26); // 100 − (50 + 24)
    expect(encEmbarquable(s, CAT)).toBe(76); // 150 − (50 + 24)
  });

  it('postesRecrutables : les restes des places d’Équipage et de la cale se cumulent, jusqu’au plafond dur de la Contenance (MDG 54 l.21, l.73-76)', () => {
    const groupe = [...['a', 'b', 'c'].map((id) => hero(id)), { ...hero('d'), size: 'petite' as const }];
    const s = (inscrits: number) => slice({ party: groupe, vessel: navire({ cargo: [lot('sel', 91)], crew: [{ role: 'mousse', count: inscrits }] }) });
    // Occupants 18 + 3 : 69 places libres et 59 de cale jusqu’à 150 % de 100, soit 128 Enc pour des recrues de 6.
    expect(postesRecrutables(s(0), CAT)).toBe(21);
    expect(chargeDuNavireDeCampagne(s(21), CAT)).toBe(148);
    expect(encEmbarquable(s(21), CAT)).toBe(2);
    expect(chargeDuNavireDeCampagne(s(22), CAT)).toBeGreaterThan(150);
  });

  it('recruesSansSurcharge : les recrues que portent les places d’Équipage libres et la Contenance libre, sans surcharge (MDG 54 l.21, l.71-76)', () => {
    const groupe = [...['a', 'b', 'c'].map((id) => hero(id)), { ...hero('d'), size: 'petite' as const }];
    const s = (inscrits: number) => slice({ party: groupe, vessel: navire({ cargo: [lot('sel', 91)], crew: [{ role: 'mousse', count: inscrits }] }) });
    // Aucun inscrit : 69 places libres et 9 de Contenance libre, 13 recrues de 6.
    expect(recruesSansSurcharge(s(0), CAT)).toBe(13);
    // 12 inscrits : plus aucune place, 3 Enc de surnombre en cale, 6 de Contenance libre, la place d’une recrue de 6.
    expect(recruesSansSurcharge(s(12), CAT)).toBe(1);
    // 13 inscrits : la cale est à sa Contenance ; la recrue embarque encore (`postesRecrutables`), en surcharge.
    expect(recruesSansSurcharge(s(13), CAT)).toBe(0);
    expect(postesRecrutables(s(13), CAT)).toBeGreaterThan(0);
  });

  it('recruesSansSurcharge : le seuil de surcharge est le premier palier de la donnée, pas la Contenance (MDG 54 l.71-76)', () => {
    const livre = livreDe(CAT);
    const seaCargo = livre['sea-cargo.json']!;
    const CAT110 = catalogueDeTest({ ...livre, 'sea-cargo.json': { ...seaCargo, surcharge: { ...seaCargo.surcharge, paliers: seaCargo.surcharge.paliers.map((p, i) => (i === 0 ? { ...p, pctDepuis: 110 } : p)) } } });
    const s = slice({ vessel: navire({ cargo: [lot('sel', 100)], crew: [{ role: 'mousse', count: 15 }] }) });
    // Cale 100 à la Contenance 100, équipage plein : 10 Enc libres jusqu’au premier palier (110 %), la place d’une recrue de 6.
    expect(encLibreNominale(s, CAT110)).toBe(10);
    expect(recruesSansSurcharge(s, CAT110)).toBe(1);
  });

  it('contenanceAFlot : un navire possédé au lieu, sous ce qu’il embarque', () => {
    const possede: Possession = { uid: 'np', ownerId: 'a', nature: 'navire', vehicleId: NAVIRE, jauges, location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('A') } }, items: [] };
    const embarque = cheval('ch', 'a', { location: { kind: 'embarquee', hostUid: 'np' }, cargo: [lot('sel', 5)] });
    expect(contenanceAFlot(slice({ party: [hero('a')], possessions: [possede, embarque] }), lieuDeTest('A'), CAT)).toBe(77); // 100 − (18 + 5)
  });
});
