/**
 * Ce qu'un véhicule attelé porte de gens en combat : chacun pèse selon sa Taille, avec le fret de la possession, et un
 * véhicule plein refuse du monde, à tous les camps et à l'IA. Joué sur des véhicules de fixture. SWC 05 l.11 ; #7491
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { Possession } from '../engine/possession';
import type { SizeCategory } from '../engine/size';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { apaiser, bete, corpsDuBanc, homme, lancerLEngin, poserLesEngins, tourDe, type Mise } from './enginQuiEperonne.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { placeAPrendre, stationsAPrendre } from './stationABord';

const PLEIN = { motif: 'sansPlaceLibre' };
poserLesEngins();
poserLeDataset('vehicles', (l) => {
  const { vues: _vues, sommetDesVues: _sommet, ...charrette } = l.find((v) => v.id === 'charrette')!;
  const qui = (id: string, chargement: number) => ({ ...charrette, id, label: 'Char', chargement,
    stations: [{ station: { id: 'conduite' as const }, nombre: 1 }, { station: { id: 'attelage' as const } }, { station: { id: 'plate-forme' as const } }, { station: { id: 'passager' as const }, nombre: 1 }] });
  return [...l, qui('plateau-de-test', 1), qui('char-leger-de-test', 16), qui('char-moyen-de-test', 24), qui('fourgon-de-test', 60)];
});
afterEach(() => { vi.restoreAllMocks(); });

/** Le char et sa bête ; le dernier des héros, à pied à son contact, tient le tour. */
function auPied(type: string, aBord: Mise['heros'] = [], mise: Mise = {}): Banc {
  const banc = lancerLEngin({ type, heros: [...aBord, undefined], gens: [bete('b1')], allies: ['b1'], ...mise });
  draineCascade(banc.getState);
  apaiser(banc);
  corpsDuBanc(banc, `h${aBord.length}`).pos = { x: 4, y: 10 };
  tourDe(banc, `h${aBord.length}`);
  return banc;
}
/** Ce que la place `station` répond à `id`, lue sans la prendre. */
function place(banc: Banc, id: string, station = 'plate-forme') {
  const { battle, scene, catalogue } = banc.getState(), c = corpsDuBanc(banc, id);
  const choisie = stationsAPrendre(battle!, scene, c, catalogue).find((s) => s.station.id === station)!;
  const lue = placeAPrendre(banc.getState(), battle!, scene, c, choisie, catalogue);
  return 'refus' in lue ? lue.refus : lue.avec ? `avec ${lue.avec.id}` : 'libre';
}
const prendre = (banc: Banc, station: string): void => { banc.getState().prendreLaStation('char', station); };
const stationDe = (banc: Banc, id: string) => corpsDuBanc(banc, id).station;
const refus = (used: number, capacity: number) => ({ motif: 'embarquementCapacite', used, capacity });

describe('un être pèse selon sa Taille (SWC 05 l.11)', () => {
  it.each<[SizeCategory, number]>([['minuscule', 0], ['tresPetite', 2], ['petite', 5], ['moyenne', 10], ['grande', 30], ['enorme', 90], ['monstrueuse', 270]])('%s : %i', (taille, poids) => {
    const banc = auPied('plateau-de-test');
    corpsDuBanc(banc, 'h0').size = taille;
    expect(place(banc, 'h0')).toEqual(poids > 1 ? refus(poids, 1) : 'libre');
  });
});

