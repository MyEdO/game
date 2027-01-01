import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { persistCarriersCargo, partyCarriers } from './carriers';
import { t } from '../i18n';
import type { WorldMap } from './worldMap';
import { findCargoById, type CargoLot } from '../engine/cargo';
import { entreeDeFait } from '../engine/faits';
import { possessionLabel } from '../engine/possession';
import type { Possession } from '../engine/possession';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #327 lot C — transfert de cargaison entre porteurs CO-LOCALISÉS (`deplacerLaCargaison` → `transferCargo` du tronc).
 * Les porteurs du groupe partagent le Lieu courant (co-localisés) ; le transfert route par le tronc PUR et
 * RE-PERSISTE les deux `Possession.cargo` (SOCLE POSSESSIONS #617/#618). Refus (moved 0) si la cible est
 * pleine (plafond dur v1).
 */
const get = () => banc.getState();

// Place dont la scène EST la scène courante → tous les porteurs du groupe y sont co-localisés.
const map: WorldMap = { id: 'm', label: 'x', places: [{ id: lieuDeTest('P'), label: 'Halte', pos: { x: 0, y: 0 }, scene: { id: 'halte' } }], routes: [] };

function setup(muleCargo: CargoLot[], cartCargo: CargoLot[]) {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
  const ownerId = party[0].id;
  const possessions: Possession[] = [
    { uid: 'mule', ownerId, nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [], cargo: muleCargo }, // encPortee 14
    { uid: 'cart', ownerId, nature: 'vehicule', vehicleId: 'charrette', location: { kind: 'avec-son-proprietaire' }, items: [], cargo: cartCargo }, // chargement 25
  ];
  banc.setState({
    party, vessel: null, worldMap: map, possessions,
    scene: { ...emptyScene('halte', 2, 2), label: 'Halte', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, journal: [],
  } as never);
}

const vin = (uid: string, enc: number, basePriceGold = 3): CargoLot => ({ uid, cargoId: 'vin-eau-de-vie', enc, basePriceGold });

describe('deplacerLaCargaison — transfert entre porteurs co-localisés', () => {
  beforeEach(() => setup([vin('lot-1', 10)], []));

  it('déplace du vrac d’un porteur à un autre et RE-PERSISTE les deux (source unique Possession.cargo)', () => {
    get().deplacerLaCargaison('lot-1', 'cart', 6);
    expect(partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'mule')!.cargo).toEqual([vin('lot-1', 4)]);
    const [part] = partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'cart')!.cargo;
    expect(part).toMatchObject({ cargoId: 'vin-eau-de-vie', enc: 6, basePriceGold: 3 });
    expect(part.uid, 'la part séparée naît avec son propre uid').not.toBe('lot-1');
  });

  it('deux lots du même bien : seul le lot désigné passe, l’autre et son prix restent', () => {
    setup([vin('lot-a', 4, 3), vin('lot-b', 5, 9)], []);
    get().deplacerLaCargaison('lot-b', 'cart', 5);
    expect(partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'mule')!.cargo).toEqual([vin('lot-a', 4, 3)]);
    expect(partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'cart')!.cargo).toEqual([vin('lot-b', 5, 9)]);
  });

  /** MUTATION : viser la Possession au lieu de son propriétaire (`faitsDeCargaison`, `carriers.ts`). I-L4.4 (#6869) */
  it('C6-b — d’une charrette vers une mule : deux faits de chargement sur le propriétaire, chaque Possession en porteur', () => {
    setup([], [vin('lot-1', 10)]);
    const h = get().party[0];
    const cat = get().catalogue;
    const designe = (uid: string) => { const p = get().possessions.find((x) => x.uid === uid)!; return { id: uid, nom: possessionLabel(p, cat) }; };
    const objet = { id: 'vin-eau-de-vie', nom: findCargoById('vin-eau-de-vie', cat)!.label };
    get().deplacerLaCargaison('lot-1', 'mule', 6);
    const source = { libelle: t('lm.sourceTransfert') };
    expect(get().journal).toEqual([
      entreeDeFait(h, { genre: 'chargement', cible: h.id, camp: 'groupe', contenu: 'cargaison', objet, porteur: designe('cart'), valeur: -6, total: 4 }, source),
      entreeDeFait(h, { genre: 'chargement', cible: h.id, camp: 'groupe', contenu: 'cargaison', objet, porteur: designe('mule'), valeur: 6, total: 6 }, source),
    ]);
  });

  it('REFUSE (moved 0) si le porteur cible est plein — plafond dur', () => {
    setup([vin('lot-1', 10)], [{ uid: 'lot-2', cargoId: 'sel', enc: 25, basePriceGold: 1 }]); // charrette pleine (25/25)
    const refus = { motif: 'ciblePleine', porteur: partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'cart')!.label };
    get().deplacerLaCargaison('lot-1', 'cart', 6);
    expect(partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'mule')!.cargo).toEqual([vin('lot-1', 10)]); // inchangé
    expect(get().refus?.raison, 'la cible pleine est nommée').toEqual(refus);
  });

  it('porteur inconnu = no-op', () => {
    const before = partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'mule')!.cargo;
    get().deplacerLaCargaison('lot-1', 'inconnu', 6);
    expect(partyCarriers(get(), catalogueDuProcessus()).find((c) => c.id === 'mule')!.cargo).toEqual(before);
  });

  it('persistCarriersCargo n’écrit QUE les porteurs visés (les autres restent intacts)', () => {
    const patch = persistCarriersCargo(get(), [{ carrierId: 'mule', cargo: [] }]);
    expect(patch.possessions!.find((p) => p.uid === 'mule')!.cargo).toEqual([]);
    expect(patch.possessions!.find((p) => p.uid === 'cart')!.cargo).toEqual([]); // cargaison de départ (setup), inchangée
  });
});