describe('un véhicule plein refuse du monde', () => {
  it('à 16, un humain et pas deux ; à 24, deux et pas trois ; les bêtes ne pèsent rien', () => {
    expect([place(auPied('char-leger-de-test'), 'h0'), place(auPied('char-leger-de-test', ['conduite']), 'h1')]).toEqual(['libre', refus(20, 16)]);
    expect([place(auPied('char-moyen-de-test', ['conduite']), 'h1'), place(auPied('char-moyen-de-test', ['conduite', 'plate-forme']), 'h2')]).toEqual(['libre', refus(30, 24)]);
  });
  it('le geste refusé ne change rien, et l’écran garde la place fermée, avec sa raison', () => {
    const banc = auPied('char-leger-de-test', ['conduite']);
    const boutons = boutonsDuVerbe(banc.getState(), 'prendreLaStation').map((b) => [b.libelle, b.refus]);
    expect(boutons).toContainEqual(['Plate-forme', 'Embarquement refusé : capacité insuffisante (20/16 Enc).']);
    prendre(banc, 'plate-forme');
    expect([stationDe(banc, 'h1'), corpsDuBanc(banc, 'char').crewIds, banc.getState().battle!.movementUsed]).toEqual([undefined, ['h0', 'b1'], 0]);
  });
  it('qui est hors de combat à bord ne pèse plus', () => {
    const banc = auPied('char-leger-de-test', ['conduite']);
    corpsDuBanc(banc, 'h0').dead = true;
    expect(place(banc, 'h1')).toBe('libre');
  });
  it('le fret du véhicule possédé pèse avec eux', () => {
    const banc = auPied('fourgon-de-test', ['conduite']);
    const charger = (enc: number): void => {
      const lot: Possession = { uid: 'char', ownerId: 'h0', location: { kind: 'avec-son-proprietaire' }, items: [], nature: 'vehicule', vehicleId: 'charrette', cargo: [{ uid: 'lot', cargoId: 'grain', enc, basePriceGold: 1 }] };
      banc.setState({ possessions: [lot] });
    };
    charger(40);
    expect(place(banc, 'h1')).toBe('libre');
    charger(41);
    expect(place(banc, 'h1')).toEqual(refus(61, 60));
    expect(boutonsDuVerbe(banc.getState(), 'prendreLaStation').map((b) => b.refus)).toContain('Embarquement refusé : capacité insuffisante (61/60 Enc).');
    prendre(banc, 'plate-forme');
    expect(stationDe(banc, 'h1')).toBeUndefined();
    charger(40);
    prendre(banc, 'plate-forme');
    expect(stationDe(banc, 'h1')).toBe('plate-forme');
  });
  it('un véhicule à bords compte ses places, sans chargement', () => {
    const banc = auPied('belier-de-test', ['locomotion', 'chaudiere', 'tir'], { gens: [], allies: [] });
    expect([place(banc, 'h3', 'tir'), place(banc, 'h3', 'toit')]).toEqual(['libre', 'libre']);
  });
  it('une station pleine le dit avant la charge', () => {
    expect(place(auPied('char-leger-de-test', ['passager']), 'h1', 'passager')).toEqual(PLEIN);
  });
});

describe('à bord, changer de place ne pèse rien', () => {
  const surcharge = (): Banc => {
    const banc = auPied('char-moyen-de-test', ['conduite', 'plate-forme']);
    corpsDuBanc(banc, 'h1').size = 'grande';
    tourDe(banc, 'h0');
    return banc;
  };
  it('en surcharge : on change de place, on l’échange, personne n’est débarqué ; de même relue d’une sauvegarde', () => {
    const banc = surcharge(), relu = ouvrirLeBanc({ catalogue: banc.getState().catalogue });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    for (const b of [banc, relu]) {
      expect(corpsDuBanc(b, 'char').crewIds).toEqual(['h0', 'h1', 'b1']);
      prendre(b, 'plate-forme');
      expect([stationDe(b, 'h0'), stationDe(b, 'h1')]).toEqual(['plate-forme', 'plate-forme']);
      tourDe(b, 'h1');
      prendre(b, 'conduite');
      tourDe(b, 'h0');
      expect(place(b, 'h0', 'conduite')).toBe('avec h1');
      prendre(b, 'conduite');
      expect([stationDe(b, 'h0'), stationDe(b, 'h1'), corpsDuBanc(b, 'char').crewIds]).toEqual(['conduite', 'plate-forme', ['h0', 'h1', 'b1']]);
    }
  });
});

describe('à tous, de même', () => {
  /** Le char en marche de l'ennemi, sans personne aux rênes, `p0` sur sa plate-forme ; `p1`, à pied, à son contact, joué par la machine. */
  const tourDuSien = (type: string): string | undefined => {
    const banc = lancerLEngin({ type, camp: 'ennemi', heros: [undefined], gens: [bete('b1'), homme('p0', 5, 10, 'plate-forme'), homme('p1', 4, 10)] });
    draineCascade(banc.getState);
    apaiser(banc);
    corpsDuBanc(banc, 'char').conduite = { allure: 4 };
    corpsDuBanc(banc, 'p1').characteristics.agilite = 90;
    lesDesA(5, 5, () => { jouerLeTourDeLIA(banc, 'h0', 'p1'); draineCascade(banc.getState); });
    return stationDe(banc, 'p1');
  };
  it('l’ennemi que l’IA joue prend les rênes d’un char où il tient, pas de celui qui est plein', () => {
    expect([tourDuSien('char-moyen-de-test'), tourDuSien('char-leger-de-test')]).toEqual(['conduite', undefined]);
  });
  it('en coopération, le geste du siège de l’actif est jugé à la même charge', () => {
    const jouer = (type: string) => {
      const banc = auPied(type, ['conduite']);
      banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [0, 1, 2].map((id) => ({ id, label: `S${id}`, connected: true })), heroSeat: { h1: 1 }, ownership: { h1: 1 } } }));
      const verdicts = [2, 1].map((siege) => appliquerLIntentionDUnSiege(banc.getState, siege, 'prendreLaStation', ['char', 'plate-forme']));
      return [verdicts[0], stationDe(banc, 'h1')];
    };
    expect([jouer('char-moyen-de-test'), jouer('char-leger-de-test')]).toEqual([['refusee', 'plate-forme'], ['refusee', undefined]]);
  });
});
